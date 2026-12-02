import { Cliente, DatosCliente } from "@/domain/Cliente";
import { ErrorDominio } from "@/domain/comunes";
import { Actor } from "@/domain/Usuario";
import { CasoDeUsoBase, ErrorAplicacion } from "../../comunes/CasoDeUsoBase";
import type { Documento } from "../../puertos";

export type CambiosCliente = Partial<Pick<DatosCliente, "nombre" | "ciudad" | "email" | "telefono" | "ingresosMensuales" | "actividadEconomica" | "origenFondos" | "esPEP">>;

/** UC-001 (administrar): actualización de datos del cliente y re-evaluación KYC. */
export class ActualizarCliente extends CasoDeUsoBase {
  async ejecutar(clienteId: string, cambios: CambiosCliente, actor: Actor): Promise<Cliente> {
    return this.auditado(actor, "UC-001 ActualizarCliente", "Cliente", async () => {
      const cliente = await this.obtenerClienteValido(clienteId, actor, false);
      const antes = `${cliente.kyc.estado}/${cliente.kyc.nivelRiesgo}`;
      const modificados = cliente.actualizar(cambios, this.ahora());
      if (modificados.length === 0) throw new ErrorDominio("No hay cambios para guardar", "SIN_CAMBIOS");
      await this.d.core.guardarCliente(cliente);
      await this.registrarEnErp("ACTUALIZACION_CLIENTE", cliente.id, cliente, 0, actor);
      await this.publicar("cliente.actualizado", cliente, actor, { campos: modificados.join(","), kyc: cliente.kyc.estado, riesgo: cliente.kyc.nivelRiesgo });
      return { resultado: cliente, entidadId: cliente.id, detalle: `Campos: ${modificados.join(", ")}. KYC ${antes} → ${cliente.kyc.estado}/${cliente.kyc.nivelRiesgo}` };
    }, clienteId);
  }
}

export const TIPOS_DOCUMENTO = ["CEDULA", "RUT", "CAMARA_COMERCIO", "CERTIFICADO_INGRESOS", "EXTRACTOS", "ESTADOS_FINANCIEROS", "FORMULARIO_KYC", "OTRO"] as const;
export type TipoDocumentoExpediente = (typeof TIPOS_DOCUMENTO)[number];
const LIMITE_BYTES = 2_000_000;

/** UC-001: expediente digital — adjuntar soportes al cliente (almacenamiento cloud). */
export class AdjuntarDocumento extends CasoDeUsoBase {
  async ejecutar(e: { clienteId: string; nombre: string; tipo: TipoDocumentoExpediente; contenidoBase64: string }, actor: Actor): Promise<Documento> {
    return this.auditado(actor, "UC-001 AdjuntarDocumento", "Documento", async () => {
      const cliente = await this.obtenerClienteValido(e.clienteId, actor, false);
      if (!TIPOS_DOCUMENTO.includes(e.tipo)) throw new ErrorDominio("Tipo de documento inválido", "DATO_INVALIDO");
      if (!e.nombre?.trim()) throw new ErrorDominio("El nombre del archivo es obligatorio", "DATO_INVALIDO");
      if (!e.contenidoBase64) throw new ErrorDominio("El archivo está vacío", "DATO_INVALIDO");
      if (e.contenidoBase64.length * 0.75 > LIMITE_BYTES) throw new ErrorDominio("El archivo supera 2 MB (límite del prototipo)", "DATO_INVALIDO");
      const doc = await this.d.cloud.guardarDocumento(cliente.id, e.nombre.trim(), e.tipo, e.contenidoBase64);
      return { resultado: doc, entidadId: doc.id, detalle: `${e.tipo} "${e.nombre}" en ${doc.url}` };
    }, e.clienteId);
  }
}

export class ConsultarExpediente extends CasoDeUsoBase {
  async ejecutar(clienteId: string, actor: Actor): Promise<Documento[]> {
    this.asegurarPropiedad(actor, clienteId);
    const docs = await this.d.cloud.listarDocumentos(clienteId);
    return [...docs].sort((a, b) => b.fecha.getTime() - a.fecha.getTime());
  }
}

export class DescargarDocumento extends CasoDeUsoBase {
  async ejecutar(documentoId: string, actor: Actor) {
    return this.auditado(actor, "UC-001 DescargarDocumento", "Documento", async () => {
      const r = await this.d.cloud.descargarDocumento(documentoId);
      if (!r) throw new ErrorAplicacion("Documento no encontrado", "NO_ENCONTRADO");
      this.asegurarPropiedad(actor, r.documento.clienteId);
      return { resultado: r, entidadId: documentoId, detalle: `Descarga de ${r.documento.nombre}` };
    }, documentoId);
  }
}

/** Notificaciones del cliente (centro de mensajes del portal y la app móvil). */
export class ConsultarNotificaciones extends CasoDeUsoBase {
  async ejecutar(clienteId: string, actor: Actor) {
    this.asegurarPropiedad(actor, clienteId);
    return [...(await this.d.cloud.listarNotificaciones(clienteId))].sort((a, b) => b.fecha.getTime() - a.fecha.getTime()).slice(0, 30);
  }
}
