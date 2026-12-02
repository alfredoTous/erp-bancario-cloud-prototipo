import { sesionActual } from "@/infrastructure/gateway/sesionServidor";
import { Seguridad } from "@/infrastructure/ui/pantallas/Seguridad";

export default async function PaginaSeguridad() {
  const sesion = await sesionActual();
  return <Seguridad rol={sesion.rol} />;
}
