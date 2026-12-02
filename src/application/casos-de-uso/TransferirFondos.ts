import { Asiento } from "@/domain/Asiento";
import { ErrorDominio, validarMontoPositivo } from "@/domain/comunes";
import { cuentaContableDeposito, PUC } from "@/domain/PlanDeCuentas";
import { Canal, Transaccion } from "@/domain/Transaccion";
import { Actor } from "@/domain/Usuario";
import { CasoDeUsoBase, ErrorAplicacion } from "../comunes/CasoDeUsoBase";

export interface TransferirFondosEntrada {
  cuentaOrigenId: string;
  /** Id o número de la cuenta destino (propia o de un tercero del banco). */
  cuentaDestino: string;
  monto: number;
  descripcion?: string;
  canal?: Canal;
}

export interface ResultadoTransferencia {
  transaccionId: string;
  monto: number;
  gmf: number;
  cuentaOrigen: string;
  cuentaDestino: string;
  beneficiario: string;
  saldoOrigen: number;
  alertas: number;
  asiento: Asiento;
}

/**
 * UC-010 (pagos): transferencia entre cuentas del banco por canal digital u oficina.
 * Valida canal y límites (UC-020), fondos, GMF 4x1000 en cuenta corriente y AML en ambos extremos.
 */
export class TransferirFondos extends CasoDeUsoBase {
  async ejecutar(e: TransferirFondosEntrada, actor: Actor): Promise<ResultadoTransferencia> {
    return this.auditado(actor, "UC-010 TransferirFondos", "Transaccion", async () => {
      const r = await this.transferir(e, actor);
      return { resultado: r, entidadId: r.transaccionId, detalle: `${r.monto.toLocaleString("es-CO")} COP de ${r.cuentaOrigen} a ${r.cuentaDestino} (${r.beneficiario}) por ${e.canal ?? "WEB"}; GMF ${r.gmf}` };
    });
  }

  /** Lógica sin auditoría propia (la reutiliza la nómina, que audita el lote). */
  async transferir(e: TransferirFondosEntrada, actor: Actor): Promise<ResultadoTransferencia> {
    validarMontoPositivo(e.monto);
    const origen = await this.d.core.obtenerCuenta(e.cuentaOrigenId);
    if (!origen) throw new ErrorAplicacion("Cuenta origen no existe", "NO_ENCONTRADO");
    const destino = await this.d.core.obtenerCuenta(e.cuentaDestino);
    if (!destino) throw new ErrorAplicacion(`La cuenta destino ${e.cuentaDestino} no existe en el banco`, "NO_ENCONTRADO");
    if (origen.id === destino.id) throw new ErrorDominio("La cuenta origen y destino no pueden ser la misma", "DATO_INVALIDO");
    const clienteOrigen = await this.obtenerClienteValido(origen.clienteId, actor, false);
    const clienteDestino = (await this.d.core.obtenerCliente(destino.clienteId))!;
    const canal: Canal = e.canal ?? (this.esCliente(actor) ? "WEB" : "OFICINA");
    await this.validarCanal(canal, e.monto, clienteOrigen.id);

    const gmf = origen.gmfPara(e.monto);
    origen.retirar(e.monto + gmf); // fondos suficientes incluido el impuesto
    destino.depositar(e.monto);
    await this.d.core.guardarCuenta(origen);
    await this.d.core.guardarCuenta(destino);
    const fecha = this.ahora();
    const glosa = e.descripcion?.trim() || "Transferencia";
    const txOrigen = Transaccion.registrar({
      tipo: "TRANSFERENCIA", naturaleza: "DEBITO", monto: e.monto, clienteId: clienteOrigen.id, ciudad: clienteOrigen.ciudad, canal,
      descripcion: `${glosa} → ${destino.numero} (${clienteDestino.nombre})`, fecha, cuentaId: origen.id, saldoResultante: origen.saldo + gmf,
    });
    const alertas = await this.registrarYEvaluar(txOrigen, clienteOrigen, actor);
    if (gmf > 0) {
      await this.d.core.registrarTransaccion(Transaccion.registrar({
        tipo: "GMF", naturaleza: "DEBITO", monto: gmf, clienteId: clienteOrigen.id, ciudad: clienteOrigen.ciudad, canal: "SISTEMA",
        descripcion: `GMF 4x1000 sobre transferencia ${txOrigen.id}`, fecha, cuentaId: origen.id, saldoResultante: origen.saldo,
      }));
    }
    const txDestino = Transaccion.registrar({
      tipo: "TRANSFERENCIA", naturaleza: "CREDITO", monto: e.monto, clienteId: clienteDestino.id, ciudad: clienteDestino.ciudad, canal,
      descripcion: `${glosa} ← ${origen.numero} (${clienteOrigen.nombre})`, fecha, cuentaId: destino.id, saldoResultante: destino.saldo,
    });
    const alertasDestino = await this.registrarYEvaluar(txDestino, clienteDestino, actor);
    const asiento = Asiento.crear({
      fecha, descripcion: `Transferencia ${origen.numero} → ${destino.numero}`, referencia: txOrigen.id,
      lineas: [
        Asiento.debe(cuentaContableDeposito(origen.tipo), e.monto + gmf),
        Asiento.haber(cuentaContableDeposito(destino.tipo), e.monto),
        Asiento.haber(PUC.GMF_POR_PAGAR, gmf),
      ],
    });
    await this.registrarEnErp("TRANSFERENCIA", txOrigen.id, clienteOrigen, e.monto, actor);
    await this.publicar("transferencia.realizada", clienteOrigen, actor, {
      transaccionId: txOrigen.id, monto: e.monto, gmf, cuentaOrigen: origen.numero, cuentaDestino: destino.numero, beneficiarioId: clienteDestino.id, canal, deltaCaptacion: -gmf,
    }, asiento);
    return {
      transaccionId: txOrigen.id, monto: e.monto, gmf, cuentaOrigen: origen.numero, cuentaDestino: destino.numero, beneficiario: clienteDestino.nombre,
      saldoOrigen: origen.saldo, alertas: alertas.length + alertasDestino.length, asiento,
    };
  }
}

export interface LineaNomina {
  cuentaDestino: string;
  monto: number;
  beneficiario?: string;
}

/** UC-010 (portal empresarial): dispersión masiva de nómina / pagos a proveedores. */
export class ProcesarNomina extends CasoDeUsoBase {
  constructor(d: ConstructorParameters<typeof CasoDeUsoBase>[0], private readonly transferencia: TransferirFondos) {
    super(d);
  }

  async ejecutar(e: { cuentaOrigenId: string; lineas: LineaNomina[]; concepto: string }, actor: Actor) {
    return this.auditado(actor, "UC-010 ProcesarNomina", "LotePago", async () => {
      if (!e.lineas.length) throw new ErrorDominio("El lote no tiene pagos", "DATO_INVALIDO");
      if (e.lineas.length > 100) throw new ErrorDominio("Máximo 100 pagos por lote en el prototipo", "DATO_INVALIDO");
      const origen = await this.d.core.obtenerCuenta(e.cuentaOrigenId);
      if (!origen) throw new ErrorAplicacion("Cuenta origen no existe", "NO_ENCONTRADO");
      const cliente = await this.obtenerClienteValido(origen.clienteId, actor, false);
      if (cliente.tipo !== "JURIDICA") throw new ErrorDominio("La dispersión masiva es un servicio del portal empresarial", "NO_CUMPLE_POLITICA");
      const resultados: { linea: number; cuentaDestino: string; monto: number; ok: boolean; detalle: string }[] = [];
      for (const [i, l] of e.lineas.entries()) {
        try {
          const r = await this.transferencia.transferir({ cuentaOrigenId: origen.id, cuentaDestino: l.cuentaDestino, monto: l.monto, descripcion: e.concepto || "Pago de nómina", canal: "WEB" }, actor);
          resultados.push({ linea: i + 1, cuentaDestino: l.cuentaDestino, monto: l.monto, ok: true, detalle: `${r.beneficiario} · ${r.transaccionId}` });
        } catch (err) {
          resultados.push({ linea: i + 1, cuentaDestino: l.cuentaDestino, monto: l.monto, ok: false, detalle: err instanceof Error ? err.message : String(err) });
        }
      }
      const exitosas = resultados.filter((r) => r.ok);
      const total = exitosas.reduce((s, r) => s + r.monto, 0);
      await this.publicar("nomina.procesada", cliente, actor, { lineas: e.lineas.length, exitosas: exitosas.length, fallidas: e.lineas.length - exitosas.length, total, concepto: e.concepto });
      return {
        resultado: { resultados, exitosas: exitosas.length, fallidas: resultados.length - exitosas.length, total },
        entidadId: origen.numero,
        detalle: `Lote "${e.concepto}": ${exitosas.length}/${e.lineas.length} pagos exitosos por ${total.toLocaleString("es-CO")} COP`,
      };
    });
  }
}
