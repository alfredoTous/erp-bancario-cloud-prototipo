import { sesionActual } from "@/infrastructure/gateway/sesionServidor";
import { Cartera } from "@/infrastructure/ui/pantallas/Cartera";

export default async function PaginaCartera() {
  const sesion = await sesionActual();
  return <Cartera rol={sesion.rol} />;
}
