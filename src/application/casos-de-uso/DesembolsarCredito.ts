import { Asiento } from "@/domain/Asiento";
import { Credito } from "@/domain/Credito";
import { cuentaContableDeposito, PUC } from "@/domain/PlanDeCuentas";
import { Transaccion } from "@/domain/Transaccion";
import { Actor } from "@/domain/Usuario";
import { CasoDeUsoBase, ErrorAplicacion } from "../comunes/CasoDeUsoBase";

export interface DesembolsarCreditoEntrada {
  creditoId: string;
  cuentaDestinoId: string;
}

/** UC-008 Desembolsar crédito: abona en la cuenta del cliente y genera la tabla de amortización. */
export class DesembolsarCredito extends CasoDeUsoBase {
  async ejecutar(e: DesembolsarCreditoEntrada, actor: Actor): Promise<Credito> {
    return this.auditado(actor, "UC-008 DesembolsarCredito", "Credito", async () => {
      const credito = await this.d.core.obtenerCredito(e.creditoId);
      if (!credito) throw new ErrorAplicacion(`Crédito ${e.creditoId} no existe`, "NO_ENCONTRADO");
      const cliente = await this.obtenerClienteValido(credito.clienteId, actor);
      const cuenta = await this.d.core.obtenerCuenta(e.cuentaDestinoId);
      if (!cuenta || cuenta.clienteId !== cliente.id) throw new ErrorAplicacion("La cuenta destino no pertenece al titular del crédito", "DATO_INVALIDO");
      const fecha = this.ahora();

      credito.desembolsar(cuenta.id, fecha);
      cuenta.depositar(credito.monto);
      await this.d.core.guardarCredito(credito);
      await this.d.core.guardarCuenta(cuenta);
      const tx = Transaccion.registrar({
        tipo: "DESEMBOLSO", naturaleza: "CREDITO", monto: credito.monto, clienteId: cliente.id, ciudad: cliente.ciudad, canal: "SISTEMA",
        descripcion: `Desembolso crédito ${credito.tipo.toLowerCase()} ${credito.id}`, fecha, cuentaId: cuenta.id, productoId: credito.id, saldoResultante: cuenta.saldo,
      });
      const alertas = await this.registrarYEvaluar(tx, cliente, actor);
      const asiento = Asiento.crear({
        fecha, descripcion: `Desembolso ${credito.id} a cuenta ${cuenta.numero}`, referencia: tx.id,
        lineas: [
          Asiento.debe(PUC.CARTERA_CREDITOS, credito.monto),
          Asiento.haber(cuentaContableDeposito(cuenta.tipo), credito.monto),
          // Reversión de la contingencia registrada en la aprobación
          Asiento.debe(PUC.CONTINGENTE_ACREEDORA, credito.monto),
          Asiento.haber(PUC.CONTINGENTE_DEUDORA, credito.monto),
        ],
      });
      await this.registrarEnErp("DESEMBOLSO_CREDITO", credito.id, cliente, credito.monto, actor);
      await this.d.cloud.guardarDocumento(cliente.id, `pagare-${credito.id}.pdf`, "PAGARE", `Pagaré ${credito.id} por ${credito.monto}`);
      await this.publicar("credito.desembolsado", cliente, actor, {
        creditoId: credito.id, tipo: credito.tipo, monto: credito.monto, cuentaId: cuenta.id, valorCuota: credito.valorCuota, deltaCartera: credito.monto, deltaCaptacion: credito.monto,
      }, asiento);
      return { resultado: credito, entidadId: credito.id, detalle: `Desembolsado ${credito.monto.toLocaleString("es-CO")} COP en ${cuenta.numero}; ${credito.plazoMeses} cuotas de ${credito.valorCuota.toLocaleString("es-CO")}; alertas: ${alertas.length}` };
    }, e.creditoId);
  }
}
