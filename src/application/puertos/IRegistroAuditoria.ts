import { Auditoria } from "@/domain/Auditoria";

export interface IRegistroAuditoria {
  registrar(registro: Auditoria): Promise<void>;
  listar(): Promise<Auditoria[]>;
}
