import { ErrorDominio } from "@/domain/comunes";
import { UMBRAL_AML } from "@/domain/ReglasRiesgo";
import { Actor } from "@/domain/Usuario";
import { CasoDeUsoBase } from "../../comunes/CasoDeUsoBase";
import type { InformeRegulatorio } from "../../puertos";
import { ConsultarCartera } from "../cartera/GestionarCartera";
import { BANCO, ConsultarTesoreria } from "../finanzas/GestionFinanciera";

export const TIPOS_INFORME = {
  ROE: { nombre: "Reporte de transacciones en efectivo (ROE)", entidad: "UIAF" },
  ROS: { nombre: "Reporte de operaciones sospechosas (ROS)", entidad: "UIAF" },
  CARTERA: { nombre: "Cartera por calificación y provisiones (Formato 341)", entidad: "Superintendencia Financiera" },
  CAPTACION: { nombre: "Captaciones por producto y ciudad", entidad: "Superintendencia Financiera" },
  ENCAJE: { nombre: "Posición de encaje bancario", entidad: "Banco de la República" },
  BALANCE: { nombre: "Balance de prueba (transmisión PUC)", entidad: "Superintendencia Financiera" },
} as const;
export type TipoInforme = keyof typeof TIPOS_INFORME;

/** UC-014 Generar informes regulatorios para UIAF, Superfinanciera y Banco de la República. */
export class GenerarInformeRegulatorio extends CasoDeUsoBase {
  constructor(d: ConstructorParameters<typeof CasoDeUsoBase>[0], private readonly cartera: ConsultarCartera, private readonly tesoreria: ConsultarTesoreria) {
    super(d);
  }

  async ejecutar(tipo: TipoInforme, actor: Actor): Promise<InformeRegulatorio> {
    return this.auditado(actor, `UC-014 GenerarInforme/${tipo}`, "InformeRegulatorio", async () => {
      const def = TIPOS_INFORME[tipo];
      if (!def) throw new ErrorDominio("Tipo de informe inválido", "DATO_INVALIDO");
      const { columnas, filas } = await this.construir(tipo);
      const previos = (await this.d.erp.listarInformes()).filter((i) => i.entidad === def.entidad).length;
      const prefijo = def.entidad === "UIAF" ? "UIAF" : def.entidad.startsWith("Banco") ? "BANREP" : "SFC";
      const informe: InformeRegulatorio = {
        radicado: `${prefijo}-${this.ahora().getFullYear()}-${String(previos + 1).padStart(5, "0")}`,
        tipo, nombre: def.nombre, entidad: def.entidad, fecha: this.ahora(), usuario: actor.usuario, registros: filas.length, columnas, filas,
      };
      await this.d.erp.registrarInforme(informe);
      await this.publicar("informe.generado", BANCO, actor, { radicado: informe.radicado, tipo, entidad: def.entidad, registros: filas.length });
      return { resultado: informe, entidadId: informe.radicado, detalle: `${def.nombre}: ${filas.length} registros para ${def.entidad}` };
    });
  }

  private async construir(tipo: TipoInforme): Promise<{ columnas: string[]; filas: (string | number)[][] }> {
    const clientes = new Map((await this.d.core.listarClientes()).map((c) => [c.id, c]));
    const fecha = (d: Date) => d.toISOString().slice(0, 10);
    switch (tipo) {
      case "ROE": {
        const efectivo = (await this.d.core.listarTransacciones()).filter((t) => (t.canal === "CAJA" || t.canal === "OFICINA") && ["RECAUDO", "RETIRO", "APERTURA", "PAGO_CUOTA", "CONSTITUCION_CDT"].includes(t.tipo) && t.monto >= UMBRAL_AML);
        return {
          columnas: ["Fecha", "Transacción", "Tipo", "Documento", "Cliente", "Ciudad", "Monto COP"],
          filas: efectivo.map((t) => [fecha(t.fecha), t.id, t.tipo, clientes.get(t.clienteId)?.documento ?? "", clientes.get(t.clienteId)?.nombre ?? t.clienteId, t.ciudad, t.monto]),
        };
      }
      case "ROS": {
        const alertas = (await this.d.riesgos.listarAlertas()).filter((a) => a.estado === "REPORTADA_UIAF");
        return {
          columnas: ["Fecha", "Alerta", "Tipo", "Documento", "Cliente", "Monto COP", "Descripción", "Analista"],
          filas: alertas.map((a) => [fecha(a.fecha), a.id, a.tipo, clientes.get(a.clienteId)?.documento ?? "", clientes.get(a.clienteId)?.nombre ?? "", a.monto, a.descripcion, a.gestionadaPor ?? ""]),
        };
      }
      case "CARTERA": {
        const r = await this.cartera.ejecutar();
        return {
          columnas: ["Crédito", "Documento", "Cliente", "Modalidad", "Ciudad", "Saldo capital", "Días mora", "Calificación", "Provisión"],
          filas: r.items.map((i) => [i.credito.id, i.cliente.documento, i.cliente.nombre, i.credito.tipo, i.cliente.ciudad, i.saldoCapital, i.diasMora, i.calificacion, i.provisionRequerida]),
        };
      }
      case "CAPTACION": {
        const cuentas = await this.d.core.listarCuentas();
        const cdts = (await this.d.core.listarCDTs()).filter((c) => c.estado !== "REDIMIDO");
        const m = new Map<string, number>();
        for (const c of cuentas) { const k = `${c.tipo}|${clientes.get(c.clienteId)?.ciudad}`; m.set(k, (m.get(k) ?? 0) + c.saldo); }
        for (const c of cdts) { const k = `CDT|${clientes.get(c.clienteId)?.ciudad}`; m.set(k, (m.get(k) ?? 0) + c.monto); }
        return { columnas: ["Producto", "Ciudad", "Saldo COP"], filas: [...m.entries()].sort().map(([k, v]) => [...k.split("|"), v]) };
      }
      case "ENCAJE": {
        const t = await this.tesoreria.ejecutar();
        return {
          columnas: ["Concepto", "Valor COP"],
          filas: [["Depósitos a la vista", t.depositosVista], ["CDT", t.cdt], ["Encaje requerido", t.encajeRequerido], ["Caja", t.caja], ["Banco de la República", t.bancoRepublica], ["Disponible para encaje", t.disponibleEncaje], ["Excedente / (defecto)", t.excedente]],
        };
      }
      case "BALANCE": {
        const b = await this.d.contabilidad.balanceComprobacion();
        return { columnas: ["Cuenta", "Nombre", "Débitos", "Créditos", "Saldo deudor", "Saldo acreedor"], filas: b.filas.map((f) => [f.codigoCuenta, f.nombreCuenta, f.debitos, f.creditos, f.saldoDeudor, f.saldoAcreedor]) };
      }
    }
  }
}

export class ListarInformes extends CasoDeUsoBase {
  async ejecutar(): Promise<InformeRegulatorio[]> {
    return [...(await this.d.erp.listarInformes())].reverse();
  }
}
