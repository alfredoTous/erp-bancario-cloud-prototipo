import type { ResumenCuotas } from "@/application/casos-de-uso/AdministrarCuotas";
import type { ItemBandeja } from "@/application/casos-de-uso/consultas/ConsultasBackoffice";
import { Credito } from "@/domain/Credito";
import { Cuota } from "@/domain/Cuota";
import { EvaluacionCrediticia } from "@/domain/ReglasRiesgo";
import { etiqueta, formatoCOP, formatoFecha, formatoPorcentaje } from "./formato";

export const CreditoPresenter = {
  credito(c: Credito) {
    const proxima = c.proximaCuota;
    return {
      id: c.id, clienteId: c.clienteId, tipo: c.tipo, tipoTexto: etiqueta(c.tipo), monto: c.monto, montoTexto: formatoCOP(c.monto),
      plazoMeses: c.plazoMeses, tasaTexto: formatoPorcentaje(c.tasaEA) + " EA", estado: c.estado, score: c.score,
      valorCuotaTexto: formatoCOP(c.valorCuota), saldoCapitalTexto: formatoCOP(c.saldoCapital),
      fechaSolicitud: formatoFecha(c.fechaSolicitud), fechaDesembolso: c.fechaDesembolso ? formatoFecha(c.fechaDesembolso) : null,
      aprobadoPor: c.aprobadoPor ?? null, motivoRechazo: c.motivoRechazo ?? null,
      proximaCuota: proxima ? { numero: proxima.numero, valorTexto: formatoCOP(proxima.valorCuota), vence: formatoFecha(proxima.fechaVencimiento), estado: proxima.estado } : null,
      cuotasPagadas: c.cuotas.filter((q) => q.pagada).length,
    };
  },
  cuota(q: Cuota) {
    return {
      numero: q.numero, vence: formatoFecha(q.fechaVencimiento), valorTexto: formatoCOP(q.valorCuota), capitalTexto: formatoCOP(q.capital),
      interesTexto: formatoCOP(q.interes), saldoTexto: formatoCOP(q.saldoDespues), estado: q.estado, fechaPago: q.fechaPago ? formatoFecha(q.fechaPago) : null,
    };
  },
  resumenCuotas(r: ResumenCuotas) {
    return {
      credito: CreditoPresenter.credito(r.credito), cuotas: r.credito.cuotas.map(CreditoPresenter.cuota), pagadas: r.pagadas, pendientes: r.pendientes,
      vencidas: r.vencidas, saldoCapitalTexto: formatoCOP(r.saldoCapital), interesesPagadosTexto: formatoCOP(r.interesesPagados),
    };
  },
  evaluacion(e: EvaluacionCrediticia) {
    return { score: e.score, recomendacion: e.recomendacion, motivo: e.motivo, cuotaEstimadaTexto: formatoCOP(e.cuotaEstimada) };
  },
  itemBandeja(i: ItemBandeja) {
    return {
      credito: CreditoPresenter.credito(i.credito), clienteNombre: i.cliente.nombre, clienteCiudad: i.cliente.ciudad, clienteIngresosTexto: formatoCOP(i.cliente.ingresosMensuales),
      instancia: i.instancia, cuentas: i.cuentas.map((c) => ({ id: c.id, numero: c.numero, tipo: etiqueta(c.tipo) })),
    };
  },
};

export type CreditoVM = ReturnType<typeof CreditoPresenter.credito>;
export type ItemBandejaVM = ReturnType<typeof CreditoPresenter.itemBandeja>;
export type ResumenCuotasVM = ReturnType<typeof CreditoPresenter.resumenCuotas>;
