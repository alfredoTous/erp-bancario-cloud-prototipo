import type { PosicionCliente } from "@/application/casos-de-uso/ConsultarSaldosYMovimientos";
import { CDT } from "@/domain/CDT";
import { Cliente } from "@/domain/Cliente";
import { Cuenta } from "@/domain/Cuenta";
import { Transaccion } from "@/domain/Transaccion";
import { CreditoPresenter } from "./CreditoPresenter";
import { etiqueta, formatoCOP, formatoFecha, formatoFechaHora, formatoPorcentaje } from "./formato";

export const ClientePresenter = {
  cliente(c: Cliente) {
    return {
      id: c.id, tipo: c.tipo, tipoTexto: etiqueta(c.tipo), documento: c.documento, nombre: c.nombre, ciudad: c.ciudad,
      email: c.email, telefono: c.telefono, ingresos: c.ingresosMensuales, ingresosTexto: formatoCOP(c.ingresosMensuales),
      kycEstado: c.kyc.estado, kycRiesgo: c.kyc.nivelRiesgo, esPEP: c.kyc.esPEP, actividad: c.kyc.actividadEconomica, fechaRegistro: formatoFecha(c.fechaRegistro),
    };
  },
  cuenta(c: Cuenta) {
    return {
      id: c.id, numero: c.numero, tipo: c.tipo, tipoTexto: etiqueta(c.tipo), saldo: c.saldo, saldoTexto: formatoCOP(c.saldo),
      disponibleTexto: formatoCOP(c.disponible), cupoSobregiroTexto: formatoCOP(c.cupoSobregiro), estado: c.estado, fechaApertura: formatoFecha(c.fechaApertura),
    };
  },
  cdt(c: CDT) {
    return {
      id: c.id, numero: c.numero, monto: c.monto, montoTexto: formatoCOP(c.monto), plazoDias: c.plazoDias, tasaTexto: formatoPorcentaje(c.tasaEA) + " EA",
      interesTexto: formatoCOP(c.interesAlVencimiento), valorVencimientoTexto: formatoCOP(c.valorAlVencimiento),
      fechaApertura: formatoFecha(c.fechaApertura), fechaVencimiento: formatoFecha(c.fechaVencimiento), estado: c.estado,
    };
  },
  movimiento(t: Transaccion) {
    return {
      id: t.id, fecha: formatoFechaHora(t.fecha), fechaISO: t.fecha.toISOString(), tipo: t.tipo, tipoTexto: etiqueta(t.tipo), naturaleza: t.naturaleza,
      monto: t.monto, montoTexto: (t.naturaleza === "DEBITO" ? "-" : "+") + formatoCOP(t.monto), descripcion: t.descripcion, canal: t.canal, ciudad: t.ciudad,
      saldoTexto: t.saldoResultante !== undefined ? formatoCOP(t.saldoResultante) : "—",
      saldo: t.saldoResultante ?? null,
      cuentaId: t.cuentaId ?? null,
    };
  },
  posicion(p: PosicionCliente) {
    return {
      cliente: ClientePresenter.cliente(p.cliente),
      cuentas: p.cuentas.map(ClientePresenter.cuenta),
      cdts: p.cdts.map(ClientePresenter.cdt),
      creditos: p.creditos.map(CreditoPresenter.credito),
      movimientos: p.movimientos.map(ClientePresenter.movimiento),
      totalCaptacionTexto: formatoCOP(p.totalCaptacion),
      totalDeudaTexto: formatoCOP(p.totalDeuda),
      totalCaptacion: p.totalCaptacion,
      totalDeuda: p.totalDeuda,
    };
  },
};

export type PosicionVM = ReturnType<typeof ClientePresenter.posicion>;
export type ClienteVM = ReturnType<typeof ClientePresenter.cliente>;
export type CuentaVM = ReturnType<typeof ClientePresenter.cuenta>;
