import { sesionActual } from "@/infrastructure/gateway/sesionServidor";
import { Operaciones } from "@/infrastructure/ui/pantallas/Operaciones";

export default async function PaginaOperaciones() {
  const sesion = await sesionActual();
  return <Operaciones rol={sesion.rol} />;
}
