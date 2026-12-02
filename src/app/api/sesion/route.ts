import { NextRequest, NextResponse } from "next/server";
import { iniciarSesion } from "@/infrastructure/api/sesionHttp";
import { COOKIE_SESION, decodificarSesion } from "@/infrastructure/gateway/sesion";

export async function GET(req: NextRequest) {
  return NextResponse.json({ ok: true, data: decodificarSesion(req.cookies.get(COOKIE_SESION)?.value) });
}

export async function POST(req: NextRequest) {
  return iniciarSesion(req);
}

export async function DELETE() {
  const res = NextResponse.json({ ok: true });
  res.cookies.delete(COOKIE_SESION);
  return res;
}
