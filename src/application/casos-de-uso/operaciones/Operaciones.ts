import { Asiento } from "@/domain/Asiento";
import { Conciliacion } from "@/domain/Conciliacion";
import { ErrorDominio } from "@/domain/comunes";
import { PUC } from "@/domain/PlanDeCuentas";
import { Transaccion } from "@/domain/Transaccion";
import { Actor } from "@/domain/Usuario";
import { CasoDeUsoBase } from "../../comunes/CasoDeUsoBase";
import { ConstituirProvisiones } from "../cartera/GestionarCartera";
import { BANCO, saldoCuenta } from "../finanzas/GestionFinanciera";

/**
 * Operaciones — conciliación automática entre sistemas:
 * Core Banking vs Contabilidad (por producto), ERP vs Contabilidad (inversiones) y Bus vs Data Lake (eventos).
 */
export class EjecutarConciliacion extends CasoDeUsoBase {
  async ejecutar(actor: Actor): Promise<Conciliacion> {
    return this.auditado(actor, "Operaciones EjecutarConciliacion", "Conciliacion", async () => {
      const [cuentas, cdts, creditos, b, inversiones, eventosLake, mensajesBus] = await Promise.all([
        this.d.core.listarCuentas(), this.d.core.listarCDTs(), this.d.core.listarCreditos(), this.d.contabilidad.balanceComprobacion(),
        this.d.erp.listarInversiones(), this.d.dataLake.listarEventos(), this.d.bus.historial(Number.MAX_SAFE_INTEGER),
      ]);
      const suma = (xs: number[]) => xs.reduce((s, x) => s + x, 0);
      const c = Conciliacion.ejecutar(this.ahora(), actor.usuario, [
        { concepto: "Depósitos de ahorro", fuenteA: "Core Banking (saldos)", valorA: suma(cuentas.filter((x) => x.tipo === "AHORRO").map((x) => x.saldo)), fuenteB: "Contabilidad 2120", valorB: saldoCuenta(b.filas, PUC.DEPOSITOS_AHORRO.codigo, false) },
        { concepto: "Depósitos en cuenta corriente", fuenteA: "Core Banking (saldos)", valorA: suma(cuentas.filter((x) => x.tipo === "CORRIENTE").map((x) => x.saldo)), fuenteB: "Contabilidad 2105", valorB: saldoCuenta(b.filas, PUC.DEPOSITOS_CORRIENTE.codigo, false) },
        { concepto: "CDT vigentes", fuenteA: "Core Banking (títulos)", valorA: suma(cdts.filter((x) => x.estado !== "REDIMIDO").map((x) => x.monto)), fuenteB: "Contabilidad 2107", valorB: saldoCuenta(b.filas, PUC.CDT.codigo, false) },
        { concepto: "Cartera de créditos (capital)", fuenteA: "Core Banking (amortizaciones)", valorA: suma(creditos.map((x) => x.saldoCapital)), fuenteB: "Contabilidad 1411", valorB: saldoCuenta(b.filas, PUC.CARTERA_CREDITOS.codigo) },
        { concepto: "Portafolio de inversiones TES", fuenteA: "ERP Tesorería", valorA: suma(inversiones.map((x) => x.valorActual)), fuenteB: "Contabilidad 1302", valorB: saldoCuenta(b.filas, PUC.INVERSIONES_TES.codigo) },
        { concepto: "Eventos de negocio", fuenteA: "Bus de eventos (log)", valorA: mensajesBus.length, fuenteB: "Data Lake (zona raw)", valorB: eventosLake.length },
        { concepto: "Partida doble", fuenteA: "Total débitos", valorA: b.totalDebitos, fuenteB: "Total créditos", valorB: b.totalCreditos },
      ]);
      await this.d.erp.registrarConciliacion(c);
      return { resultado: c, entidadId: c.id, detalle: c.conciliada ? "Todas las partidas conciliadas" : `${c.partidasConDiferencia} partida(s) con diferencia` };
    });
  }
}

export class ListarConciliaciones extends CasoDeUsoBase {
  async ejecutar(): Promise<Conciliacion[]> {
    return [...(await this.d.erp.listarConciliaciones())].reverse();
  }
}

export interface FiltroTransacciones { ciudad?: string; canal?: string; tipo?: string; texto?: string }

/** Operaciones — monitor transaccional consolidado de las 5 ciudades y todos los canales. */
export class ConsultarTransacciones extends CasoDeUsoBase {
  async ejecutar(f: FiltroTransacciones): Promise<{ transacciones: Transaccion[]; total: number; porCanal: Record<string, number>; porTipo: Record<string, number>; volumen: number }> {
    const t = f.texto?.toLowerCase();
    const todas = (await this.d.core.listarTransacciones())
      .filter((x) => !f.ciudad || x.ciudad === f.ciudad)
      .filter((x) => !f.canal || x.canal === f.canal)
      .filter((x) => !f.tipo || x.tipo === f.tipo)
      .filter((x) => !t || `${x.id} ${x.descripcion} ${x.clienteId}`.toLowerCase().includes(t))
      .sort((a, b) => b.fecha.getTime() - a.fecha.getTime());
    const porCanal: Record<string, number> = {};
    const porTipo: Record<string, number> = {};
    for (const x of todas) {
      porCanal[x.canal] = (porCanal[x.canal] ?? 0) + 1;
      porTipo[x.tipo] = (porTipo[x.tipo] ?? 0) + 1;
    }
    return { transacciones: todas.slice(0, 300), total: todas.length, porCanal, porTipo, volumen: todas.reduce((s, x) => s + x.monto, 0) };
  }
}

export interface ResultadoCierre {
  fechaNegocio: Date;
  dias: number;
  interesesAhorro: number;
  cuentasRemuneradas: number;
  cdtsVencidos: number;
  cuotasVencidas: number;
  valoracionInversiones: number;
  ajusteProvision: number;
  respaldoId: string;
}

/**
 * Cierre diario (proceso batch nocturno): avanza la fecha de negocio y ejecuta
 * liquidación de intereses de ahorro, vencimiento de CDT, mora de cuotas, valoración de
 * inversiones, provisión de cartera y respaldo automático.
 */
export class EjecutarCierreDiario extends CasoDeUsoBase {
  constructor(d: ConstructorParameters<typeof CasoDeUsoBase>[0], private readonly provisiones: ConstituirProvisiones) {
    super(d);
  }

  async ejecutar(dias: number, actor: Actor): Promise<ResultadoCierre> {
    return this.auditado(actor, "Batch EjecutarCierreDiario", "Cierre", async () => {
      if (!Number.isInteger(dias) || dias < 1 || dias > 90) throw new ErrorDominio("El cierre avanza entre 1 y 90 días", "DATO_INVALIDO");
      this.d.reloj.avanzarDias(dias);
      const fecha = this.ahora();

      // 1. Intereses de cuentas de ahorro
      let interesesAhorro = 0;
      let cuentasRemuneradas = 0;
      for (const cuenta of await this.d.core.listarCuentas()) {
        if (cuenta.estado !== "ACTIVA") continue;
        const interes = cuenta.interesPorDias(dias);
        if (interes <= 0) continue;
        cuenta.depositar(interes);
        await this.d.core.guardarCuenta(cuenta);
        const cliente = await this.d.core.obtenerCliente(cuenta.clienteId);
        await this.d.core.registrarTransaccion(Transaccion.registrar({
          tipo: "INTERES_AHORRO", naturaleza: "CREDITO", monto: interes, clienteId: cuenta.clienteId, ciudad: cliente?.ciudad ?? "Bogotá", canal: "SISTEMA",
          descripcion: `Liquidación de intereses (${dias} día(s), 3 % EA)`, fecha, cuentaId: cuenta.id, saldoResultante: cuenta.saldo,
        }));
        interesesAhorro += interes;
        cuentasRemuneradas += 1;
      }
      if (interesesAhorro > 0) {
        const asiento = Asiento.crear({ fecha, descripcion: `Liquidación intereses de ahorro (${cuentasRemuneradas} cuentas)`, referencia: `CIERRE-${fecha.toISOString().slice(0, 10)}`, lineas: [Asiento.debe(PUC.GASTO_INTERESES, interesesAhorro), Asiento.haber(PUC.DEPOSITOS_AHORRO, interesesAhorro)] });
        await this.publicar("intereses.liquidados", BANCO, actor, { cuentas: cuentasRemuneradas, total: interesesAhorro, dias, deltaCaptacion: interesesAhorro }, asiento);
      }

      // 2. CDT que llegan a su vencimiento
      let cdtsVencidos = 0;
      for (const cdt of await this.d.core.listarCDTs()) {
        if (cdt.marcarSiVencido(fecha)) { cdtsVencidos += 1; await this.d.core.guardarCDT(cdt); }
      }

      // 3. Mora de cuotas
      let cuotasVencidas = 0;
      for (const credito of await this.d.core.listarCreditos()) {
        const n = credito.actualizarMora(fecha);
        if (n > 0) { cuotasVencidas += n; await this.d.core.guardarCredito(credito); }
      }

      // 4. Valoración del portafolio de inversiones
      let valoracion = 0;
      const inversiones = await this.d.erp.listarInversiones();
      for (const inv of inversiones) {
        const v = Math.round(inv.valorActual * (Math.pow(1 + inv.tasaEA, dias / 365) - 1));
        inv.valorActual += v;
        valoracion += v;
        await this.d.erp.actualizarInversion(inv);
      }
      if (valoracion > 0) {
        const asiento = Asiento.crear({ fecha, descripcion: `Valoración portafolio TES (${inversiones.length} títulos)`, referencia: `VAL-${fecha.toISOString().slice(0, 10)}`, lineas: [Asiento.debe(PUC.INVERSIONES_TES, valoracion), Asiento.haber(PUC.INGRESOS_INVERSIONES, valoracion)] });
        await this.publicar("tesoreria.inversion", BANCO, actor, { tipo: "VALORACION", monto: valoracion, dias }, asiento);
      }

      // 5. Provisiones de cartera (sub-proceso auditado por su cuenta)
      const prov = await this.provisiones.ejecutar(actor);

      // 6. Respaldo automático post-cierre (UC-017)
      const respaldo = await this.d.plataforma.crearRespaldo("AUTOMATICO", actor.usuario);

      const resultado: ResultadoCierre = { fechaNegocio: fecha, dias, interesesAhorro, cuentasRemuneradas, cdtsVencidos, cuotasVencidas, valoracionInversiones: valoracion, ajusteProvision: prov.ajuste, respaldoId: respaldo.id };
      await this.publicar("cierre.ejecutado", BANCO, actor, { dias, fecha: fecha.toISOString(), interesesAhorro, cdtsVencidos, cuotasVencidas, valoracion, ajusteProvision: prov.ajuste, respaldo: respaldo.id });
      return {
        resultado,
        entidadId: `CIERRE-${fecha.toISOString().slice(0, 10)}`,
        detalle: `+${dias} día(s): intereses ${interesesAhorro.toLocaleString("es-CO")}, ${cdtsVencidos} CDT vencidos, ${cuotasVencidas} cuotas en mora, provisión ${prov.ajuste.toLocaleString("es-CO")}, respaldo ${respaldo.id}`,
      };
    });
  }
}
