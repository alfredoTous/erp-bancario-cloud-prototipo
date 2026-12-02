import { Asiento } from "@/domain/Asiento";
import { ErrorDominio } from "@/domain/comunes";
import { Cuenta } from "@/domain/Cuenta";
import { cuentaContableDeposito, PUC } from "@/domain/PlanDeCuentas";
import { Canal, Transaccion } from "@/domain/Transaccion";
import { Actor } from "@/domain/Usuario";
import { CasoDeUsoBase, ErrorAplicacion } from "../comunes/CasoDeUsoBase";

export type TipoPago = "PAGO_CUOTA" | "RECAUDO" | "RETIRO";

export interface GestionarPagoEntrada {
  tipo: TipoPago;
  /** PAGO_CUOTA */
  creditoId?: string;
  /** PAGO_CUOTA desde cuenta, RECAUDO (cuenta destino) o RETIRO (cuenta origen) */
  cuentaId?: string;
  /** PAGO_CUOTA: CUENTA (débito automático) o EFECTIVO (en caja) */
  origen?: "CUENTA" | "EFECTIVO";
  /** RECAUDO / RETIRO */
  monto?: number;
  canal?: Canal;
}

export interface ResultadoPago {
  transaccion: Transaccion;
  asiento: Asiento;
  alertas: number;
  creditoCancelado?: boolean;
}

/** UC-010 Gestionar pagos y recaudos: pago de cuotas, recaudos (consignaciones) y retiros. */
export class GestionarPago extends CasoDeUsoBase {
  async ejecutar(e: GestionarPagoEntrada, actor: Actor): Promise<ResultadoPago> {
    return this.auditado(actor, `UC-010 GestionarPago/${e.tipo}`, "Transaccion", async () => {
      const r = e.tipo === "PAGO_CUOTA" ? await this.pagarCuota(e, actor) : await this.movimientoCaja(e, actor);
      return { resultado: r, entidadId: r.transaccion.id, detalle: `${r.transaccion.descripcion}: ${r.transaccion.monto.toLocaleString("es-CO")} COP; alertas: ${r.alertas}` };
    });
  }

  private async cuentaDelCliente(cuentaId: string | undefined, clienteId?: string): Promise<Cuenta> {
    if (!cuentaId) throw new ErrorDominio("Debe indicar la cuenta", "DATO_INVALIDO");
    const cuenta = await this.d.core.obtenerCuenta(cuentaId);
    if (!cuenta) throw new ErrorAplicacion(`Cuenta ${cuentaId} no existe`, "NO_ENCONTRADO");
    if (clienteId && cuenta.clienteId !== clienteId) throw new ErrorAplicacion("La cuenta no pertenece al titular", "DATO_INVALIDO");
    return cuenta;
  }

  private async pagarCuota(e: GestionarPagoEntrada, actor: Actor): Promise<ResultadoPago> {
    if (!e.creditoId) throw new ErrorDominio("Debe indicar el crédito", "DATO_INVALIDO");
    const credito = await this.d.core.obtenerCredito(e.creditoId);
    if (!credito) throw new ErrorAplicacion(`Crédito ${e.creditoId} no existe`, "NO_ENCONTRADO");
    const cliente = await this.obtenerClienteValido(credito.clienteId, actor, false);
    const cuota = credito.proximaCuota;
    if (credito.estado !== "DESEMBOLSADO" || !cuota) throw new ErrorDominio("El crédito no tiene cuotas pendientes", "ESTADO_INVALIDO");
    const fecha = this.ahora();
    const origen = e.origen ?? "CUENTA";
    if (origen === "EFECTIVO" && (actor.rol === "CLIENTE_PERSONAL" || actor.rol === "CLIENTE_CORPORATIVO")) {
      throw new ErrorDominio("El pago en efectivo solo se recibe en caja", "DATO_INVALIDO");
    }

    const canal = e.canal ?? (origen === "EFECTIVO" ? "CAJA" : "WEB");
    await this.validarCanal(canal, cuota.valorCuota, cliente.id);

    let cuenta: Cuenta | undefined;
    if (origen === "CUENTA") {
      cuenta = await this.cuentaDelCliente(e.cuentaId, cliente.id);
      cuenta.retirar(cuota.valorCuota); // primero el débito: si no hay fondos no se toca el crédito
      await this.d.core.guardarCuenta(cuenta);
    }
    const pago = credito.pagarSiguienteCuota(fecha);
    await this.d.core.guardarCredito(credito);

    const tx = Transaccion.registrar({
      tipo: "PAGO_CUOTA", naturaleza: "DEBITO", monto: cuota.valorCuota, clienteId: cliente.id, ciudad: cliente.ciudad,
      canal, descripcion: `Pago cuota ${cuota.numero}/${credito.plazoMeses} crédito ${credito.id}`,
      fecha, cuentaId: cuenta?.id, productoId: credito.id, saldoResultante: cuenta?.saldo,
    });
    const alertas = await this.registrarYEvaluar(tx, cliente, actor);
    const asiento = Asiento.crear({
      fecha, descripcion: `Pago cuota ${cuota.numero} ${credito.id}`, referencia: tx.id,
      lineas: [
        Asiento.debe(cuenta ? cuentaContableDeposito(cuenta.tipo) : PUC.CAJA, cuota.valorCuota),
        Asiento.haber(PUC.CARTERA_CREDITOS, pago.capital),
        Asiento.haber(PUC.INGRESOS_INTERESES, pago.interes),
      ],
    });
    const creditoCancelado = credito.proximaCuota === undefined;
    await this.registrarEnErp("PAGO_CUOTA", tx.id, cliente, cuota.valorCuota, actor);
    await this.publicar("pago.registrado", cliente, actor, {
      tipoPago: "PAGO_CUOTA", transaccionId: tx.id, creditoId: credito.id, cuota: cuota.numero, monto: cuota.valorCuota,
      capital: pago.capital, interes: pago.interes, origen, creditoCancelado, deltaCartera: -pago.capital, deltaCaptacion: cuenta ? -cuota.valorCuota : 0,
    }, asiento);
    return { transaccion: tx, asiento, alertas: alertas.length, creditoCancelado };
  }

  private async movimientoCaja(e: GestionarPagoEntrada, actor: Actor): Promise<ResultadoPago> {
    if (e.tipo !== "RECAUDO" && e.tipo !== "RETIRO") throw new ErrorDominio("Tipo de pago inválido", "DATO_INVALIDO");
    if (actor.rol === "CLIENTE_PERSONAL" || actor.rol === "CLIENTE_CORPORATIVO") {
      throw new ErrorAplicacion("Los recaudos y retiros en efectivo solo se realizan en caja", "NO_AUTORIZADO");
    }
    const monto = Number(e.monto);
    const cuenta = await this.cuentaDelCliente(e.cuentaId);
    const cliente = await this.obtenerClienteValido(cuenta.clienteId, actor, false);
    const fecha = this.ahora();
    const esRecaudo = e.tipo === "RECAUDO";
    await this.validarCanal(e.canal ?? "CAJA", monto, cliente.id);
    if (esRecaudo) cuenta.depositar(monto);
    else cuenta.retirar(monto);
    await this.d.core.guardarCuenta(cuenta);

    const tx = Transaccion.registrar({
      tipo: e.tipo, naturaleza: esRecaudo ? "CREDITO" : "DEBITO", monto, clienteId: cliente.id, ciudad: cliente.ciudad, canal: e.canal ?? "CAJA",
      descripcion: esRecaudo ? `Recaudo/consignación en cuenta ${cuenta.numero}` : `Retiro en efectivo cuenta ${cuenta.numero}`,
      fecha, cuentaId: cuenta.id, saldoResultante: cuenta.saldo,
    });
    const alertas = await this.registrarYEvaluar(tx, cliente, actor);
    const deposito = cuentaContableDeposito(cuenta.tipo);
    const asiento = Asiento.crear({
      fecha, descripcion: tx.descripcion, referencia: tx.id,
      lineas: esRecaudo ? [Asiento.debe(PUC.CAJA, monto), Asiento.haber(deposito, monto)] : [Asiento.debe(deposito, monto), Asiento.haber(PUC.CAJA, monto)],
    });
    await this.registrarEnErp(e.tipo, tx.id, cliente, monto, actor);
    await this.publicar("pago.registrado", cliente, actor, {
      tipoPago: e.tipo, transaccionId: tx.id, cuentaId: cuenta.id, monto, deltaCaptacion: esRecaudo ? monto : -monto,
    }, asiento);
    return { transaccion: tx, asiento, alertas: alertas.length };
  }
}
