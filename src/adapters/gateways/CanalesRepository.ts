import type { ICanales } from "@/application/puertos";
import { CANALES_POR_DEFECTO, ConfiguracionCanal } from "@/domain/CanalDigital";
import { Canal } from "@/domain/Transaccion";

/** Configuración de canales en memoria (simula un servicio de parametrización). */
export class CanalesRepository implements ICanales {
  private configuraciones = new Map<Canal, ConfiguracionCanal>(CANALES_POR_DEFECTO.map((c) => [c.canal, { ...c }]));

  async listar() { return [...this.configuraciones.values()].map((c) => ({ ...c })); }
  async obtener(canal: Canal) { const c = this.configuraciones.get(canal); return c ? { ...c } : undefined; }
  async guardar(config: ConfiguracionCanal) { this.configuraciones.set(config.canal, { ...config }); }
}
