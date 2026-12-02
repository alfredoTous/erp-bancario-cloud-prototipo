import type { ResultadoPago } from "@/application/casos-de-uso/GestionarPago";
import { etiqueta, formatoCOP, formatoFechaHora } from "./formato";

export const PagoPresenter = {
  resultado(r: ResultadoPago) {
    return {
      transaccionId: r.transaccion.id, tipo: etiqueta(r.transaccion.tipo), montoTexto: formatoCOP(r.transaccion.monto), descripcion: r.transaccion.descripcion,
      fecha: formatoFechaHora(r.transaccion.fecha), asientoId: r.asiento.id, alertas: r.alertas, creditoCancelado: !!r.creditoCancelado,
      saldoTexto: r.transaccion.saldoResultante !== undefined ? formatoCOP(r.transaccion.saldoResultante) : null,
    };
  },
};

export type ResultadoPagoVM = ReturnType<typeof PagoPresenter.resultado>;
