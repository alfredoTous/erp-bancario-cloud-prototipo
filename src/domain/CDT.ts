import { ErrorDominio, generarId, redondearCOP, sumarDias, validarMontoPositivo } from "./comunes";

export type EstadoCDT = "VIGENTE" | "VENCIDO" | "REDIMIDO";

export const MONTO_MINIMO_CDT = 1_000_000;
export const PENALIDAD_REDENCION_ANTICIPADA = 0.5;

/** Tasas efectivas anuales por plazo (en días). */
export const TASAS_CDT: { plazoDias: number; tasaEA: number }[] = [
  { plazoDias: 90, tasaEA: 0.095 },
  { plazoDias: 180, tasaEA: 0.1 },
  { plazoDias: 360, tasaEA: 0.105 },
  { plazoDias: 540, tasaEA: 0.11 },
];

export class CDT {
  private constructor(
    public readonly id: string,
    public readonly numero: string,
    public readonly clienteId: string,
    public readonly monto: number,
    public readonly plazoDias: number,
    public readonly tasaEA: number,
    public readonly fechaApertura: Date,
    public estado: EstadoCDT,
    public fechaRedencion?: Date,
  ) {}

  static tasaParaPlazo(plazoDias: number): number {
    const tasa = TASAS_CDT.find((t) => t.plazoDias === plazoDias);
    if (!tasa) {
      throw new ErrorDominio(`Plazo no permitido. Plazos: ${TASAS_CDT.map((t) => t.plazoDias).join(", ")} días`, "PLAZO_INVALIDO");
    }
    return tasa.tasaEA;
  }

  static constituir(params: { clienteId: string; monto: number; plazoDias: number; fecha: Date }): CDT {
    validarMontoPositivo(params.monto);
    if (params.monto < MONTO_MINIMO_CDT) {
      throw new ErrorDominio("El monto mínimo para un CDT es $1.000.000", "MONTO_INVALIDO");
    }
    const tasa = CDT.tasaParaPlazo(params.plazoDias);
    const id = generarId("CDT");
    return new CDT(id, `CDT${id.replace(/\D/g, "")}`, params.clienteId, params.monto, params.plazoDias, tasa, params.fecha, "VIGENTE");
  }

  /** Interés a plazo con tasa efectiva anual: monto * ((1 + EA)^(dias/365) - 1). */
  static calcularInteres(monto: number, tasaEA: number, plazoDias: number): number {
    return redondearCOP(monto * (Math.pow(1 + tasaEA, plazoDias / 365) - 1));
  }

  get interesAlVencimiento(): number {
    return CDT.calcularInteres(this.monto, this.tasaEA, this.plazoDias);
  }

  get valorAlVencimiento(): number {
    return this.monto + this.interesAlVencimiento;
  }

  get fechaVencimiento(): Date {
    return sumarDias(this.fechaApertura, this.plazoDias);
  }

  diasTranscurridos(fecha: Date): number {
    return Math.max(0, Math.floor((fecha.getTime() - this.fechaApertura.getTime()) / 86_400_000));
  }

  /** Interés causado a la fecha (sin superar el plazo pactado). */
  interesCausado(fecha: Date): number {
    return CDT.calcularInteres(this.monto, this.tasaEA, Math.min(this.diasTranscurridos(fecha), this.plazoDias));
  }

  estaVencido(fecha: Date): boolean {
    return fecha.getTime() >= this.fechaVencimiento.getTime();
  }

  marcarSiVencido(fecha: Date): boolean {
    if (this.estado === "VIGENTE" && this.estaVencido(fecha)) {
      this.estado = "VENCIDO";
      return true;
    }
    return false;
  }

  /**
   * Redención: al vencimiento paga capital + interés pactado; antes del vencimiento
   * (cancelación anticipada) se penaliza con el 50 % del interés causado.
   */
  redimir(fecha: Date): { capital: number; interes: number; penalidad: number; anticipada: boolean } {
    if (this.estado === "REDIMIDO") throw new ErrorDominio(`El CDT ${this.numero} ya fue redimido`, "ESTADO_INVALIDO");
    const anticipada = !this.estaVencido(fecha);
    const causado = this.interesCausado(fecha);
    const interes = anticipada ? Math.round(causado * (1 - PENALIDAD_REDENCION_ANTICIPADA)) : this.interesAlVencimiento;
    this.estado = "REDIMIDO";
    this.fechaRedencion = fecha;
    return { capital: this.monto, interes, penalidad: anticipada ? causado - interes : 0, anticipada };
  }
}
