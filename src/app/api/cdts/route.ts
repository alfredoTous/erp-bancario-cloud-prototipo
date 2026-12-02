import { NextRequest } from "next/server";
import { manejar } from "@/infrastructure/api/manejador";

export const POST = (req: NextRequest) => manejar(req, ({ controllers, cuerpo, actor }) => controllers.cliente.constituirCDT(cuerpo, actor));
