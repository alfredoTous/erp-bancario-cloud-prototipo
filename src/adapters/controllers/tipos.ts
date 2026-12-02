import type { GestionCobranza } from "@/domain/GestionCobranza";

/** Consultas simples de solo lectura que algunos controllers necesitan (implementadas por casos de uso). */
export interface CoreConsultas {
  gestionesCobranza(creditoId: string): Promise<GestionCobranza[]>;
}
