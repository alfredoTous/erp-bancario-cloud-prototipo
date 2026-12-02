// CAPA 1 - Entidades. TypeScript puro: no importa frameworks ni capas externas.

export const CIUDADES = ["Bogotá", "Medellín", "Cali", "Barranquilla", "Cartagena"] as const;
export type Ciudad = (typeof CIUDADES)[number];

export class ErrorDominio extends Error {
  constructor(
    message: string,
    public readonly codigo: string = "REGLA_NEGOCIO",
  ) {
    super(message);
    this.name = "ErrorDominio";
  }
}

let secuencia = 0;
/** Genera identificadores legibles (CLI-0001, CTA-0002...). */
export function generarId(prefijo: string): string {
  secuencia += 1;
  return `${prefijo}-${String(secuencia).padStart(5, "0")}`;
}

/** Redondea a pesos enteros (COP no maneja centavos en la operación diaria). */
export function redondearCOP(valor: number): number {
  return Math.round(valor);
}

export function validarMontoPositivo(monto: number, campo = "monto"): void {
  if (!Number.isFinite(monto) || monto <= 0) {
    throw new ErrorDominio(`El ${campo} debe ser un número mayor que cero`, "MONTO_INVALIDO");
  }
}

export function sumarDias(fecha: Date, dias: number): Date {
  const f = new Date(fecha.getTime());
  f.setDate(f.getDate() + dias);
  return f;
}

export function sumarMeses(fecha: Date, meses: number): Date {
  const f = new Date(fecha.getTime());
  f.setMonth(f.getMonth() + meses);
  return f;
}

export function mismoDia(a: Date, b: Date): boolean {
  return (
    a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate()
  );
}
