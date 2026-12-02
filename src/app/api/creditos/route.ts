import { NextRequest } from "next/server";
import { manejar } from "@/infrastructure/api/manejador";

export const GET = (req: NextRequest) => manejar(req, ({ controllers }) => controllers.credito.bandeja());
export const POST = (req: NextRequest) => manejar(req, ({ controllers, cuerpo, actor }) => controllers.credito.solicitar(cuerpo, actor));
