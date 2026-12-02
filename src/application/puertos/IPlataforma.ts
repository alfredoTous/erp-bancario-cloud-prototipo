export type EstadoComponente = "OPERATIVO" | "DEGRADADO" | "CAIDO" | "ESCALANDO";

export interface ComponenteCloud {
  id: string;
  capa: string; // Cloud Network, Seguridad perimetral, Balanceo, Aplicaciones, ...
  nombre: string;
  tipo: string;
  descripcion: string;
  estado: EstadoComponente;
  replicas: number;
  replicasMin: number;
  replicasMax: number;
  region: string;
  cpu: number; // % de uso simulado
  memoria: number;
  latenciaMs: number;
}

export interface TrazaSolicitud {
  traceId: string;
  fecha: Date;
  metodo: string;
  ruta: string;
  servicio: string;
  estado: number;
  duracionMs: number;
  usuario: string;
}

export interface Respaldo {
  id: string;
  fecha: Date;
  tipo: "MANUAL" | "AUTOMATICO" | "PRE_RESTAURACION";
  usuario: string;
  tamanoBytes: number;
  region: string;
  resumen: Record<string, number>;
}

export interface EstadoDR {
  regionPrimaria: string;
  regionSecundaria: string;
  regionActiva: string;
  replicacion: "SINCRONIZADA" | "DEGRADADA";
  rpoMinutos: number;
  rtoMinutos: number;
  ultimaConmutacion?: Date;
}

/**
 * Puerto de la plataforma cloud: infraestructura (UC-016), observabilidad,
 * respaldo y recuperación (UC-017).
 */
export interface IPlataforma {
  listarComponentes(): Promise<ComponenteCloud[]>;
  escalar(id: string, replicas: number): Promise<ComponenteCloud>;
  cambiarEstado(id: string, estado: EstadoComponente): Promise<ComponenteCloud>;
  registrarSolicitud(t: TrazaSolicitud): void;
  listarTrazas(limite?: number): Promise<TrazaSolicitud[]>;
  crearRespaldo(tipo: Respaldo["tipo"], usuario: string): Promise<Respaldo>;
  listarRespaldos(): Promise<Respaldo[]>;
  restaurarRespaldo(id: string): Promise<Respaldo>;
  estadoDR(): Promise<EstadoDR>;
  conmutarRegion(): Promise<EstadoDR>;
}
