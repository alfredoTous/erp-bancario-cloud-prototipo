import type { IRegistroAuditoria } from "@/application/puertos";
import { Auditoria } from "@/domain/Auditoria";

/** Registro de auditoría append-only en memoria. */
export class AuditoriaRepository implements IRegistroAuditoria {
  private registros: Auditoria[] = [];

  async registrar(r: Auditoria) {
    this.registros.push(r);
  }

  async listar() {
    return [...this.registros];
  }
}
