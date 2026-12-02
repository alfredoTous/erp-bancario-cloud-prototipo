import { Asiento, FilaBalance } from "@/domain/Asiento";

/** Puerto del módulo contable (libro diario de partida doble). */
export interface IContabilidad {
  contabilizar(asiento: Asiento): Promise<void>;
  listarAsientos(): Promise<Asiento[]>;
  balanceComprobacion(): Promise<{ filas: FilaBalance[]; totalDebitos: number; totalCreditos: number; cuadra: boolean }>;
}
