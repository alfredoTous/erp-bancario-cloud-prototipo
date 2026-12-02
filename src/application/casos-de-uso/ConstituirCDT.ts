import { Asiento } from "@/domain/Asiento";
import { CDT } from "@/domain/CDT";
import { cuentaContableDeposito, PUC } from "@/domain/PlanDeCuentas";
import { Canal, Transaccion } from "@/domain/Transaccion";
import { Actor } from "@/domain/Usuario";
import { CasoDeUsoBase, ErrorAplicacion } from "../comunes/CasoDeUsoBase";

export interface ConstituirCDTEntrada {
  clienteId: string;
  monto: number;
  plazoDias: number;
  /** Si se indica, el dinero sale de esta cuenta; si no, se recibe en efectivo. */
  cuentaOrigenId?: string;
  canal?: Canal;
}

/** UC-004 Constituir CDT. */
export class ConstituirCDT extends CasoDeUsoBase {
  async ejecutar(e: ConstituirCDTEntrada, actor: Actor): Promise<CDT> {
    return this.auditado(actor, "UC-004 ConstituirCDT", "CDT", async () => {
      const cliente = await this.obtenerClienteValido(e.clienteId, actor);
      const fecha = this.ahora();
      const cdt = CDT.constituir({ clienteId: cliente.id, monto: e.monto, plazoDias: e.plazoDias, fecha });

      let cuentaDebito = PUC.CAJA as (typeof PUC)[keyof typeof PUC];
      let saldoResultante: number | undefined;
      if (e.cuentaOrigenId) {
        const cuenta = await this.d.core.obtenerCuenta(e.cuentaOrigenId);
        if (!cuenta || cuenta.clienteId !== cliente.id) throw new ErrorAplicacion("La cuenta origen no pertenece al cliente", "NO_ENCONTRADO");
        cuenta.retirar(e.monto); // aplica la regla de saldo no negativo
        await this.d.core.guardarCuenta(cuenta);
        cuentaDebito = cuentaContableDeposito(cuenta.tipo);
        saldoResultante = cuenta.saldo;
      } else if (actor.rol === "CLIENTE_PERSONAL" || actor.rol === "CLIENTE_CORPORATIVO") {
        throw new ErrorAplicacion("Por canal digital el CDT debe fondearse desde una cuenta", "DATO_INVALIDO");
      }
      await this.d.core.guardarCDT(cdt);

      const tx = Transaccion.registrar({
        tipo: "CONSTITUCION_CDT", naturaleza: "DEBITO", monto: e.monto, clienteId: cliente.id, ciudad: cliente.ciudad,
        canal: e.canal ?? (e.cuentaOrigenId ? "WEB" : "OFICINA"), descripcion: `Constitución ${cdt.numero} a ${cdt.plazoDias} días (${(cdt.tasaEA * 100).toFixed(2)}% EA)`,
        fecha, cuentaId: e.cuentaOrigenId, productoId: cdt.id, saldoResultante,
      });
      const alertas = await this.registrarYEvaluar(tx, cliente, actor);
      const asiento = Asiento.crear({
        fecha, descripcion: `Constitución ${cdt.numero}`, referencia: tx.id,
        lineas: [Asiento.debe(cuentaDebito, e.monto), Asiento.haber(PUC.CDT, e.monto)],
      });
      await this.registrarEnErp("CONSTITUCION_CDT", cdt.id, cliente, e.monto, actor);
      await this.d.cloud.guardarDocumento(cliente.id, `titulo-${cdt.numero}.pdf`, "TITULO_CDT", `CDT ${cdt.numero} por ${e.monto}`);
      // Si se fondea desde una cuenta es traslado vista -> plazo: la captación total no cambia.
      const deltaCaptacion = e.cuentaOrigenId ? 0 : e.monto;
      await this.publicar("cdt.constituido", cliente, actor, { cdtId: cdt.id, monto: e.monto, plazoDias: cdt.plazoDias, tasaEA: cdt.tasaEA, deltaCaptacion }, asiento);
      return { resultado: cdt, entidadId: cdt.id, detalle: `${cdt.numero} ${e.monto.toLocaleString("es-CO")} COP a ${cdt.plazoDias} días; alertas: ${alertas.length}` };
    });
  }
}
