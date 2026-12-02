"use client";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { ReactNode, useEffect, useMemo, useState } from "react";
import { Bell, CalendarClock, Landmark, LogOut, Menu, Repeat, X } from "lucide-react";
import { NOMBRE_ROL, Rol, ROLES } from "@/domain/Usuario";
import { GRUPOS, PAGINAS } from "../../gateway/politicas";
import type { Sesion } from "../../gateway/sesion";
import { useDatos } from "../hooks/useDatos";
import { api } from "../lib/api";
import { cn } from "../lib/utils";
import { PanelTraza } from "./PanelTraza";
import { Button } from "./ui/button";

interface FechaNegocio { fecha: string; diasAdelantados: number }
interface Notificacion { id: string; asunto: string; mensaje: string; fecha: string; canal: string }

/** Layout responsive: menú lateral agrupado por dominio en escritorio; barra superior con menú en móvil. */
export function Shell({ sesion, children }: { sesion: Sesion; children: ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const [abierto, setAbierto] = useState(false);
  const esCliente = sesion.rol === "CLIENTE_PERSONAL" || sesion.rol === "CLIENTE_CORPORATIVO";
  const paginas = PAGINAS.filter((p) => p.roles.includes(sesion.rol));
  const { data: fecha } = useDatos<FechaNegocio>("/api/operaciones/fecha", { intervaloMs: 30000 });

  const salir = async () => {
    await fetch("/api/sesion", { method: "DELETE" });
    router.push("/login");
    router.refresh();
  };

  const nav = (
    <nav className="flex flex-col gap-3">
      {GRUPOS.map((g) => {
        const del = paginas.filter((p) => p.grupo === g);
        if (del.length === 0) return null;
        return (
          <div key={g} className="flex flex-col gap-0.5">
            <p className="px-3 text-[10px] font-semibold uppercase tracking-wider text-muted-foreground/70">{g}</p>
            {del.map((p) => (
              <Link
                key={p.ruta}
                href={p.ruta}
                onClick={() => setAbierto(false)}
                className={cn(
                  "rounded-lg px-3 py-1.5 text-sm transition-colors hover:bg-sidebar-accent",
                  pathname.startsWith(p.ruta) ? "bg-sidebar-accent font-medium text-sidebar-accent-foreground" : "text-sidebar-foreground/80",
                )}
              >
                <span className="block leading-tight">{p.titulo}</span>
                <span className="block text-[11px] leading-tight text-muted-foreground">{p.descripcion}</span>
              </Link>
            ))}
          </div>
        );
      })}
    </nav>
  );

  const usuario = (
    <div className="flex flex-col gap-2 border-t border-sidebar-border pt-3">
      {fecha && (
        <div className={cn("flex items-center gap-2 rounded-lg px-2 py-1.5 text-xs", fecha.diasAdelantados ? "bg-amber-100 text-amber-900 dark:bg-amber-950 dark:text-amber-200" : "bg-sidebar-accent")}>
          <CalendarClock className="size-3.5" />
          <span>Fecha de negocio: <strong>{fecha.fecha}</strong>{fecha.diasAdelantados ? ` (+${fecha.diasAdelantados} d)` : ""}</span>
        </div>
      )}
      <div className="text-sm">
        <p className="font-medium">{sesion.nombre}</p>
        <p className="text-xs text-muted-foreground">{NOMBRE_ROL[sesion.rol]} · {sesion.usuario}</p>
      </div>
      <CambioRol actual={sesion.rol} />
      <Button variant="outline" size="sm" onClick={salir}><LogOut /> Salir</Button>
    </div>
  );

  return (
    <div className="flex min-h-screen flex-col md:flex-row">
      <aside className="hidden w-64 shrink-0 flex-col justify-between gap-4 border-r border-sidebar-border bg-sidebar p-4 md:sticky md:top-0 md:flex md:h-screen">
        <div className="flex min-h-0 flex-col gap-5">
          <Marca />
          <div className="-mx-1 min-h-0 overflow-y-auto px-1">{nav}</div>
        </div>
        {usuario}
      </aside>
      <header className="sticky top-0 z-20 flex items-center justify-between border-b bg-sidebar px-4 py-3 md:hidden">
        <Marca />
        <div className="flex items-center gap-1">
          {esCliente && sesion.clienteId && <Campana clienteId={sesion.clienteId} />}
          <Button variant="ghost" size="icon" aria-label="Menú" onClick={() => setAbierto(!abierto)}>{abierto ? <X /> : <Menu />}</Button>
        </div>
      </header>
      {abierto && (
        <div className="flex flex-col gap-4 border-b bg-sidebar p-4 md:hidden">
          {nav}
          {usuario}
        </div>
      )}
      <main className="relative min-w-0 flex-1 px-4 py-6 md:px-8">
        {esCliente && sesion.clienteId && <div className="-mt-2 mb-2 hidden justify-end md:flex"><Campana clienteId={sesion.clienteId} /></div>}
        {children}
      </main>
      <PanelTraza />
    </div>
  );
}

function Marca() {
  return (
    <Link href="/arquitectura" className="flex items-center gap-2">
      <span className="flex size-8 items-center justify-center rounded-lg bg-primary text-primary-foreground"><Landmark className="size-4" /></span>
      <div className="leading-tight">
        <p className="text-sm font-semibold">Banco Andino</p>
        <p className="text-xs text-muted-foreground">ERP bancario cloud · prototipo</p>
      </div>
    </Link>
  );
}

/** Cambio rápido de rol para la demo (vuelve a autenticar contra el gateway). */
function CambioRol({ actual }: { actual: Rol }) {
  const router = useRouter();
  const [clientes, setClientes] = useState<{ id: string; tipo: string }[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const cambiar = async (rol: Rol) => {
    setError(null);
    try {
      let lista = clientes;
      if (!lista && (rol === "CLIENTE_PERSONAL" || rol === "CLIENTE_CORPORATIVO")) {
        lista = (await api<{ clientes: { id: string; tipo: string }[] }>("/api/sesion/opciones")).clientes;
        setClientes(lista);
      }
      const clienteId = rol === "CLIENTE_PERSONAL" ? lista?.find((c) => c.tipo === "NATURAL")?.id : rol === "CLIENTE_CORPORATIVO" ? lista?.find((c) => c.tipo === "JURIDICA")?.id : undefined;
      const r = await api<{ inicio: string }>("/api/sesion", { body: { rol, clienteId } });
      router.push(r.inicio);
      router.refresh();
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    }
  };
  return (
    <label className="flex flex-col gap-1 text-xs text-muted-foreground">
      <span className="flex items-center gap-1"><Repeat className="size-3" /> Cambio rápido de rol (demo)</span>
      <select value={actual} onChange={(e) => void cambiar(e.target.value as Rol)} className="h-8 rounded-lg border bg-background px-2 text-sm text-foreground">
        {ROLES.map((r) => <option key={r} value={r}>{NOMBRE_ROL[r]}</option>)}
      </select>
      {error && <span className="text-red-600">{error}</span>}
    </label>
  );
}

/** Centro de notificaciones del cliente (servicio cloud de notificaciones). */
function Campana({ clienteId }: { clienteId: string }) {
  const { data } = useDatos<Notificacion[]>(`/api/clientes/${clienteId}/notificaciones`, { intervaloMs: 8000 });
  const [abierta, setAbierta] = useState(false);
  const [vistas, setVistas] = useState<number>(0);
  const total = data?.length ?? 0;
  const nuevas = Math.max(0, total - vistas);
  useEffect(() => {
    if (abierta) setVistas(total); // eslint-disable-line react-hooks/set-state-in-effect -- marcar como leídas al abrir
  }, [abierta, total]);
  const lista = useMemo(() => data ?? [], [data]);
  return (
    <div className="relative">
      <Button variant="outline" size="icon" aria-label="Notificaciones" onClick={() => setAbierta(!abierta)}>
        <Bell />
        {nuevas > 0 && <span className="absolute -top-1 -right-1 flex size-4 items-center justify-center rounded-full bg-red-600 text-[10px] font-bold text-white">{Math.min(nuevas, 9)}</span>}
      </Button>
      {abierta && (
        <div className="absolute right-0 z-40 mt-2 w-80 overflow-hidden rounded-xl border bg-popover shadow-lg">
          <p className="border-b px-3 py-2 text-sm font-medium">Notificaciones</p>
          <ul className="max-h-96 overflow-y-auto">
            {lista.length === 0 && <li className="px-3 py-4 text-sm text-muted-foreground">Sin notificaciones</li>}
            {lista.map((n) => (
              <li key={n.id} className="border-b px-3 py-2 text-sm last:border-b-0">
                <p className="font-medium">{n.asunto}</p>
                <p className="text-muted-foreground">{n.mensaje}</p>
                <p className="text-[11px] text-muted-foreground">{n.canal} · {n.fecha}</p>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
