import { sesionActual } from "@/infrastructure/gateway/sesionServidor";
import { BandejaCreditos } from "@/infrastructure/ui/pantallas/BandejaCreditos";

export default async function PaginaCreditos() {
  const sesion = await sesionActual();
  return <BandejaCreditos rol={sesion.rol} />;
}
