import { opcionesLogin } from "@/infrastructure/api/sesionHttp";

export async function GET() {
  return opcionesLogin();
}
