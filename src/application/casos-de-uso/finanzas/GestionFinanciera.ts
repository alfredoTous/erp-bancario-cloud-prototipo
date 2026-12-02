import { Asiento, LineaAsiento } from "@/domain/Asiento";
import { Cliente } from "@/domain/Cliente";
import { ErrorDominio, generarId, validarMontoPositivo } from "@/domain/comunes";
import { construirEstadosFinancieros, EstadosFinancieros, indicadoresFinancieros } from "@/domain/EstadosFinancieros";
import { cuentaPorCodigo, PUC } from "@/domain/PlanDeCuentas";
import { RubroPresupuesto, semaforoEjecucion, Semaforo, validarRubro } from "@/domain/Presupuesto";
import { Actor } from "@/domain/Usuario";
import { CasoDeUsoBase } from "../../comunes/CasoDeUsoBase";
import type { InversionTesoreria } from "../../puertos";

/** Los eventos internos del banco (tesorería, ajustes, cierres) usan este titular sintético con sede en Bogotá. */
export const BANCO = { id: "BANCO", ciudad: "Bogotá" } as Cliente;

/** Saldo neto de una cuenta PUC (naturaleza débito positiva). */
export function saldoCuenta(filas: { codigoCuenta: string; debitos: number; creditos: number }[], codigo: string, naturalezaDebito = true): number {
  const f = filas.find((x) => x.codigoCuenta === codigo);
  if (!f) return 0;
  return naturalezaDebito ? f.debitos - f.creditos : f.creditos - f.debitos;
}

/** UC-012: asiento manual de ajuste (solo director financiero), siempre en partida doble. */
export class RegistrarAsientoManual extends CasoDeUsoBase {
  async ejecutar(e: { descripcion: string; lineas: { codigoCuenta: string; debito: number; credito: number }[] }, actor: Actor): Promise<Asiento> {
    return this.auditado(actor, "UC-012 RegistrarAsientoManual", "Asiento", async () => {
      if (actor.rol !== "DIRECTOR_FINANCIERO") throw new ErrorDominio("Solo el director financiero registra ajustes manuales", "NO_AUTORIZADO");
      if (!e.descripcion?.trim()) throw new ErrorDominio("La descripción del ajuste es obligatoria", "DATO_INVALIDO");
      const lineas: LineaAsiento[] = e.lineas.map((l) => {
        const cuenta = cuentaPorCodigo(l.codigoCuenta);
        if (!cuenta) throw new ErrorDominio(`Cuenta PUC ${l.codigoCuenta} no existe en el catálogo`, "DATO_INVALIDO");
        return { codigoCuenta: cuenta.codigo, nombreCuenta: cuenta.nombre, debito: Number(l.debito) || 0, credito: Number(l.credito) || 0 };
      });
      const fecha = this.ahora();
      const asiento = Asiento.crear({ fecha, descripcion: `AJUSTE: ${e.descripcion.trim()}`, referencia: generarId("AJU"), lineas });
      await this.publicar("contabilidad.ajuste", BANCO, actor, { descripcion: e.descripcion, total: asiento.totalDebitos }, asiento);
      return { resultado: asiento, entidadId: asiento.id, detalle: `${e.descripcion} por ${asiento.totalDebitos.toLocaleString("es-CO")} COP` };
    });
  }
}

/** UC-012: balance general, estado de resultados e indicadores. */
export class ConsultarEstadosFinancieros extends CasoDeUsoBase {
  async ejecutar(): Promise<{ estados: EstadosFinancieros; indicadores: ReturnType<typeof indicadoresFinancieros>; fechaCorte: Date }> {
    const b = await this.d.contabilidad.balanceComprobacion();
    const estados = construirEstadosFinancieros(b.filas);
    const cartera = saldoCuenta(b.filas, PUC.CARTERA_CREDITOS.codigo);
    const depositos = saldoCuenta(b.filas, PUC.DEPOSITOS_AHORRO.codigo, false) + saldoCuenta(b.filas, PUC.DEPOSITOS_CORRIENTE.codigo, false) + saldoCuenta(b.filas, PUC.CDT.codigo, false);
    return { estados, indicadores: indicadoresFinancieros(estados, cartera, depositos), fechaCorte: this.ahora() };
  }
}

export const ENCAJE = { vista: 0.08, cdt: 0.035 };

export interface PosicionTesoreria {
  caja: number;
  bancoRepublica: number;
  inversiones: number;
  depositosVista: number;
  cdt: number;
  encajeRequerido: number;
  disponibleEncaje: number;
  excedente: number;
  cumpleEncaje: boolean;
  efectivoPorCiudad: { ciudad: string; entradas: number; salidas: number; neto: number }[];
  inversionesDetalle: InversionTesoreria[];
  flujoDiario: { dia: string; entradas: number; salidas: number }[];
}

/** Tesorería: posición de liquidez, encaje legal y portafolio de inversiones. */
export class ConsultarTesoreria extends CasoDeUsoBase {
  async ejecutar(): Promise<PosicionTesoreria> {
    const b = await this.d.contabilidad.balanceComprobacion();
    const caja = saldoCuenta(b.filas, PUC.CAJA.codigo);
    const bancoRepublica = saldoCuenta(b.filas, PUC.BANCO_REPUBLICA.codigo);
    const inversiones = saldoCuenta(b.filas, PUC.INVERSIONES_TES.codigo);
    const depositosVista = saldoCuenta(b.filas, PUC.DEPOSITOS_AHORRO.codigo, false) + saldoCuenta(b.filas, PUC.DEPOSITOS_CORRIENTE.codigo, false);
    const cdt = saldoCuenta(b.filas, PUC.CDT.codigo, false);
    const encajeRequerido = Math.round(depositosVista * ENCAJE.vista + cdt * ENCAJE.cdt);
    const disponibleEncaje = caja + bancoRepublica;
    const txs = await this.d.core.listarTransacciones();
    const efectivo = txs.filter((t) => (t.canal === "CAJA" || t.canal === "OFICINA") && !(t.tipo === "TRANSFERENCIA") && (["APERTURA", "RECAUDO", "RETIRO"].includes(t.tipo) || (!t.cuentaId && ["PAGO_CUOTA", "CONSTITUCION_CDT"].includes(t.tipo))));
    const porCiudad = new Map<string, { entradas: number; salidas: number }>();
    const porDia = new Map<string, { entradas: number; salidas: number }>();
    for (const t of efectivo) {
      const entrada = t.tipo !== "RETIRO";
      const c = porCiudad.get(t.ciudad) ?? { entradas: 0, salidas: 0 };
      const d = porDia.get(t.fecha.toISOString().slice(0, 10)) ?? { entradas: 0, salidas: 0 };
      if (entrada) { c.entradas += t.monto; d.entradas += t.monto; } else { c.salidas += t.monto; d.salidas += t.monto; }
      porCiudad.set(t.ciudad, c);
      porDia.set(t.fecha.toISOString().slice(0, 10), d);
    }
    const inversionesDetalle = await this.d.erp.listarInversiones();
    return {
      caja, bancoRepublica, inversiones, depositosVista, cdt, encajeRequerido, disponibleEncaje,
      excedente: disponibleEncaje - encajeRequerido, cumpleEncaje: disponibleEncaje >= encajeRequerido,
      efectivoPorCiudad: [...porCiudad.entries()].map(([ciudad, v]) => ({ ciudad, ...v, neto: v.entradas - v.salidas })),
      inversionesDetalle,
      flujoDiario: [...porDia.entries()].sort((a, b) => a[0].localeCompare(b[0])).slice(-20).map(([dia, v]) => ({ dia, ...v })),
    };
  }
}

export const TITULOS_TES = [
  { titulo: "TES tasa fija 2028", tasaEA: 0.098, plazoDias: 730 },
  { titulo: "TES UVR 2030", tasaEA: 0.105, plazoDias: 1460 },
  { titulo: "TES corto plazo (TCO) 2027", tasaEA: 0.092, plazoDias: 360 },
];

/** Tesorería: invierte excedentes de liquidez en TES sin violar el encaje legal. */
export class InvertirExcedentes extends CasoDeUsoBase {
  constructor(d: ConstructorParameters<typeof CasoDeUsoBase>[0], private readonly tesoreria: ConsultarTesoreria) {
    super(d);
  }

  async ejecutar(e: { titulo: string; monto: number }, actor: Actor): Promise<InversionTesoreria> {
    return this.auditado(actor, "Tesoreria InvertirExcedentes", "Inversion", async () => {
      validarMontoPositivo(e.monto);
      const titulo = TITULOS_TES.find((t) => t.titulo === e.titulo);
      if (!titulo) throw new ErrorDominio("Título no disponible", "DATO_INVALIDO");
      const pos = await this.tesoreria.ejecutar();
      if (e.monto > pos.bancoRepublica) throw new ErrorDominio("No hay saldo suficiente en Banco de la República", "FONDOS_INSUFICIENTES");
      if (e.monto > pos.excedente) {
        throw new ErrorDominio(`La inversión dejaría el encaje en defecto. Excedente disponible: ${pos.excedente.toLocaleString("es-CO")} COP`, "ENCAJE_INSUFICIENTE");
      }
      const fecha = this.ahora();
      const inv: InversionTesoreria = { id: generarId("INV"), fecha, titulo: titulo.titulo, valorNominal: e.monto, tasaEA: titulo.tasaEA, plazoDias: titulo.plazoDias, usuario: actor.usuario, valorActual: e.monto };
      await this.d.erp.registrarInversion(inv);
      const asiento = Asiento.crear({ fecha, descripcion: `Compra ${titulo.titulo}`, referencia: inv.id, lineas: [Asiento.debe(PUC.INVERSIONES_TES, e.monto), Asiento.haber(PUC.BANCO_REPUBLICA, e.monto)] });
      await this.publicar("tesoreria.inversion", BANCO, actor, { inversionId: inv.id, titulo: titulo.titulo, monto: e.monto, tasaEA: titulo.tasaEA }, asiento);
      return { resultado: inv, entidadId: inv.id, detalle: `${titulo.titulo} por ${e.monto.toLocaleString("es-CO")} COP al ${(titulo.tasaEA * 100).toFixed(1)}% EA` };
    });
  }
}

export interface EjecucionRubro extends RubroPresupuesto {
  ejecutado: number;
  porcentaje: number;
  semaforo: Semaforo;
}

/** Presupuesto: ejecución contra contabilidad (ingresos/gastos) y Data Lake (metas comerciales). */
export class ConsultarPresupuesto extends CasoDeUsoBase {
  async ejecutar(): Promise<EjecucionRubro[]> {
    const [rubros, b, eventos] = await Promise.all([this.d.erp.obtenerPresupuesto(), this.d.contabilidad.balanceComprobacion(), this.d.dataLake.listarEventos()]);
    const desembolsos = eventos.filter((e) => e.topico === "credito.desembolsado").reduce((s, e) => s + Number(e.datos.monto ?? 0), 0);
    const captacion = eventos.reduce((s, e) => s + Number(e.datos.deltaCaptacion ?? 0), 0);
    return rubros.map((r) => {
      let ejecutado = 0;
      if (r.tipo === "INGRESO") ejecutado = saldoCuenta(b.filas, r.fuente, false);
      else if (r.tipo === "GASTO") ejecutado = saldoCuenta(b.filas, r.fuente, true);
      else ejecutado = r.fuente === "DESEMBOLSOS" ? desembolsos : captacion;
      return { ...r, ejecutado, ...semaforoEjecucion(r.tipo, ejecutado, r.presupuestado) };
    });
  }
}

export class ActualizarPresupuesto extends CasoDeUsoBase {
  async ejecutar(e: { codigo: string; presupuestado: number }, actor: Actor): Promise<RubroPresupuesto> {
    return this.auditado(actor, "Presupuesto ActualizarRubro", "Presupuesto", async () => {
      const rubros = await this.d.erp.obtenerPresupuesto();
      const r = rubros.find((x) => x.codigo === e.codigo);
      if (!r) throw new ErrorDominio("Rubro no existe", "NO_ENCONTRADO");
      const anterior = r.presupuestado;
      r.presupuestado = e.presupuestado;
      validarRubro(r);
      await this.d.erp.guardarPresupuesto(rubros);
      return { resultado: r, entidadId: r.codigo, detalle: `${r.nombre}: ${anterior.toLocaleString("es-CO")} → ${e.presupuestado.toLocaleString("es-CO")}` };
    }, e.codigo);
  }
}
