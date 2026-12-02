"use client";
import Link from "next/link";
import { useState } from "react";
import { ArrowLeft, ArrowLeftRight, Bell, CreditCard, Home, ReceiptText, Wifi, BatteryFull, Signal } from "lucide-react";
import type { PosicionVM } from "@/adapters/presenters/ClientePresenter";
import { Cargando } from "../components/comunes";
import { FormularioTransferencia } from "../components/OperacionesCliente";
import { useDatos } from "../hooks/useDatos";
import { cn } from "../lib/utils";
import { PagoCuota } from "./Caja";

type Vista = "inicio" | "transferir" | "pagar" | "movimientos" | "avisos";
interface Notificacion { id: string; asunto: string; mensaje: string; fecha: string; canal: string }

/** Canal "App móvil": mismo backend y casos de uso, pero con el canal MOVIL y sus límites (UC-020). */
export function AppMovil({ clienteId }: { clienteId: string }) {
  const { data, error } = useDatos<PosicionVM>(`/api/clientes/${clienteId}/posicion`);
  const { data: avisos } = useDatos<Notificacion[]>(`/api/clientes/${clienteId}/notificaciones`, { intervaloMs: 8000 });
  const [vista, setVista] = useState<Vista>("inicio");
  const hora = new Date().toLocaleTimeString("es-CO", { hour: "2-digit", minute: "2-digit" });

  return (
    <div className="flex flex-col items-center gap-4">
      <div className="flex w-full max-w-sm items-center justify-between text-sm text-muted-foreground">
        <Link href="/cliente" className="inline-flex items-center gap-1 hover:text-foreground"><ArrowLeft className="size-4" /> Portal web</Link>
        <span>Canal: <strong className="text-foreground">MOVIL</strong> · límite $5.000.000/tx</span>
      </div>
      {/* Marco del teléfono (en pantallas pequeñas ocupa todo el ancho) */}
      <div className="relative w-full max-w-[390px] overflow-hidden rounded-[2.75rem] border-[10px] border-zinc-900 bg-background shadow-2xl dark:border-zinc-700">
        <div className="absolute top-0 left-1/2 z-10 h-6 w-32 -translate-x-1/2 rounded-b-2xl bg-zinc-900 dark:bg-zinc-700" />
        <div className="flex items-center justify-between bg-primary px-6 pt-2 pb-1 text-[11px] font-medium text-primary-foreground">
          <span suppressHydrationWarning>{hora}</span>
          <span className="flex items-center gap-1"><Signal className="size-3" /><Wifi className="size-3" /><BatteryFull className="size-3.5" /></span>
        </div>
        <div className="flex h-[640px] flex-col">
          <div className="bg-primary px-5 pt-3 pb-6 text-primary-foreground">
            <p className="text-xs opacity-80">Banco Andino</p>
            <p className="text-lg font-semibold">{data ? `Hola, ${data.cliente.nombre.split(" ")[0]}` : "Cargando…"}</p>
            {data && <><p className="mt-3 text-xs opacity-80">Saldo total</p><p className="text-3xl font-bold tabular-nums">{data.totalCaptacionTexto}</p></>}
          </div>
          <div className="-mt-3 flex-1 overflow-y-auto rounded-t-3xl bg-background px-4 pt-4 pb-4">
            {!data ? <Cargando error={error} /> : (
              <>
                {vista === "inicio" && (
                  <div className="flex flex-col gap-3">
                    <div className="grid grid-cols-4 gap-2">
                      {([["transferir", ArrowLeftRight, "Transferir"], ["pagar", CreditCard, "Pagar"], ["movimientos", ReceiptText, "Movimientos"], ["avisos", Bell, "Avisos"]] as const).map(([v, Icono, t]) => (
                        <button key={v} onClick={() => setVista(v)} className="flex flex-col items-center gap-1 rounded-2xl bg-muted p-2 text-[11px] hover:bg-primary/10">
                          <Icono className="size-5 text-primary" />{t}
                        </button>
                      ))}
                    </div>
                    {data.cuentas.map((c) => (
                      <div key={c.id} className="rounded-2xl border p-3">
                        <p className="text-xs text-muted-foreground">{c.tipoTexto} · ****{c.numero.slice(-4)}</p>
                        <p className="text-xl font-semibold tabular-nums">{c.saldoTexto}</p>
                      </div>
                    ))}
                    {data.creditos.filter((c) => c.estado === "DESEMBOLSADO").map((c) => (
                      <div key={c.id} className="rounded-2xl border p-3">
                        <p className="text-xs text-muted-foreground">{c.tipoTexto} · {c.id}</p>
                        <p className="text-sm">Próxima cuota <strong className="tabular-nums">{c.proximaCuota?.valorTexto}</strong> · {c.proximaCuota?.vence}</p>
                        {c.proximaCuota?.estado === "VENCIDA" && <p className="text-xs font-medium text-red-600">Cuota vencida</p>}
                      </div>
                    ))}
                    <p className="mt-1 text-xs font-medium text-muted-foreground">Últimos movimientos</p>
                    <Movimientos posicion={data} limite={5} />
                  </div>
                )}
                {vista === "transferir" && <FormularioTransferencia key={data.movimientos[0]?.id} posicion={data} canal="MOVIL" compacto />}
                {vista === "pagar" && <PagoCuota key={data.movimientos[0]?.id} posicion={data} canal="MOVIL" alRegistrar={() => undefined} />}
                {vista === "movimientos" && <Movimientos posicion={data} limite={40} />}
                {vista === "avisos" && (
                  <ul className="flex flex-col gap-2">
                    {(avisos ?? []).map((n) => (
                      <li key={n.id} className="rounded-2xl border p-3 text-sm">
                        <p className="font-medium">{n.asunto}</p><p className="text-muted-foreground">{n.mensaje}</p><p className="text-[10px] text-muted-foreground">{n.fecha}</p>
                      </li>
                    ))}
                  </ul>
                )}
              </>
            )}
          </div>
          <nav className="grid grid-cols-5 border-t bg-background px-2 py-2">
            {([["inicio", Home, "Inicio"], ["transferir", ArrowLeftRight, "Enviar"], ["pagar", CreditCard, "Pagar"], ["movimientos", ReceiptText, "Historial"], ["avisos", Bell, "Avisos"]] as const).map(([v, Icono, t]) => (
              <button key={v} onClick={() => setVista(v)} className={cn("relative flex flex-col items-center gap-0.5 text-[10px]", vista === v ? "text-primary" : "text-muted-foreground")}>
                <Icono className="size-5" />{t}
                {v === "avisos" && (avisos?.length ?? 0) > 0 && <span className="absolute top-0 right-3 size-2 rounded-full bg-red-500" />}
              </button>
            ))}
          </nav>
        </div>
      </div>
    </div>
  );
}

function Movimientos({ posicion, limite }: { posicion: PosicionVM; limite: number }) {
  return (
    <ul className="flex flex-col divide-y">
      {posicion.movimientos.slice(0, limite).map((m) => (
        <li key={m.id} className="flex items-center justify-between gap-2 py-2 text-sm">
          <span className="min-w-0"><span className="block truncate">{m.tipoTexto}</span><span className="block truncate text-[11px] text-muted-foreground">{m.fecha}</span></span>
          <span className={cn("shrink-0 tabular-nums", m.naturaleza === "DEBITO" ? "text-red-600" : "text-emerald-600")}>{m.montoTexto}</span>
        </li>
      ))}
    </ul>
  );
}
