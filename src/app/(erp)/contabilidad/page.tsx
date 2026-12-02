import { sesionActual } from "@/infrastructure/gateway/sesionServidor";
import { Contabilidad } from "@/infrastructure/ui/pantallas/Contabilidad";

export default async function PaginaContabilidad() {
  const sesion = await sesionActual();
  return <Contabilidad rol={sesion.rol} />;
}
