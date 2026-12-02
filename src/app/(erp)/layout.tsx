import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { COOKIE_SESION, decodificarSesion } from "@/infrastructure/gateway/sesion";
import { Shell } from "@/infrastructure/ui/components/Shell";

export default async function LayoutErp({ children }: LayoutProps<"/">) {
  const sesion = decodificarSesion((await cookies()).get(COOKIE_SESION)?.value);
  if (!sesion) redirect("/login");
  return <Shell sesion={sesion}>{children}</Shell>;
}
