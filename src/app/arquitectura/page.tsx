import { cookies } from "next/headers";
import { COOKIE_SESION, decodificarSesion } from "@/infrastructure/gateway/sesion";
import { Shell } from "@/infrastructure/ui/components/Shell";
import { Arquitectura } from "@/infrastructure/ui/pantallas/Arquitectura";

/** Página pública: con sesión se muestra dentro del ERP; sin sesión, como portada. */
export default async function PaginaArquitectura() {
  const sesion = decodificarSesion((await cookies()).get(COOKIE_SESION)?.value);
  if (sesion) return <Shell sesion={sesion}><Arquitectura autenticado /></Shell>;
  return <main className="px-4 py-8"><Arquitectura autenticado={false} /></main>;
}
