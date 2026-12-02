import { NextRequest } from "next/server";
import { manejar } from "@/infrastructure/api/manejador";

export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return manejar(req, ({ controllers, cuerpo, actor }) => controllers.credito.desembolsar(id, cuerpo, actor));
}
