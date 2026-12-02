import { sesionActual } from "@/infrastructure/gateway/sesionServidor";
import { Riesgos } from "@/infrastructure/ui/pantallas/Riesgos";

export default async function PaginaRiesgos() {
  const sesion = await sesionActual();
  return <Riesgos rol={sesion.rol} />;
}
