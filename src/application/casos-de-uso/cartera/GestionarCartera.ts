import { Asiento } from "@/domain/Asiento";
import { BANDAS_MORA, Calificacion, estrategiaCobranza, evaluarCredito, PosicionCartera, RANGOS_CALIFICACION } from "@/domain/Cartera";
import { Cliente } from "@/domain/Cliente";
import { ErrorDominio } from "@/domain/comunes";
import { GestionCobranza, ResultadoGestion, TipoGestion } from "@/domain/GestionCobranza";
import { PUC } from "@/domain/PlanDeCuentas";
import { Actor } from "@/domain/Usuario";
import { CasoDeUsoBase, ErrorAplicacion } from "../../comunes/CasoDeUsoBase";
import { BANCO } from "../finanzas/GestionFinanciera";

export interface ItemCartera extends PosicionCartera {
  cliente: Cliente;
  estrategia: string;
  ultimaGestion?: GestionCobranza;
  gestiones: number;
}

export interface ResumenCartera {
  items: ItemCartera[];
  totalCartera: number;
  carteraVencida: number;
  indicadorMora: number;
  provisionRequerida: number;
  provisionConstituida: number;
  porCalificacion: { calificacion: Calificacion; descripcion: string; creditos: number; saldo: number; provision: number }[];
  porBanda: { banda: string; creditos: number; saldo: number }[];
  porTipo: { tipo: string; saldo: number; creditos: number }[];
  porCiudad: { ciudad: string; saldo: number; creditos: number }[];
}

/** UC-011 Gestionar cartera y cobranza: aging, calificación A-E, provisiones y estrategia de cobro. */
export class ConsultarCartera extends CasoDeUsoBase {
  async ejecutar(): Promise<ResumenCartera> {
    const hoy = this.ahora();
    const creditos = (await this.d.core.listarCreditos()).filter((c) => c.estado === "DESEMBOLSADO");
    const gestiones = await this.d.core.listarGestionesCobranza();
    const items: ItemCartera[] = [];
    for (const credito of creditos) {
      const cliente = (await this.d.core.obtenerCliente(credito.clienteId))!;
      const propias = gestiones.filter((g) => g.creditoId === credito.id).sort((a, b) => b.fecha.getTime() - a.fecha.getTime());
      const pos = evaluarCredito(credito, hoy);
      items.push({ ...pos, cliente, estrategia: estrategiaCobranza(pos.diasMora), ultimaGestion: propias[0], gestiones: propias.length });
    }
    items.sort((a, b) => b.diasMora - a.diasMora || b.saldoCapital - a.saldoCapital);
    const totalCartera = items.reduce((s, i) => s + i.saldoCapital, 0);
    const carteraVencida = items.filter((i) => i.diasMora > 30).reduce((s, i) => s + i.saldoCapital, 0);
    const balance = await this.d.contabilidad.balanceComprobacion();
    const fila1498 = balance.filas.find((f) => f.codigoCuenta === PUC.PROVISION_CARTERA.codigo);
    const agrupar = <K extends string>(clave: (i: ItemCartera) => K) => {
      const m = new Map<K, { saldo: number; creditos: number }>();
      for (const i of items) {
        const g = m.get(clave(i)) ?? { saldo: 0, creditos: 0 };
        g.saldo += i.saldoCapital;
        g.creditos += 1;
        m.set(clave(i), g);
      }
      return m;
    };
    const porBandaMap = agrupar((i) => i.banda);
    return {
      items, totalCartera, carteraVencida, indicadorMora: totalCartera ? carteraVencida / totalCartera : 0,
      provisionRequerida: items.reduce((s, i) => s + i.provisionRequerida, 0),
      provisionConstituida: fila1498 ? fila1498.creditos - fila1498.debitos : 0,
      porCalificacion: RANGOS_CALIFICACION.map((r) => {
        const del = items.filter((i) => i.calificacion === r.calificacion);
        return { calificacion: r.calificacion, descripcion: r.descripcion, creditos: del.length, saldo: del.reduce((s, i) => s + i.saldoCapital, 0), provision: del.reduce((s, i) => s + i.provisionRequerida, 0) };
      }),
      porBanda: BANDAS_MORA.map((b) => ({ banda: b, ...(porBandaMap.get(b) ?? { saldo: 0, creditos: 0 }) })),
      porTipo: [...agrupar((i) => i.credito.tipo).entries()].map(([tipo, v]) => ({ tipo, ...v })),
      porCiudad: [...agrupar((i) => i.cliente.ciudad).entries()].map(([ciudad, v]) => ({ ciudad, ...v })),
    };
  }
}

/** UC-011: registrar una gestión de cobranza (llamada, SMS, acuerdo de pago...). */
export class RegistrarGestionCobranza extends CasoDeUsoBase {
  async ejecutar(e: { creditoId: string; tipo: TipoGestion; resultado: ResultadoGestion; observacion: string; fechaCompromiso?: Date; valorCompromiso?: number }, actor: Actor): Promise<GestionCobranza> {
    return this.auditado(actor, "UC-011 RegistrarGestionCobranza", "Credito", async () => {
      const credito = await this.d.core.obtenerCredito(e.creditoId);
      if (!credito) throw new ErrorAplicacion(`Crédito ${e.creditoId} no existe`, "NO_ENCONTRADO");
      if (credito.estado !== "DESEMBOLSADO") throw new ErrorDominio("Solo se gestionan créditos vigentes", "ESTADO_INVALIDO");
      const cliente = (await this.d.core.obtenerCliente(credito.clienteId))!;
      const hoy = this.ahora();
      const g = GestionCobranza.registrar({ ...e, clienteId: cliente.id, fecha: hoy, usuario: actor.usuario, diasMora: credito.diasMora(hoy) });
      await this.d.core.guardarGestionCobranza(g);
      await this.publicar("cobranza.gestionada", cliente, actor, { creditoId: credito.id, tipo: e.tipo, resultado: e.resultado, diasMora: g.diasMora, valorCompromiso: e.valorCompromiso ?? null });
      return { resultado: g, entidadId: credito.id, detalle: `${e.tipo} → ${e.resultado} (mora ${g.diasMora} días)` };
    }, e.creditoId);
  }
}

export interface ResultadoProvision { requerida: number; constituida: number; ajuste: number; asientoId: string | null }

/** UC-011/UC-012: ajusta la provisión contable al valor requerido por la calificación de la cartera. */
export class ConstituirProvisiones extends CasoDeUsoBase {
  constructor(d: ConstructorParameters<typeof CasoDeUsoBase>[0], private readonly cartera: ConsultarCartera) {
    super(d);
  }

  async ejecutar(actor: Actor): Promise<ResultadoProvision> {
    return this.auditado<ResultadoProvision>(actor, "UC-011 ConstituirProvisiones", "Provision", async () => {
      const r = await this.cartera.ejecutar();
      const ajuste = r.provisionRequerida - r.provisionConstituida;
      if (Math.abs(ajuste) < 1) {
        return { resultado: { requerida: r.provisionRequerida, constituida: r.provisionConstituida, ajuste: 0, asientoId: null }, entidadId: "-", detalle: "La provisión ya está ajustada" };
      }
      const fecha = this.ahora();
      const valor = Math.abs(ajuste);
      const asiento = Asiento.crear({
        fecha, descripcion: ajuste > 0 ? "Constitución de provisión de cartera" : "Recuperación de provisión de cartera", referencia: `PROV-${fecha.toISOString().slice(0, 10)}`,
        lineas: ajuste > 0
          ? [Asiento.debe(PUC.GASTO_PROVISIONES, valor), Asiento.haber(PUC.PROVISION_CARTERA, valor)]
          : [Asiento.debe(PUC.PROVISION_CARTERA, valor), Asiento.haber(PUC.GASTO_PROVISIONES, valor)],
      });
      await this.publicar("provision.constituida", BANCO, actor, { requerida: r.provisionRequerida, constituida: r.provisionConstituida, ajuste }, asiento);
      return {
        resultado: { requerida: r.provisionRequerida, constituida: r.provisionRequerida, ajuste, asientoId: asiento.id },
        entidadId: asiento.id,
        detalle: `Requerida ${r.provisionRequerida.toLocaleString("es-CO")}; ajuste ${ajuste.toLocaleString("es-CO")} COP`,
      };
    });
  }
}

/** Historial de gestiones de cobranza de un crédito. */
export class ConsultarGestionesCobranza extends CasoDeUsoBase {
  async gestionesCobranza(creditoId: string): Promise<GestionCobranza[]> {
    return [...(await this.d.core.listarGestionesCobranza(creditoId))].sort((a, b) => b.fecha.getTime() - a.fecha.getTime());
  }
}
