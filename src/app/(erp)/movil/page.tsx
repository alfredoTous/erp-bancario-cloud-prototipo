import { sesionActual } from "@/infrastructure/gateway/sesionServidor";
import { AppMovil } from "@/infrastructure/ui/pantallas/AppMovil";

export default async function PaginaMovil() {
  const sesion = await sesionActual();
  return <AppMovil clienteId={sesion.clienteId ?? ""} />;
}
