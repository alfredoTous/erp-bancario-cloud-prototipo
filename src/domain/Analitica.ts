import { NivelRiesgoKYC } from "./Cliente";

/**
 * Modelos predictivos simples y explicables (BI y analítica):
 * - Probabilidad de incumplimiento (PD) con una regresión logística de coeficientes fijos.
 * - Pronóstico por regresión lineal de mínimos cuadrados.
 */
export interface VariablesPD {
  relacionCuotaIngreso: number;
  diasMora: number;
  cuotasPagadas: number;
  nivelRiesgoKYC: NivelRiesgoKYC;
  esPersonaJuridica: boolean;
}

export const COEFICIENTES_PD = { intercepto: -3.2, cuotaIngreso: 5.5, diasMora: 0.035, cuotasPagadas: -0.12, kycAlto: 0.9, kycMedio: 0.3, juridica: -0.4 };

export function probabilidadIncumplimiento(v: VariablesPD): { pd: number; segmento: "BAJO" | "MEDIO" | "ALTO"; contribuciones: Record<string, number> } {
  const k = COEFICIENTES_PD;
  const contribuciones = {
    "Relación cuota/ingreso": k.cuotaIngreso * Math.min(v.relacionCuotaIngreso, 2),
    "Días de mora": k.diasMora * Math.min(v.diasMora, 360),
    "Cuotas pagadas (hábito de pago)": k.cuotasPagadas * Math.min(v.cuotasPagadas, 24),
    "Riesgo KYC": v.nivelRiesgoKYC === "ALTO" ? k.kycAlto : v.nivelRiesgoKYC === "MEDIO" ? k.kycMedio : 0,
    "Persona jurídica": v.esPersonaJuridica ? k.juridica : 0,
  };
  const z = k.intercepto + Object.values(contribuciones).reduce((s, x) => s + x, 0);
  const pd = 1 / (1 + Math.exp(-z));
  return { pd, segmento: pd < 0.1 ? "BAJO" : pd < 0.3 ? "MEDIO" : "ALTO", contribuciones };
}

/** Regresión lineal y = a + b·x sobre la serie; devuelve tendencia y pronóstico de N periodos. */
export function pronosticoLineal(serie: readonly number[], periodos: number): { pendiente: number; intercepto: number; pronostico: number[]; r2: number } {
  const n = serie.length;
  if (n < 2) return { pendiente: 0, intercepto: serie[0] ?? 0, pronostico: Array(periodos).fill(serie[0] ?? 0), r2: 0 };
  const xs = serie.map((_, i) => i);
  const mx = xs.reduce((s, x) => s + x, 0) / n;
  const my = serie.reduce((s, y) => s + y, 0) / n;
  const sxy = xs.reduce((s, x, i) => s + (x - mx) * (serie[i] - my), 0);
  const sxx = xs.reduce((s, x) => s + (x - mx) ** 2, 0);
  const pendiente = sxx === 0 ? 0 : sxy / sxx;
  const intercepto = my - pendiente * mx;
  const sst = serie.reduce((s, y) => s + (y - my) ** 2, 0);
  const sse = serie.reduce((s, y, i) => s + (y - (intercepto + pendiente * i)) ** 2, 0);
  return {
    pendiente, intercepto, r2: sst === 0 ? 1 : 1 - sse / sst,
    pronostico: Array.from({ length: periodos }, (_, k) => Math.max(0, intercepto + pendiente * (n + k))),
  };
}
