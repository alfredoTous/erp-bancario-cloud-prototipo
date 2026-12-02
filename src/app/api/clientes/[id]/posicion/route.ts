import { NextRequest } from "next/server";
import { manejar } from "@/infrastructure/api/manejador";

export async function GET(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return manejar(req, ({ controllers, actor }) => controllers.cliente.consultarPosicion(id, actor));
}
