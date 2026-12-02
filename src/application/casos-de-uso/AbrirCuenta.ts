import { Asiento } from "@/domain/Asiento";
import { ErrorDominio } from "@/domain/comunes";
import { Cuenta, MONTO_MINIMO_APERTURA, TipoCuenta } from "@/domain/Cuenta";
import { cuentaContableDeposito, PUC } from "@/domain/PlanDeCuentas";
import { Canal, Transaccion } from "@/domain/Transaccion";
import { Actor } from "@/domain/Usuario";
import { CasoDeUsoBase } from "../comunes/CasoDeUsoBase";

export interface AbrirCuentaEntrada {
  clienteId: string;
  tipo: TipoCuenta;
  montoInicial: number;
  cupoSobregiro?: number;
  canal?: Canal;
}

/** UC-002 Abrir cuenta de ahorro / UC-003 Abrir cuenta corriente. */
export class AbrirCuenta extends CasoDeUsoBase {
  async ejecutar(e: AbrirCuentaEntrada, actor: Actor): Promise<Cuenta> {
    const uc = e.tipo === "AHORRO" ? "UC-002 AbrirCuentaAhorro" : "UC-003 AbrirCuentaCorriente";
    return this.auditado(actor, uc, "Cuenta", async () => {
      // 1. Validar
      if (e.tipo !== "AHORRO" && e.tipo !== "CORRIENTE") throw new ErrorDominio("Tipo de cuenta inválido", "DATO_INVALIDO");
      if (!(e.montoInicial >= MONTO_MINIMO_APERTURA)) {
        throw new ErrorDominio(`El depósito inicial mínimo es ${MONTO_MINIMO_APERTURA.toLocaleString("es-CO")} COP`, "MONTO_INVALIDO");
      }
      const cliente = await this.obtenerClienteValido(e.clienteId, actor);
      if (e.tipo === "CORRIENTE" && cliente.tipo === "NATURAL" && cliente.ingresosMensuales < 2_000_000) {
        throw new ErrorDominio("La cuenta corriente para persona natural requiere ingresos ≥ 2.000.000 COP", "NO_CUMPLE_POLITICA");
      }
      const fecha = this.ahora();
      // 2. Core Banking
      const cuenta = Cuenta.abrir({ tipo: e.tipo, clienteId: cliente.id, cupoSobregiro: e.cupoSobregiro, fecha });
      cuenta.depositar(e.montoInicial);
      await this.d.core.guardarCuenta(cuenta);
      const tx = Transaccion.registrar({
        tipo: "APERTURA", naturaleza: "CREDITO", monto: e.montoInicial, clienteId: cliente.id, ciudad: cliente.ciudad,
        canal: e.canal ?? "OFICINA", descripcion: `Apertura cuenta ${e.tipo.toLowerCase()} ${cuenta.numero}`, fecha, cuentaId: cuenta.id, saldoResultante: cuenta.saldo,
      });
      // 3. Riesgos / AML
      const alertas = await this.registrarYEvaluar(tx, cliente, actor);
      // 4. Asiento contable
      const asiento = Asiento.crear({
        fecha, descripcion: `Apertura ${cuenta.numero} - depósito inicial`, referencia: tx.id,
        lineas: [Asiento.debe(PUC.CAJA, e.montoInicial), Asiento.haber(cuentaContableDeposito(e.tipo), e.montoInicial)],
      });
      // 5. ERP + evento
      await this.registrarEnErp("APERTURA_CUENTA", cuenta.id, cliente, e.montoInicial, actor);
      await this.publicar("cuenta.abierta", cliente, actor, { cuentaId: cuenta.id, numero: cuenta.numero, tipo: e.tipo, monto: e.montoInicial, deltaCaptacion: e.montoInicial }, asiento);
      return { resultado: cuenta, entidadId: cuenta.id, detalle: `Cuenta ${e.tipo} ${cuenta.numero} con ${e.montoInicial.toLocaleString("es-CO")} COP; alertas AML: ${alertas.length}` };
    });
  }
}
