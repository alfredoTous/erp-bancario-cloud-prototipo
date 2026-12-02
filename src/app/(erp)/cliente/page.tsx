import { sesionActual } from "@/infrastructure/gateway/sesionServidor";
import { PortalCliente } from "@/infrastructure/ui/pantallas/PortalCliente";

export default async function PaginaCliente() {
  const sesion = await sesionActual();
  return <PortalCliente clienteId={sesion.clienteId ?? ""} corporativo={sesion.rol === "CLIENTE_CORPORATIVO"} />;
}
