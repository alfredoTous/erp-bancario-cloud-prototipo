import { ErrorDominio } from "@/domain/comunes";

export type Cuerpo = Record<string, unknown>;

/** Conversión defensiva de la entrada HTTP (JSON sin tipar) a tipos del caso de uso. */
export const texto = (b: Cuerpo, campo: string, obligatorio = true): string => {
  const v = b[campo];
  if (v === undefined || v === null || String(v).trim() === "") {
    if (obligatorio) throw new ErrorDominio(`El campo "${campo}" es obligatorio`, "DATO_INVALIDO");
    return "";
  }
  return String(v).trim();
};

export const numero = (b: Cuerpo, campo: string, obligatorio = true): number => {
  const v = b[campo];
  if (v === undefined || v === null || v === "") {
    if (obligatorio) throw new ErrorDominio(`El campo "${campo}" es obligatorio`, "DATO_INVALIDO");
    return 0;
  }
  const n = Number(String(v).replace(/[.\s$]/g, "").replace(",", "."));
  if (!Number.isFinite(n)) throw new ErrorDominio(`El campo "${campo}" debe ser numérico`, "DATO_INVALIDO");
  return n;
};

export function unoDe<T extends string>(b: Cuerpo, campo: string, opciones: readonly T[]): T {
  const v = texto(b, campo) as T;
  if (!opciones.includes(v)) throw new ErrorDominio(`Valor inválido para "${campo}": ${v}`, "DATO_INVALIDO");
  return v;
}
