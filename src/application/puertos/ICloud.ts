export interface Notificacion {
  id: string;
  fecha: Date;
  clienteId: string;
  canal: "EMAIL" | "SMS" | "PUSH";
  asunto: string;
  mensaje: string;
}

export interface Documento {
  id: string;
  fecha: Date;
  clienteId: string;
  nombre: string;
  tipo: string;
  url: string;
  tamanoBytes: number;
}

export interface EstadoServicio {
  nombre: string;
  estado: "OPERATIVO" | "DEGRADADO" | "CAIDO";
  latenciaMs: number;
  region: string;
}

/** Puerto de servicios cloud: notificaciones, almacenamiento de documentos y monitoreo. */
export interface ICloud {
  notificar(clienteId: string, asunto: string, mensaje: string): Promise<Notificacion>;
  guardarDocumento(clienteId: string, nombre: string, tipo: string, contenido: string): Promise<Documento>;
  listarNotificaciones(clienteId?: string): Promise<Notificacion[]>;
  listarDocumentos(clienteId?: string): Promise<Documento[]>;
  descargarDocumento(id: string): Promise<{ documento: Documento; contenido: string } | null>;
  estadoServicios(): Promise<EstadoServicio[]>;
}
