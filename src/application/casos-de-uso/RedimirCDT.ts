import { Asiento } from "@/domain/Asiento";
import { CDT } from "@/domain/CDT";
import { Cuenta } from "@/domain/Cuenta";
import { cuentaContableDeposito, PUC } from "@/domain/PlanDeCuentas";
import { Transaccion } from "@/domain/Transaccion";
import { Actor } from "@/domain/Usuario";
import { CasoDeUsoBase, ErrorAplicacion } from "../comunes/CasoDeUsoBase";

/**
 * UC-004 (administrar CDT): redención al vencimiento o cancelación anticipada con penalidad.
 * Abona capital + intereses en una cuenta del cliente.
 */
export class RedimirCDT extends CasoDeUsoBase {
  async ejecutar(e: { cdtId: string; cuentaDestinoId: string }, actor: Actor): Promise<{ cdt: CDT; capital: number; interes: number; penalidad: number; anticipada: boolean }> {
    return this.auditado(actor, "UC-004 RedimirCDT", "CDT", async () => {
      const cdt = await this.d.core.obtenerCDT(e.cdtId);
      if (!cdt) throw new ErrorAplicacion(`CDT ${e.cdtId} no existe`, "NO_ENCONTRADO");
      const cliente = await this.obtenerClienteValido(cdt.clienteId, actor, false);
      const cuenta: Cuenta | null = await this.d.core.obtenerCuenta(e.cuentaDestinoId);
      if (!cuenta || cuenta.clienteId !== cliente.id) throw new ErrorAplicacion("La cuenta destino no pertenece al titular del CDT", "DATO_INVALIDO");
      const fecha = this.ahora();
      const r = cdt.redimir(fecha);
      const total = r.capital + r.interes;
      cuenta.depositar(total);
      await this.d.core.guardarCDT(cdt);
      await this.d.core.guardarCuenta(cuenta);
      const tx = Transaccion.registrar({
        tipo: "REDENCION_CDT", naturaleza: "CREDITO", monto: total, clienteId: cliente.id, ciudad: cliente.ciudad, canal: this.esCliente(actor) ? "WEB" : "OFICINA",
        descripcion: `${r.anticipada ? "Cancelación anticipada" : "Redención"} ${cdt.numero}: capital ${r.capital.toLocaleString("es-CO")} + interés ${r.interes.toLocaleString("es-CO")}`,
        fecha, cuentaId: cuenta.id, productoId: cdt.id, saldoResultante: cuenta.saldo,
      });
      const alertas = await this.registrarYEvaluar(tx, cliente, actor);
      const asiento = Asiento.crear({
        fecha, descripcion: `Redención ${cdt.numero}${r.anticipada ? " (anticipada)" : ""}`, referencia: tx.id,
        lineas: [Asiento.debe(PUC.CDT, r.capital), Asiento.debe(PUC.GASTO_INTERESES, r.interes), Asiento.haber(cuentaContableDeposito(cuenta.tipo), total)],
      });
      await this.registrarEnErp("REDENCION_CDT", cdt.id, cliente, total, actor);
      await this.publicar("cdt.redimido", cliente, actor, { cdtId: cdt.id, capital: r.capital, interes: r.interes, penalidad: r.penalidad, total, anticipada: r.anticipada, deltaCaptacion: 0 }, asiento);
      return {
        resultado: { cdt, ...r },
        entidadId: cdt.id,
        detalle: `${r.anticipada ? "Anticipada (penalidad " + r.penalidad.toLocaleString("es-CO") + ")" : "Al vencimiento"}: abono ${total.toLocaleString("es-CO")} COP en ${cuenta.numero}; alertas ${alertas.length}`,
      };
    }, e.cdtId);
  }
}
