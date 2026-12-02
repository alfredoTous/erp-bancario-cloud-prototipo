import { AlertaAML } from "./AlertaAML";
import { mismoDia } from "./comunes";
import { Credito } from "./Credito";
import { NivelRiesgoKYC } from "./Cliente";
import { Transaccion } from "./Transaccion";

/** Umbral SARLAFT simplificado del prototipo. */
export const UMBRAL_AML = 10_000_000;
/** Factor sobre el promedio histórico del cliente que se considera monto atípico. */
export const FACTOR_FRAUDE = 5;
export const MIN_HISTORIAL_FRAUDE = 3;

export type Recomendacion = "APROBAR" | "REVISAR" | "RECHAZAR";

export interface EvaluacionCrediticia {
  score: number;
  cuotaEstimada: number;
  relacionCuotaIngreso: number;
  recomendacion: Recomendacion;
  motivo: string;
}

/**
 * Score determinístico 150-950: penaliza la relación cuota/ingreso y el riesgo KYC.
 * >= 650 aprobar, 500-649 revisar, < 500 rechazar.
 */
export function calcularScoreCrediticio(p: {
  ingresosMensuales: number;
  monto: number;
  plazoMeses: number;
  tasaEA: number;
  nivelRiesgoKYC: NivelRiesgoKYC;
}): EvaluacionCrediticia {
  const cuota = Credito.calcularCuotaFrancesa(p.monto, Credito.tasaMensual(p.tasaEA), p.plazoMeses);
  const relacion = p.ingresosMensuales > 0 ? cuota / p.ingresosMensuales : Infinity;
  const penalKYC = p.nivelRiesgoKYC === "ALTO" ? 120 : p.nivelRiesgoKYC === "MEDIO" ? 30 : 0;
  const bruto = Number.isFinite(relacion) ? 950 - relacion * 900 - penalKYC : 150;
  const score = Math.max(150, Math.min(950, Math.round(bruto)));
  const recomendacion: Recomendacion = score >= 650 ? "APROBAR" : score >= 500 ? "REVISAR" : "RECHAZAR";
  const pct = Number.isFinite(relacion) ? `${(relacion * 100).toFixed(1)}%` : "sin ingresos";
  return {
    score,
    cuotaEstimada: cuota,
    relacionCuotaIngreso: relacion,
    recomendacion,
    motivo: `Cuota estimada ${cuota.toLocaleString("es-CO")} COP; relación cuota/ingreso ${pct}; riesgo KYC ${p.nivelRiesgoKYC}`,
  };
}

/**
 * Reglas AML y fraude sobre una transacción nueva y el historial del cliente (sin incluirla).
 * - AML_UMBRAL: monto individual > 10.000.000 COP.
 * - AML_ACUMULADO_DIA: varias transacciones del mismo día suman > 10.000.000 COP.
 * - FRAUDE_MONTO_ATIPICO: monto > 5x el promedio histórico del cliente.
 */
export function evaluarTransaccionAML(tx: Transaccion, historial: readonly Transaccion[]): AlertaAML[] {
  const alertas: AlertaAML[] = [];
  const base = { clienteId: tx.clienteId, transaccionId: tx.id, monto: tx.monto, fecha: tx.fecha };
  const previas = historial.filter((h) => h.id !== tx.id && h.clienteId === tx.clienteId);

  if (tx.monto > UMBRAL_AML) {
    alertas.push(AlertaAML.generar({ ...base, tipo: "AML_UMBRAL", nivel: "ALTO", descripcion: `Transacción ${tx.tipo} de ${tx.monto.toLocaleString("es-CO")} COP supera el umbral de ${UMBRAL_AML.toLocaleString("es-CO")} COP` }));
  } else {
    const delDia = previas.filter((h) => mismoDia(h.fecha, tx.fecha));
    const acumulado = delDia.reduce((s, h) => s + h.monto, 0) + tx.monto;
    if (delDia.length > 0 && acumulado > UMBRAL_AML) {
      alertas.push(AlertaAML.generar({ ...base, tipo: "AML_ACUMULADO_DIA", nivel: "MEDIO", descripcion: `${delDia.length + 1} transacciones en el día suman ${acumulado.toLocaleString("es-CO")} COP (> ${UMBRAL_AML.toLocaleString("es-CO")})` }));
    }
  }

  if (previas.length >= MIN_HISTORIAL_FRAUDE) {
    const promedio = previas.reduce((s, h) => s + h.monto, 0) / previas.length;
    if (tx.monto > promedio * FACTOR_FRAUDE) {
      alertas.push(AlertaAML.generar({ ...base, tipo: "FRAUDE_MONTO_ATIPICO", nivel: "MEDIO", descripcion: `Monto ${(tx.monto / promedio).toFixed(1)}x el promedio del cliente (${Math.round(promedio).toLocaleString("es-CO")} COP)` }));
    }
  }
  return alertas;
}
