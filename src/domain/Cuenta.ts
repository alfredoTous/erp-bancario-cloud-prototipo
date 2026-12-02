import { ErrorDominio, generarId, validarMontoPositivo } from "./comunes";

export type TipoCuenta = "AHORRO" | "CORRIENTE";
export type EstadoCuenta = "ACTIVA" | "BLOQUEADA" | "CANCELADA";

export const MONTO_MINIMO_APERTURA = 10_000;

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

  private asegurarActiva(): void {
    if (this.estado !== "ACTIVA") throw new ErrorDominio(`La cuenta ${this.numero} no está activa`, "CUENTA_INACTIVA");
  }
}
