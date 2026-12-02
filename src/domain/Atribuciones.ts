import { ErrorDominio } from "./comunes";
import { Rol } from "./Usuario";

/**
 * Atribuciones de aprobación de crédito (montos máximos que cada rol puede aprobar).
 * Analista: hasta 100 millones. Sobre ese monto: gerente de oficina (hasta 500 millones)
 * y, por encima, el comité de crédito representado por el director financiero.
 */
export const ATRIBUCIONES: Partial<Record<Rol, number>> = {
  ANALISTA_CREDITO: 100_000_000,
  GERENTE_OFICINA: 500_000_000,
  DIRECTOR_FINANCIERO: Number.POSITIVE_INFINITY,
};

export function topeAtribucion(rol: Rol): number {
  return ATRIBUCIONES[rol] ?? 0;
}

export function instanciaRequerida(monto: number): string {
  if (monto <= ATRIBUCIONES.ANALISTA_CREDITO!) return "Analista de crédito";
  if (monto <= ATRIBUCIONES.GERENTE_OFICINA!) return "Gerente de oficina";
  return "Comité de crédito (Director financiero)";
}

export function verificarAtribucion(rol: Rol, monto: number): void {
  const tope = topeAtribucion(rol);
  if (tope === 0) throw new ErrorDominio("Su rol no tiene atribuciones de aprobación de crédito", "SIN_ATRIBUCION");
  if (monto > tope) {
    throw new ErrorDominio(
      `Monto ${monto.toLocaleString("es-CO")} COP excede su atribución (${tope.toLocaleString("es-CO")} COP). Requiere: ${instanciaRequerida(monto)}`,
      "SIN_ATRIBUCION",
    );
  }
}
