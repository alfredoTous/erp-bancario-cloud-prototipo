import { NextRequest } from "next/server";
import { manejar } from "@/infrastructure/api/manejador";

export const GET = (req: NextRequest) =>
  manejar(req, ({ controllers, query }) =>
    controllers.reportes.auditoria({ usuario: query.get("usuario") ?? "", operacion: query.get("operacion") ?? "", desde: query.get("desde") ?? "", hasta: query.get("hasta") ?? "" }),
  );
