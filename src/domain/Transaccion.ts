import { Ciudad, generarId, validarMontoPositivo } from "./comunes";

export type TipoTransaccion =
  | "APERTURA"
  | "DEPOSITO"
  | "RETIRO"
  | "CONSTITUCION_CDT"
  | "DESEMBOLSO"
  | "PAGO_CUOTA"
  | "RECAUDO"
  | "TRANSFERENCIA"
  | "INTERES_AHORRO"
  | "REDENCION_CDT"
  | "GMF";

export type Canal = "OFICINA" | "WEB" | "MOVIL" | "CAJA" | "SISTEMA";

/** Naturaleza respecto a la cuenta del cliente: CREDITO suma al saldo, DEBITO resta. */
export type Naturaleza = "DEBITO" | "CREDITO";

export class Transaccion {
  private constructor(
    public readonly id: string,
    public readonly tipo: TipoTransaccion,
    public readonly naturaleza: Naturaleza,
    public readonly monto: number,
    public readonly clienteId: string,
    public readonly ciudad: Ciudad,
    public readonly canal: Canal,
    public readonly descripcion: string,
    public readonly fecha: Date,
    public readonly cuentaId?: string,
    public readonly productoId?: string, // CDT o crédito relacionado
    public readonly saldoResultante?: number,
  ) {}

  static registrar(p: {
    tipo: TipoTransaccion;
    naturaleza: Naturaleza;
    monto: number;
    clienteId: string;
    ciudad: Ciudad;
    canal: Canal;
    descripcion: string;
    fecha: Date;
    cuentaId?: string;
    productoId?: string;
    saldoResultante?: number;
  }): Transaccion {
    validarMontoPositivo(p.monto);
    return new Transaccion(
      generarId("TRX"),
      p.tipo,
      p.naturaleza,
      p.monto,
      p.clienteId,
      p.ciudad,
      p.canal,
      p.descripcion,
      p.fecha,
      p.cuentaId,
      p.productoId,
      p.saldoResultante,
    );
  }
}
