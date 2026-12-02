import { ErrorDominio } from "./comunes";
import { Canal } from "./Transaccion";

/** Configuración de un canal de atención (UC-020 Administrar canales digitales). */
export interface ConfiguracionCanal {
  canal: Canal;
  nombre: string;
  habilitado: boolean;
  limitePorTransaccion: number;
  limiteDiario: number;
  mensajeMantenimiento: string;
}

export const CANALES_POR_DEFECTO: ConfiguracionCanal[] = [
  { canal: "WEB", nombre: "Portal web (personas y empresas)", habilitado: true, limitePorTransaccion: 50_000_000, limiteDiario: 200_000_000, mensajeMantenimiento: "" },
  { canal: "MOVIL", nombre: "App móvil", habilitado: true, limitePorTransaccion: 5_000_000, limiteDiario: 15_000_000, mensajeMantenimiento: "" },
  { canal: "OFICINA", nombre: "Oficinas (asesores)", habilitado: true, limitePorTransaccion: 5_000_000_000, limiteDiario: 50_000_000_000, mensajeMantenimiento: "" },
  { canal: "CAJA", nombre: "Cajas en oficina", habilitado: true, limitePorTransaccion: 500_000_000, limiteDiario: 5_000_000_000, mensajeMantenimiento: "" },
  { canal: "SISTEMA", nombre: "Procesos batch / integración", habilitado: true, limitePorTransaccion: Number.MAX_SAFE_INTEGER, limiteDiario: Number.MAX_SAFE_INTEGER, mensajeMantenimiento: "" },
];

/** Regla: el canal debe estar habilitado y la operación respetar sus límites. */
export function validarOperacionEnCanal(config: ConfiguracionCanal | undefined, monto: number, acumuladoDia: number): void {
  if (!config) return;
  if (!config.habilitado) {
    throw new ErrorDominio(`El canal ${config.nombre} está deshabilitado${config.mensajeMantenimiento ? `: ${config.mensajeMantenimiento}` : ""}`, "CANAL_DESHABILITADO");
  }
  if (monto > config.limitePorTransaccion) {
    throw new ErrorDominio(`El monto supera el límite por transacción del canal ${config.nombre} (${config.limitePorTransaccion.toLocaleString("es-CO")} COP)`, "LIMITE_CANAL");
  }
  if (acumuladoDia + monto > config.limiteDiario) {
    throw new ErrorDominio(`Se supera el límite diario del canal ${config.nombre} (${config.limiteDiario.toLocaleString("es-CO")} COP)`, "LIMITE_CANAL");
  }
}
