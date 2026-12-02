import { ConfiguracionCanal } from "@/domain/CanalDigital";
import { Canal } from "@/domain/Transaccion";

/** Puerto de configuración de canales de atención — UC-020. */
export interface ICanales {
  listar(): Promise<ConfiguracionCanal[]>;
  obtener(canal: Canal): Promise<ConfiguracionCanal | undefined>;
  guardar(config: ConfiguracionCanal): Promise<void>;
}
