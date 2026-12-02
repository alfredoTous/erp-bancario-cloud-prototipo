import { ErrorDominio } from "./comunes";

export type EstadoCuota = "PENDIENTE" | "PAGADA" | "VENCIDA";

/** Cuota de la tabla de amortización (sistema francés: valor de cuota fijo). */
export class Cuota {
  constructor(
    public readonly numero: number,
    public readonly fechaVencimiento: Date,
    public readonly valorCuota: number,
    public readonly capital: number,
    public readonly interes: number,
    public readonly saldoDespues: number,
    public estado: EstadoCuota = "PENDIENTE",
    public fechaPago?: Date,
  ) {}

  get pagada(): boolean {
    return this.estado === "PAGADA";
  }

  pagar(fecha: Date): void {
    if (this.pagada) throw new ErrorDominio(`La cuota ${this.numero} ya está pagada`, "CUOTA_PAGADA");
    this.estado = "PAGADA";
    this.fechaPago = fecha;
  }

  marcarSiVencida(hoy: Date): boolean {
    if (this.estado === "PENDIENTE" && this.fechaVencimiento.getTime() < hoy.getTime()) {
      this.estado = "VENCIDA";
      return true;
    }
    return false;
  }
}
