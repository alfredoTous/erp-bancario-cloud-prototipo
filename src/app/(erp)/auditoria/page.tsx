import { sesionActual } from "@/infrastructure/gateway/sesionServidor";
import { AuditoriaTimeline } from "@/infrastructure/ui/pantallas/AuditoriaTimeline";

export default async function PaginaAuditoria() {
  const sesion = await sesionActual();
  return <AuditoriaTimeline rol={sesion.rol} />;
}
