import type { IndicadoresBI } from "@/application/casos-de-uso/consultas/ConsultarIndicadoresBI";
import type { EstadoServicio, MensajeBus, RegistroErp } from "@/application/puertos";
import { AlertaAML } from "@/domain/AlertaAML";
import { Asiento, FilaBalance } from "@/domain/Asiento";
import { Auditoria } from "@/domain/Auditoria";
import { Cliente } from "@/domain/Cliente";
import { etiqueta, formatoCOP, formatoFechaHora } from "./formato";

export const ReportesPresenter = {
  asiento(a: Asiento) {
    return {
      id: a.id, fecha: formatoFechaHora(a.fecha), descripcion: a.descripcion, referencia: a.referencia, cuadra: a.cuadra,
      totalTexto: formatoCOP(a.totalDebitos),
      lineas: a.lineas.map((l) => ({ cuenta: `${l.codigoCuenta} ${l.nombreCuenta}`, debitoTexto: l.debito ? formatoCOP(l.debito) : "", creditoTexto: l.credito ? formatoCOP(l.credito) : "" })),
    };
  },
  balance(b: { filas: FilaBalance[]; totalDebitos: number; totalCreditos: number; cuadra: boolean }) {
    return {
      cuadra: b.cuadra, totalDebitosTexto: formatoCOP(b.totalDebitos), totalCreditosTexto: formatoCOP(b.totalCreditos),
      filas: b.filas.map((f) => ({
        codigo: f.codigoCuenta, nombre: f.nombreCuenta, debitosTexto: formatoCOP(f.debitos), creditosTexto: formatoCOP(f.creditos),
        saldoDeudorTexto: f.saldoDeudor ? formatoCOP(f.saldoDeudor) : "", saldoAcreedorTexto: f.saldoAcreedor ? formatoCOP(f.saldoAcreedor) : "",
      })),
    };
  },
  alerta(a: AlertaAML, cliente: Cliente | null) {
    return {
      id: a.id, tipo: a.tipo, tipoTexto: etiqueta(a.tipo), nivel: a.nivel, estado: a.estado, montoTexto: formatoCOP(a.monto), descripcion: a.descripcion,
      fecha: formatoFechaHora(a.fecha), transaccionId: a.transaccionId, clienteNombre: cliente?.nombre ?? a.clienteId, clienteCiudad: cliente?.ciudad ?? "",
      gestionadaPor: a.gestionadaPor ?? null,
    };
  },
  auditoria(a: Auditoria) {
    return { id: a.id, fecha: formatoFechaHora(a.fecha), fechaISO: a.fecha.toISOString(), usuario: a.usuario, rol: a.rol, operacion: a.operacion, entidad: a.entidad, entidadId: a.entidadId, resultado: a.resultado, detalle: a.detalle, hash: a.hash, hashAnterior: a.hashAnterior };
  },
  indicadores(i: IndicadoresBI) {
    return {
      ...i,
      carteraTotalTexto: formatoCOP(i.carteraTotal),
      captacionTotalTexto: formatoCOP(i.captacionTotal),
      desembolsosPorTipo: Object.entries(i.desembolsosPorTipo).map(([tipo, monto]) => ({ tipo: etiqueta(tipo), monto, montoTexto: formatoCOP(monto) })),
    };
  },
  plataforma(p: { servicios: EstadoServicio[]; mensajes: MensajeBus[]; suscripciones: { topico: string; suscriptor: string }[]; erp: RegistroErp[]; totales: Record<string, number> }) {
    return {
      servicios: p.servicios,
      suscripciones: p.suscripciones,
      totales: p.totales,
      mensajes: p.mensajes.map((m) => ({ ...m, fecha: formatoFechaHora(m.fecha) })),
      erp: p.erp.map((r) => ({ ...r, fecha: formatoFechaHora(r.fecha), montoTexto: formatoCOP(r.monto) })),
    };
  },
};

export type IndicadoresVM = ReturnType<typeof ReportesPresenter.indicadores>;
export type PlataformaVM = ReturnType<typeof ReportesPresenter.plataforma>;
