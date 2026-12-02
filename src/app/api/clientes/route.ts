import { NextRequest } from "next/server";
import { manejar } from "@/infrastructure/api/manejador";

export const GET = (req: NextRequest) => manejar(req, ({ controllers, query }) => controllers.cliente.listar(query.get("q") ?? undefined));
export const POST = (req: NextRequest) => manejar(req, ({ controllers, cuerpo, actor }) => controllers.cliente.registrar(cuerpo, actor));
