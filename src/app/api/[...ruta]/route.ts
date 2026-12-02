import { NextRequest } from "next/server";
import { despachar } from "@/infrastructure/api/enrutador";

type Contexto = { params: Promise<{ ruta: string[] }> };

const manejador = async (req: NextRequest, { params }: Contexto) => despachar(req, (await params).ruta);

export { manejador as GET, manejador as POST, manejador as DELETE };
