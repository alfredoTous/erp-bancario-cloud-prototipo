import { ErrorDominio, generarId, redondearCOP, sumarMeses, validarMontoPositivo } from "./comunes";
import { Cuota } from "./Cuota";

export type TipoCredito = "HIPOTECARIO" | "VEHICULAR" | "EDUCATIVO" | "LIBRE_INVERSION";
export type EstadoCredito = "SOLICITADO" | "APROBADO" | "RECHAZADO" | "DESEMBOLSADO" | "CANCELADO";

export interface CondicionesProducto {
  tasaEA: number;
  montoMin: number;
  montoMax: number;
  plazoMinMeses: number;
  plazoMaxMeses: number;
}

export const PRODUCTOS_CREDITO: Record<TipoCredito, CondicionesProducto> = {
  HIPOTECARIO: { tasaEA: 0.12, montoMin: 30_000_000, montoMax: 2_000_000_000, plazoMinMeses: 60, plazoMaxMeses: 240 },
  VEHICULAR: { tasaEA: 0.16, montoMin: 5_000_000, montoMax: 300_000_000, plazoMinMeses: 12, plazoMaxMeses: 84 },
  EDUCATIVO: { tasaEA: 0.13, montoMin: 1_000_000, montoMax: 100_000_000, plazoMinMeses: 6, plazoMaxMeses: 60 },
  LIBRE_INVERSION: { tasaEA: 0.22, montoMin: 1_000_000, montoMax: 150_000_000, plazoMinMeses: 6, plazoMaxMeses: 72 },
};

export interface ResultadoPagoCuota {
  cuota: Cuota;
  capital: number;
  interes: number;
}

export class Credito {
  private _cuotas: Cuota[] = [];

  private constructor(
    public readonly id: string,
    public readonly clienteId: string,
    public readonly tipo: TipoCredito,
    public readonly monto: number,
    public readonly plazoMeses: number,
    public readonly tasaEA: number,
    public estado: EstadoCredito,
    public score: number,
    public readonly fechaSolicitud: Date,
    public aprobadoPor?: string,
    public motivoRechazo?: string,
    public fechaDesembolso?: Date,
    public cuentaDesembolsoId?: string,
  ) {}

  static solicitar(params: { clienteId: string; tipo: TipoCredito; monto: number; plazoMeses: number; score: number; fecha: Date }): Credito {
    const producto = PRODUCTOS_CREDITO[params.tipo];
    if (!producto) throw new ErrorDominio("Tipo de crédito no existe", "DATO_INVALIDO");
    validarMontoPositivo(params.monto);
    if (params.monto < producto.montoMin || params.monto > producto.montoMax) {
      throw new ErrorDominio(
        `Monto fuera de rango para ${params.tipo}: entre ${producto.montoMin.toLocaleString("es-CO")} y ${producto.montoMax.toLocaleString("es-CO")} COP`,
        "MONTO_INVALIDO",
      );
    }
    if (!Number.isInteger(params.plazoMeses) || params.plazoMeses < producto.plazoMinMeses || params.plazoMeses > producto.plazoMaxMeses) {
      throw new ErrorDominio(
        `Plazo fuera de rango para ${params.tipo}: entre ${producto.plazoMinMeses} y ${producto.plazoMaxMeses} meses`,
        "PLAZO_INVALIDO",
      );
    }
    return new Credito(generarId("CRE"), params.clienteId, params.tipo, params.monto, params.plazoMeses, producto.tasaEA, "SOLICITADO", params.score, params.fecha);
  }

  /** Tasa mensual equivalente a una efectiva anual. */
  static tasaMensual(tasaEA: number): number {
    return Math.pow(1 + tasaEA, 1 / 12) - 1;
  }

  /** Sistema francés: C = P * i / (1 - (1 + i)^-n). */
  static calcularCuotaFrancesa(monto: number, tasaMensual: number, plazoMeses: number): number {
    if (tasaMensual === 0) return redondearCOP(monto / plazoMeses);
    return redondearCOP((monto * tasaMensual) / (1 - Math.pow(1 + tasaMensual, -plazoMeses)));
  }

  static generarTablaAmortizacion(monto: number, tasaEA: number, plazoMeses: number, fechaInicio: Date): Cuota[] {
    const i = Credito.tasaMensual(tasaEA);
    const valorCuota = Credito.calcularCuotaFrancesa(monto, i, plazoMeses);
    const cuotas: Cuota[] = [];
    let saldo = monto;
    for (let n = 1; n <= plazoMeses; n++) {
      const interes = redondearCOP(saldo * i);
      // La última cuota absorbe el redondeo para dejar el saldo exactamente en cero.
      const capital = n === plazoMeses ? saldo : valorCuota - interes;
      saldo -= capital;
      cuotas.push(new Cuota(n, sumarMeses(fechaInicio, n), capital + interes, capital, interes, saldo));
    }
    return cuotas;
  }

  get cuotas(): readonly Cuota[] {
    return this._cuotas;
  }

  get valorCuota(): number {
    return Credito.calcularCuotaFrancesa(this.monto, Credito.tasaMensual(this.tasaEA), this.plazoMeses);
  }

  get saldoCapital(): number {
    if (this.estado !== "DESEMBOLSADO" && this.estado !== "CANCELADO") return 0;
    return this._cuotas.filter((c) => !c.pagada).reduce((s, c) => s + c.capital, 0);
  }

  get proximaCuota(): Cuota | undefined {
    return this._cuotas.find((c) => !c.pagada);
  }

  aprobar(usuario: string): void {
    if (this.estado !== "SOLICITADO") throw new ErrorDominio(`Solo se aprueban créditos SOLICITADOS (estado actual ${this.estado})`, "ESTADO_INVALIDO");
    this.estado = "APROBADO";
    this.aprobadoPor = usuario;
  }

  rechazar(motivo: string): void {
    if (this.estado !== "SOLICITADO") throw new ErrorDominio(`Solo se rechazan créditos SOLICITADOS (estado actual ${this.estado})`, "ESTADO_INVALIDO");
    if (!motivo?.trim()) throw new ErrorDominio("El rechazo requiere un motivo", "DATO_INVALIDO");
    this.estado = "RECHAZADO";
    this.motivoRechazo = motivo;
  }

  desembolsar(cuentaId: string, fecha: Date): void {
    if (this.estado !== "APROBADO") throw new ErrorDominio(`Solo se desembolsan créditos APROBADOS (estado actual ${this.estado})`, "ESTADO_INVALIDO");
    this.estado = "DESEMBOLSADO";
    this.fechaDesembolso = fecha;
    this.cuentaDesembolsoId = cuentaId;
    this._cuotas = Credito.generarTablaAmortizacion(this.monto, this.tasaEA, this.plazoMeses, fecha);
  }

  /** Paga la siguiente cuota pendiente (o vencida). Si no quedan cuotas, el crédito se cancela. */
  pagarSiguienteCuota(fecha: Date): ResultadoPagoCuota {
    if (this.estado !== "DESEMBOLSADO") throw new ErrorDominio("El crédito no tiene cuotas por pagar", "ESTADO_INVALIDO");
    const cuota = this.proximaCuota;
    if (!cuota) throw new ErrorDominio("El crédito no tiene cuotas pendientes", "ESTADO_INVALIDO");
    cuota.pagar(fecha);
    if (!this.proximaCuota) this.estado = "CANCELADO";
    return { cuota, capital: cuota.capital, interes: cuota.interes };
  }

  actualizarMora(hoy: Date): number {
    return this._cuotas.filter((c) => c.marcarSiVencida(hoy)).length;
  }

  /** Días de mora: desde el vencimiento de la cuota impaga más antigua. */
  diasMora(hoy: Date): number {
    if (this.estado !== "DESEMBOLSADO") return 0;
    const impaga = this._cuotas.find((c) => !c.pagada && c.fechaVencimiento.getTime() < hoy.getTime());
    return impaga ? Math.floor((hoy.getTime() - impaga.fechaVencimiento.getTime()) / 86_400_000) : 0;
  }

  /** Valor vencido (cuotas impagas cuya fecha ya pasó). */
  valorVencido(hoy: Date): number {
    return this._cuotas.filter((c) => !c.pagada && c.fechaVencimiento.getTime() < hoy.getTime()).reduce((s, c) => s + c.valorCuota, 0);
  }

  get cuotasVencidas(): number {
    return this._cuotas.filter((c) => c.estado === "VENCIDA").length;
  }
}
