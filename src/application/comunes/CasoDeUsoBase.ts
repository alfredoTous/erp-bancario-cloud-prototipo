import { AlertaAML } from "@/domain/AlertaAML";
import { Asiento } from "@/domain/Asiento";
import { Auditoria } from "@/domain/Auditoria";
import { Cliente } from "@/domain/Cliente";
import { ErrorDominio, generarId } from "@/domain/comunes";
import { EventoDominio, Topico } from "@/domain/Evento";
import { Canal, Transaccion } from "@/domain/Transaccion";
import { mismoDia } from "@/domain/comunes";
import { validarOperacionEnCanal } from "@/domain/CanalDigital";
import { Actor } from "@/domain/Usuario";
import type {
  IBusEventos,
  ICanales,
  IIdentidades,
  IPlataforma,
  ICloud,
  IContabilidad,
  ICoreBanking,
  IDataLake,
  IErp,
  IRegistroAuditoria,
  IReloj,
  IRiesgos,
} from "../puertos";

/** Todos los puertos que puede necesitar un caso de uso (inyectados desde la capa 4). */
export interface Dependencias {
  core: ICoreBanking;
  erp: IErp;
  riesgos: IRiesgos;
  contabilidad: IContabilidad;
  cloud: ICloud;
  dataLake: IDataLake;
  bus: IBusEventos;
  auditoria: IRegistroAuditoria;
  reloj: IReloj;
  identidades: IIdentidades;
  canales: ICanales;
  plataforma: IPlataforma;
}

export class ErrorAplicacion extends ErrorDominio {}

/**
 * Plantilla de una operación bancaria:
 * validar -> ejecutar en Core Banking -> Riesgos/AML -> Asiento -> ERP -> evento -> Auditoría.
 * Los pasos comunes viven aquí; cada caso de uso implementa su lógica específica.
 */
export abstract class CasoDeUsoBase {
  constructor(protected readonly d: Dependencias) {}

  protected ahora(): Date {
    return this.d.reloj.ahora();
  }

  /** Ejecuta la operación y registra auditoría tanto de éxito como de fallo. */
  protected async auditado<T>(
    actor: Actor,
    operacion: string,
    entidad: string,
    fn: () => Promise<{ resultado: T; entidadId: string; detalle: string }>,
    entidadIdFallo = "-",
  ): Promise<T> {
    try {
      const { resultado, entidadId, detalle } = await fn();
      await this.d.auditoria.registrar(
        Auditoria.registrar({ fecha: this.ahora(), usuario: actor.usuario, rol: actor.rol, operacion, entidad, entidadId, resultado: "EXITO", detalle }),
      );
      return resultado;
    } catch (e) {
      const mensaje = e instanceof Error ? e.message : String(e);
      await this.d.auditoria.registrar(
        Auditoria.registrar({ fecha: this.ahora(), usuario: actor.usuario, rol: actor.rol, operacion, entidad, entidadId: entidadIdFallo, resultado: "FALLO", detalle: mensaje }),
      );
      throw e;
    }
  }

  protected async obtenerClienteValido(clienteId: string, actor: Actor, exigirKYC = true): Promise<Cliente> {
    this.asegurarPropiedad(actor, clienteId);
    const cliente = await this.d.core.obtenerCliente(clienteId);
    if (!cliente) throw new ErrorAplicacion(`Cliente ${clienteId} no existe`, "NO_ENCONTRADO");
    if (exigirKYC) cliente.asegurarKYCVerificado();
    return cliente;
  }

  /** Un cliente solo puede operar sobre sus propios productos. */
  protected asegurarPropiedad(actor: Actor, clienteId: string): void {
    const esCliente = actor.rol === "CLIENTE_PERSONAL" || actor.rol === "CLIENTE_CORPORATIVO";
    if (esCliente && actor.clienteId !== clienteId) {
      throw new ErrorAplicacion("No puede operar productos de otro cliente", "NO_AUTORIZADO");
    }
  }

  /** Registra la transacción en el Core y la somete a Riesgos/AML; publica alerta.aml por cada alerta. */
  protected async registrarYEvaluar(tx: Transaccion, cliente: Cliente, actor: Actor): Promise<AlertaAML[]> {
    const historial = await this.d.core.transaccionesDeCliente(tx.clienteId);
    await this.d.core.registrarTransaccion(tx);
    const alertas = await this.d.riesgos.evaluarTransaccion(tx, historial);
    for (const a of alertas) {
      await this.publicar("alerta.aml", cliente, actor, { alertaId: a.id, tipo: a.tipo, nivel: a.nivel, transaccionId: tx.id, monto: a.monto });
    }
    return alertas;
  }

  /** UC-020: valida que el canal esté habilitado y que el monto respete sus límites (por transacción y diario). */
  protected async validarCanal(canal: Canal, monto: number, clienteId: string): Promise<void> {
    const config = await this.d.canales.obtener(canal);
    const hoy = this.ahora();
    const acumulado = (await this.d.core.transaccionesDeCliente(clienteId))
      .filter((t) => t.canal === canal && t.naturaleza === "DEBITO" && mismoDia(t.fecha, hoy))
      .reduce((s, t) => s + t.monto, 0);
    validarOperacionEnCanal(config, monto, acumulado);
  }

  protected esCliente(actor: Actor): boolean {
    return actor.rol === "CLIENTE_PERSONAL" || actor.rol === "CLIENTE_CORPORATIVO";
  }

  protected async registrarEnErp(tipo: string, referencia: string, cliente: Cliente, monto: number, actor: Actor): Promise<void> {
    await this.d.erp.registrarOperacion({ fecha: this.ahora(), tipo, referencia, ciudad: cliente.ciudad, monto, usuario: actor.usuario });
  }

  protected async publicar(topico: Topico, cliente: Cliente, actor: Actor, datos: EventoDominio["datos"], asiento?: Asiento): Promise<void> {
    await this.d.bus.publicar({
      id: generarId("EVT"),
      topico,
      fecha: this.ahora(),
      clienteId: cliente.id,
      ciudad: cliente.ciudad,
      usuario: actor.usuario,
      datos,
      asiento,
    });
  }
}
