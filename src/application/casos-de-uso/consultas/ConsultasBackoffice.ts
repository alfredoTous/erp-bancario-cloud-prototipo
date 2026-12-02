import { AlertaAML, EstadoAlerta } from "@/domain/AlertaAML";
import { Auditoria } from "@/domain/Auditoria";
import { instanciaRequerida } from "@/domain/Atribuciones";
import { Cliente } from "@/domain/Cliente";
import { Credito } from "@/domain/Credito";
import { Cuenta } from "@/domain/Cuenta";
import { Actor } from "@/domain/Usuario";
import { CasoDeUsoBase } from "../../comunes/CasoDeUsoBase";
import type { EstadoServicio, MensajeBus, RegistroErp } from "../../puertos";

/** Consultas de solo lectura que alimentan las pantallas de backoffice. */
export class ListarClientes extends CasoDeUsoBase {
  async ejecutar(texto?: string): Promise<{ cliente: Cliente; cuentas: Cuenta[] }[]> {
    const t = texto?.toLowerCase().trim();
    const clientes = (await this.d.core.listarClientes()).filter((c) => !t || c.nombre.toLowerCase().includes(t) || c.documento.includes(t) || c.id.toLowerCase().includes(t));
    return Promise.all(clientes.map(async (cliente) => ({ cliente, cuentas: await this.d.core.cuentasDeCliente(cliente.id) })));
  }
}

export interface ItemBandeja {
  credito: Credito;
  cliente: Cliente;
  cuentas: Cuenta[];
  instancia: string;
}

export class BandejaCreditos extends CasoDeUsoBase {
  async ejecutar(): Promise<ItemBandeja[]> {
    const creditos = await this.d.core.listarCreditos();
    const items = await Promise.all(creditos.map(async (credito) => ({
      credito,
      cliente: (await this.d.core.obtenerCliente(credito.clienteId))!,
      cuentas: await this.d.core.cuentasDeCliente(credito.clienteId),
      instancia: instanciaRequerida(credito.monto),
    })));
    return items.sort((a, b) => b.credito.fechaSolicitud.getTime() - a.credito.fechaSolicitud.getTime());
  }
}

export class ConsultarLibroContable extends CasoDeUsoBase {
  async ejecutar() {
    const [asientos, balance] = await Promise.all([this.d.contabilidad.listarAsientos(), this.d.contabilidad.balanceComprobacion()]);
    return { asientos: [...asientos].sort((a, b) => b.fecha.getTime() - a.fecha.getTime()), balance };
  }
}

export class ConsultarAlertas extends CasoDeUsoBase {
  async ejecutar(): Promise<{ alerta: AlertaAML; cliente: Cliente | null }[]> {
    const alertas = await this.d.riesgos.listarAlertas();
    const items = await Promise.all(alertas.map(async (alerta) => ({ alerta, cliente: await this.d.core.obtenerCliente(alerta.clienteId) })));
    return items.sort((a, b) => b.alerta.fecha.getTime() - a.alerta.fecha.getTime());
  }
}

export class GestionarAlerta extends CasoDeUsoBase {
  async ejecutar(id: string, estado: EstadoAlerta, actor: Actor): Promise<AlertaAML> {
    return this.auditado(actor, "GestionarAlertaAML", "AlertaAML", async () => {
      const alerta = await this.d.riesgos.gestionarAlerta(id, estado, actor.usuario);
      return { resultado: alerta, entidadId: id, detalle: `Alerta ${alerta.tipo} pasa a ${estado}` };
    }, id);
  }
}

export interface FiltroAuditoria {
  usuario?: string;
  operacion?: string;
  desde?: Date;
  hasta?: Date;
}

export class ConsultarAuditoria extends CasoDeUsoBase {
  async ejecutar(f: FiltroAuditoria): Promise<Auditoria[]> {
    const todos = await this.d.auditoria.listar();
    return todos
      .filter((a) => !f.usuario || a.usuario.toLowerCase().includes(f.usuario.toLowerCase()))
      .filter((a) => !f.operacion || a.operacion.toLowerCase().includes(f.operacion.toLowerCase()))
      .filter((a) => !f.desde || a.fecha.getTime() >= f.desde.getTime())
      .filter((a) => !f.hasta || a.fecha.getTime() <= f.hasta.getTime())
      .sort((a, b) => b.fecha.getTime() - a.fecha.getTime());
  }
}

export class ConsultarEstadoPlataforma extends CasoDeUsoBase {
  async ejecutar(): Promise<{ servicios: EstadoServicio[]; mensajes: MensajeBus[]; suscripciones: { topico: string; suscriptor: string }[]; erp: RegistroErp[]; totales: Record<string, number> }> {
    const [servicios, mensajes, erp, eventos, asientos, auditoria, notificaciones, documentos] = await Promise.all([
      this.d.cloud.estadoServicios(),
      this.d.bus.historial(150),
      this.d.erp.listarOperaciones(),
      this.d.dataLake.listarEventos(),
      this.d.contabilidad.listarAsientos(),
      this.d.auditoria.listar(),
      this.d.cloud.listarNotificaciones(),
      this.d.cloud.listarDocumentos(),
    ]);
    return {
      servicios, mensajes, suscripciones: this.d.bus.suscripciones(), erp: erp.slice(-50).reverse(),
      totales: { eventosDataLake: eventos.length, asientos: asientos.length, auditoria: auditoria.length, notificaciones: notificaciones.length, documentos: documentos.length, operacionesErp: erp.length },
    };
  }
}
