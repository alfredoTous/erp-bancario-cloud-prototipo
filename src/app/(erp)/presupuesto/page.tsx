import { sesionActual } from "@/infrastructure/gateway/sesionServidor";
import { Presupuesto } from "@/infrastructure/ui/pantallas/Presupuesto";

export default async function PaginaPresupuesto() {
  const sesion = await sesionActual();
  return <Presupuesto rol={sesion.rol} />;
}
