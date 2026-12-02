import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { COOKIE_SESION, decodificarSesion, Sesion } from "./sesion";

/** Lee la sesión en componentes de servidor (páginas). */
export async function sesionActual(): Promise<Sesion> {
  const sesion = decodificarSesion((await cookies()).get(COOKIE_SESION)?.value);
  if (!sesion) redirect("/login");
  return sesion;
}
