import { Auditoria } from "@/domain/Auditoria";

export interface ResultadoIntegridad {
  integra: boolean;
  total: number;
  verificados: number;
  primerRegistroAlterado?: string;
}

/** Registro de auditoría append-only con hash encadenado (tamper-evident). */
export interface IRegistroAuditoria {
  registrar(registro: Auditoria): Promise<void>;
  listar(): Promise<Auditoria[]>;
  verificarIntegridad(): Promise<ResultadoIntegridad>;
  /**
   * Prueba de efectividad del control (UC-019): altera o restaura el contenido de un registro
   * para demostrar que la verificación de integridad detecta la manipulación.
   */
  pruebaDeManipulacion(id: string, revertir: boolean): Promise<boolean>;
}
