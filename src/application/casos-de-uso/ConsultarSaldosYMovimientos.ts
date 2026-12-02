import { CDT } from "@/domain/CDT";
import { Cliente } from "@/domain/Cliente";
import { Credito } from "@/domain/Credito";
import { Cuenta } from "@/domain/Cuenta";
import { Transaccion } from "@/domain/Transaccion";
import { Actor } from "@/domain/Usuario";
import { CasoDeUsoBase } from "../comunes/CasoDeUsoBase";

export interface PosicionCliente {
  cliente: Cliente;
  cuentas: Cuenta[];
  cdts: CDT[];
  creditos: Credito[];
  movimientos: Transaccion[];
  totalCaptacion: number;
  totalDeuda: number;
}

/** UC-005 Consultar saldos y movimientos (posición consolidada del cliente). */
export class ConsultarSaldosYMovimientos extends CasoDeUsoBase {
  async ejecutar(clienteId: string, actor: Actor, limiteMovimientos = 50): Promise<PosicionCliente> {
    return this.auditado(actor, "UC-005 ConsultarSaldosYMovimientos", "Cliente", async () => {
      const cliente = await this.obtenerClienteValido(clienteId, actor, false);
      const [cuentas, cdts, creditos, txs] = await Promise.all([
        this.d.core.cuentasDeCliente(clienteId),
        this.d.core.cdtsDeCliente(clienteId),
        this.d.core.creditosDeCliente(clienteId),
        this.d.core.transaccionesDeCliente(clienteId),
      ]);
      const movimientos = [...txs].sort((a, b) => b.fecha.getTime() - a.fecha.getTime()).slice(0, limiteMovimientos);
      const totalCaptacion = cuentas.reduce((s, c) => s + c.saldo, 0) + cdts.filter((c) => c.estado === "VIGENTE").reduce((s, c) => s + c.monto, 0);
      const totalDeuda = creditos.reduce((s, c) => s + c.saldoCapital, 0);
      return {
        resultado: { cliente, cuentas, cdts, creditos, movimientos, totalCaptacion, totalDeuda },
        entidadId: clienteId,
        detalle: `Consulta de posición: ${cuentas.length} cuentas, ${cdts.length} CDT, ${creditos.length} créditos`,
      };
    }, clienteId);
  }
}
