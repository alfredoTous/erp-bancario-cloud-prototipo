import { probabilidadIncumplimiento, pronosticoLineal } from "@/domain/Analitica";
import { Credito } from "@/domain/Credito";
import { TOPICOS } from "@/domain/Evento";
import { CasoDeUsoBase } from "../../comunes/CasoDeUsoBase";

export interface ReglaCalidad { regla: string; dominio: string; evaluados: number; incumplen: number; aprobada: boolean }

/** UC-018 Gestionar Data Lake y BI: catálogo por zonas, linaje y calidad de datos. */
export class ConsultarDataLake extends CasoDeUsoBase {
  async ejecutar() {
    const [eventos, clientes, txs, creditos, asientos] = await Promise.all([
      this.d.dataLake.listarEventos(), this.d.core.listarClientes(), this.d.core.listarTransacciones(), this.d.core.listarCreditos(), this.d.contabilidad.listarAsientos(),
    ]);
    const porTopico = TOPICOS.map((t) => {
      const del = eventos.filter((e) => e.topico === t);
      return { topico: t, eventos: del.length, ultimo: del.at(-1)?.fecha ?? null, bytes: del.reduce((s, e) => s + JSON.stringify(e).length, 0) };
    }).filter((t) => t.eventos > 0);
    const zonas = [
      { zona: "RAW (bronce)", descripcion: "Eventos crudos tal como salen del bus (JSON por tópico)", ubicacion: "s3://banco-datalake/raw/eventos/", datasets: porTopico.length, registros: eventos.length },
      { zona: "CURATED (plata)", descripcion: "Tablas limpias y tipadas: clientes, transacciones, créditos, asientos", ubicacion: "s3://banco-datalake/curated/", datasets: 4, registros: clientes.length + txs.length + creditos.length + asientos.length },
      { zona: "GOLD (oro)", descripcion: "Agregados para BI: KPIs de captación, cartera, operación por ciudad", ubicacion: "warehouse.bi.*", datasets: 6, registros: 6 },
    ];
    const linaje = [
      { origen: "Core Banking", via: "cuenta.abierta, pago.registrado, transferencia.realizada", destino: "curated.transacciones → gold.captacion" },
      { origen: "Colocación", via: "credito.* , cobranza.gestionada", destino: "curated.creditos → gold.cartera, modelo PD" },
      { origen: "Contabilidad", via: "asiento en cada evento", destino: "curated.asientos → gold.estados_financieros" },
      { origen: "Riesgos", via: "alerta.aml, incidente.registrado", destino: "gold.riesgo → informes UIAF" },
    ];
    const calidad: ReglaCalidad[] = [
      { regla: "Todo evento tiene cliente y ciudad", dominio: "raw.eventos", evaluados: eventos.length, incumplen: eventos.filter((e) => !e.clienteId || !e.ciudad).length },
      { regla: "Montos de eventos no negativos", dominio: "raw.eventos", evaluados: eventos.length, incumplen: eventos.filter((e) => Number(e.datos.monto ?? 0) < 0).length },
      { regla: "Clientes con email de contacto", dominio: "curated.clientes", evaluados: clientes.length, incumplen: clientes.filter((c) => !c.email).length },
      { regla: "Clientes con KYC verificado", dominio: "curated.clientes", evaluados: clientes.length, incumplen: clientes.filter((c) => !c.kycVerificado).length },
      { regla: "Transacciones con ciudad válida", dominio: "curated.transacciones", evaluados: txs.length, incumplen: txs.filter((t) => !t.ciudad).length },
      { regla: "Asientos cuadrados (débito = crédito)", dominio: "curated.asientos", evaluados: asientos.length, incumplen: asientos.filter((a) => !a.cuadra).length },
      { regla: "Créditos desembolsados con tabla de amortización", dominio: "curated.creditos", evaluados: creditos.filter((c) => c.estado === "DESEMBOLSADO").length, incumplen: creditos.filter((c) => c.estado === "DESEMBOLSADO" && c.cuotas.length === 0).length },
    ].map((r) => ({ ...r, aprobada: r.incumplen === 0 }));
    return { zonas, porTopico, linaje, calidad, muestra: eventos.slice(-15).reverse() };
  }
}

/** UC-018: modelos predictivos — probabilidad de incumplimiento por crédito y pronóstico de operación/captación. */
export class ModelosPredictivos extends CasoDeUsoBase {
  async ejecutar() {
    const hoy = this.ahora();
    const creditos = (await this.d.core.listarCreditos()).filter((c) => c.estado === "DESEMBOLSADO" || c.estado === "APROBADO" || c.estado === "SOLICITADO");
    const scoring = [];
    for (const c of creditos) {
      const cliente = (await this.d.core.obtenerCliente(c.clienteId))!;
      const r = probabilidadIncumplimiento({
        relacionCuotaIngreso: cliente.ingresosMensuales > 0 ? c.valorCuota / cliente.ingresosMensuales : 2,
        diasMora: c.diasMora(hoy), cuotasPagadas: c.cuotas.filter((q) => q.pagada).length, nivelRiesgoKYC: cliente.kyc.nivelRiesgo, esPersonaJuridica: cliente.tipo === "JURIDICA",
      });
      scoring.push({ credito: c as Credito, cliente: cliente.nombre, ciudad: cliente.ciudad, ...r, perdidaEsperada: Math.round(r.pd * (c.estado === "DESEMBOLSADO" ? c.saldoCapital : c.monto) * 0.45) });
    }
    scoring.sort((a, b) => b.pd - a.pd);
    const eventos = await this.d.dataLake.listarEventos();
    const porDia = new Map<string, { ops: number; captacion: number }>();
    for (const e of eventos) {
      const d = e.fecha.slice(0, 10);
      const v = porDia.get(d) ?? { ops: 0, captacion: 0 };
      v.ops += 1;
      v.captacion += Number(e.datos.deltaCaptacion ?? 0);
      porDia.set(d, v);
    }
    const dias = [...porDia.entries()].sort((a, b) => a[0].localeCompare(b[0])).slice(-21);
    const ops = pronosticoLineal(dias.map(([, v]) => v.ops), 7);
    let acum = 0;
    const captacionAcum = dias.map(([, v]) => (acum += v.captacion));
    const cap = pronosticoLineal(captacionAcum, 7);
    return {
      scoring,
      perdidaEsperadaTotal: scoring.reduce((s, x) => s + x.perdidaEsperada, 0),
      pronosticoOperaciones: { historico: dias.map(([dia, v]) => ({ dia, valor: v.ops })), pronostico: ops.pronostico.map((v) => Math.round(v)), r2: ops.r2, pendiente: ops.pendiente },
      pronosticoCaptacion: { historico: dias.map(([dia], i) => ({ dia, valor: captacionAcum[i] })), pronostico: cap.pronostico.map((v) => Math.round(v)), r2: cap.r2, pendiente: cap.pendiente },
    };
  }
}
