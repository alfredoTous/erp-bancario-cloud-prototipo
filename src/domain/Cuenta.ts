import { ErrorDominio, generarId, validarMontoPositivo } from "./comunes";

export type TipoCuenta = "AHORRO" | "CORRIENTE";
export type EstadoCuenta = "ACTIVA" | "BLOQUEADA" | "CANCELADA";

export const MONTO_MINIMO_APERTURA = 10_000;
/** Tasa efectiva anual que reconoce cada tipo de cuenta sobre saldos positivos. */
export const TASA_REMUNERACION: Record<TipoCuenta, number> = { AHORRO: 0.03, CORRIENTE: 0 };
/** Gravamen a los movimientos financieros (4x1000), aplicado en el prototipo a débitos de cuenta corriente. */
export const TASA_GMF = 0.004;

export class Cuenta {
  private constructor(
    public readonly id: string,
    public readonly numero: string,
    public readonly tipo: TipoCuenta,
    public readonly clienteId: string,
    private _saldo: number,
    public readonly cupoSobregiro: number,
    public estado: EstadoCuenta,
    public readonly fechaApertura: Date,
  ) {}

  static abrir(params: { tipo: TipoCuenta; clienteId: string; cupoSobregiro?: number; fecha: Date }): Cuenta {
    const sobregiro = params.tipo === "CORRIENTE" ? Math.max(0, params.cupoSobregiro ?? 0) : 0;
    const id = generarId("CTA");
    const prefijo = params.tipo === "AHORRO" ? "24" : "16";
    const numero = `${prefijo}${id.replace(/\D/g, "").padStart(8, "0")}`;
    return new Cuenta(id, numero, params.tipo, params.clienteId, 0, sobregiro, "ACTIVA", params.fecha);
  }

  get saldo(): number {
    return this._saldo;
  }

  get disponible(): number {
    return this._saldo + this.cupoSobregiro;
  }

  depositar(monto: number): void {
    validarMontoPositivo(monto);
    this.asegurarActiva();
    this._saldo += monto;
  }

  /** Regla: una cuenta de ahorro nunca queda con saldo negativo; la corriente solo hasta su cupo de sobregiro. */
  retirar(monto: number): void {
    validarMontoPositivo(monto);
    this.asegurarActiva();
    if (this._saldo - monto < -this.cupoSobregiro) {
      throw new ErrorDominio(
        this.tipo === "AHORRO"
          ? "Fondos insuficientes: una cuenta de ahorro no puede quedar con saldo negativo"
          : "Fondos insuficientes: se supera el cupo de sobregiro de la cuenta corriente",
        "FONDOS_INSUFICIENTES",
      );
    }
    this._saldo -= monto;
  }

  /** Interés generado por el saldo en un periodo de N días (capitalización con tasa EA). */
  interesPorDias(dias: number): number {
    const tasa = TASA_REMUNERACION[this.tipo];
    if (this._saldo <= 0 || tasa === 0 || dias <= 0) return 0;
    return Math.round(this._saldo * (Math.pow(1 + tasa, dias / 365) - 1));
  }

  /** GMF que causa un débito en esta cuenta (solo corriente en el prototipo). */
  gmfPara(monto: number): number {
    return this.tipo === "CORRIENTE" ? Math.round(monto * TASA_GMF) : 0;
  }

  bloquear(): void {
    this.estado = "BLOQUEADA";
  }

  activar(): void {
    if (this.estado === "CANCELADA") throw new ErrorDominio("Una cuenta cancelada no se puede reactivar", "CUENTA_INACTIVA");
    this.estado = "ACTIVA";
  }

  private asegurarActiva(): void {
    if (this.estado !== "ACTIVA") throw new ErrorDominio(`La cuenta ${this.numero} no está activa`, "CUENTA_INACTIVA");
  }
}
