import { NextRequest } from "next/server";
import { manejar } from "@/infrastructure/api/manejador";

export const GET = (req: NextRequest) => manejar(req, ({ controllers }) => controllers.reportes.libroContable());
