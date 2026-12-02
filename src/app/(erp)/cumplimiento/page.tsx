import { sesionActual } from "@/infrastructure/gateway/sesionServidor";
import { Cumplimiento } from "@/infrastructure/ui/pantallas/Cumplimiento";

export default async function PaginaCumplimiento() {
  const sesion = await sesionActual();
  return <Cumplimiento rol={sesion.rol} />;
}
