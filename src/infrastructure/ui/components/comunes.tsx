"use client";
import { ReactNode } from "react";
import { Badge } from "./ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "./ui/card";
import { Label } from "./ui/label";
import { cn } from "../lib/utils";

export function Encabezado({ titulo, descripcion, acciones }: { titulo: string; descripcion?: string; acciones?: ReactNode }) {
  return (
    <div className="mb-6 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">{titulo}</h1>
        {descripcion && <p className="text-sm text-muted-foreground">{descripcion}</p>}
      </div>
      {acciones}
    </div>
  );
}

export function Seccion({ titulo, descripcion, children, className, accion }: { titulo: string; descripcion?: string; children: ReactNode; className?: string; accion?: ReactNode }) {
  return (
    <Card className={className}>
      <CardHeader className="flex flex-row items-start justify-between gap-2">
        <div>
          <CardTitle>{titulo}</CardTitle>
          {descripcion && <CardDescription>{descripcion}</CardDescription>}
        </div>
        {accion}
      </CardHeader>
      <CardContent>{children}</CardContent>
    </Card>
  );
}

export function Campo({ etiqueta, children, ayuda }: { etiqueta: string; children: ReactNode; ayuda?: string }) {
  return (
    <div className="flex flex-col gap-1.5">
      <Label>{etiqueta}</Label>
      {children}
      {ayuda && <span className="text-xs text-muted-foreground">{ayuda}</span>}
    </div>
  );
}

export function Selector({ value, onChange, opciones, className, vacio }: { value: string; onChange: (v: string) => void; opciones: { valor: string; texto: string }[]; className?: string; vacio?: string }) {
  return (
    <select
      value={value}
      onChange={(e) => onChange(e.target.value)}
      className={cn("h-8 w-full rounded-lg border border-input bg-transparent px-2.5 text-sm outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 dark:bg-input/30", className)}
    >
      {vacio !== undefined && <option value="">{vacio}</option>}
      {opciones.map((o) => (
        <option key={o.valor} value={o.valor}>{o.texto}</option>
      ))}
    </select>
  );
}

export function Mensaje({ mensaje }: { mensaje: { tipo: "ok" | "error"; texto: string } | null }) {
  if (!mensaje) return null;
  return (
    <div role="status" className={cn("rounded-lg border px-3 py-2 text-sm", mensaje.tipo === "ok" ? "border-emerald-300 bg-emerald-50 text-emerald-900 dark:border-emerald-800 dark:bg-emerald-950 dark:text-emerald-100" : "border-red-300 bg-red-50 text-red-900 dark:border-red-800 dark:bg-red-950 dark:text-red-100")}>
      {mensaje.texto}
    </div>
  );
}

const COLORES: Record<string, string> = {
  SOLICITADO: "bg-amber-100 text-amber-900 dark:bg-amber-950 dark:text-amber-200",
  APROBADO: "bg-sky-100 text-sky-900 dark:bg-sky-950 dark:text-sky-200",
  DESEMBOLSADO: "bg-emerald-100 text-emerald-900 dark:bg-emerald-950 dark:text-emerald-200",
  RECHAZADO: "bg-red-100 text-red-900 dark:bg-red-950 dark:text-red-200",
  CANCELADO: "bg-zinc-200 text-zinc-800 dark:bg-zinc-800 dark:text-zinc-200",
  PAGADA: "bg-emerald-100 text-emerald-900 dark:bg-emerald-950 dark:text-emerald-200",
  PENDIENTE: "bg-zinc-100 text-zinc-800 dark:bg-zinc-800 dark:text-zinc-200",
  VENCIDA: "bg-red-100 text-red-900 dark:bg-red-950 dark:text-red-200",
  EXITO: "bg-emerald-100 text-emerald-900 dark:bg-emerald-950 dark:text-emerald-200",
  FALLO: "bg-red-100 text-red-900 dark:bg-red-950 dark:text-red-200",
  ALTO: "bg-red-100 text-red-900 dark:bg-red-950 dark:text-red-200",
  MEDIO: "bg-amber-100 text-amber-900 dark:bg-amber-950 dark:text-amber-200",
  ABIERTA: "bg-red-100 text-red-900 dark:bg-red-950 dark:text-red-200",
  EN_REVISION: "bg-amber-100 text-amber-900 dark:bg-amber-950 dark:text-amber-200",
  CERRADA: "bg-zinc-200 text-zinc-800 dark:bg-zinc-800 dark:text-zinc-200",
  VERIFICADO: "bg-emerald-100 text-emerald-900 dark:bg-emerald-950 dark:text-emerald-200",
  OPERATIVO: "bg-emerald-100 text-emerald-900 dark:bg-emerald-950 dark:text-emerald-200",
  DEGRADADO: "bg-amber-100 text-amber-900 dark:bg-amber-950 dark:text-amber-200",
  APROBAR: "bg-emerald-100 text-emerald-900 dark:bg-emerald-950 dark:text-emerald-200",
  REVISAR: "bg-amber-100 text-amber-900 dark:bg-amber-950 dark:text-amber-200",
  RECHAZAR: "bg-red-100 text-red-900 dark:bg-red-950 dark:text-red-200",
  REPORTADA_UIAF: "bg-violet-100 text-violet-900 dark:bg-violet-950 dark:text-violet-200",
  DESCARTADA: "bg-zinc-200 text-zinc-800 dark:bg-zinc-800 dark:text-zinc-200",
  CAIDO: "bg-red-100 text-red-900 dark:bg-red-950 dark:text-red-200",
  ESCALANDO: "bg-sky-100 text-sky-900 dark:bg-sky-950 dark:text-sky-200",
  VIGENTE: "bg-emerald-100 text-emerald-900 dark:bg-emerald-950 dark:text-emerald-200",
  VENCIDO: "bg-amber-100 text-amber-900 dark:bg-amber-950 dark:text-amber-200",
  REDIMIDO: "bg-zinc-200 text-zinc-800 dark:bg-zinc-800 dark:text-zinc-200",
  ACTIVA: "bg-emerald-100 text-emerald-900 dark:bg-emerald-950 dark:text-emerald-200",
  BLOQUEADA: "bg-red-100 text-red-900 dark:bg-red-950 dark:text-red-200",
  A: "bg-emerald-100 text-emerald-900 dark:bg-emerald-950 dark:text-emerald-200",
  B: "bg-lime-100 text-lime-900 dark:bg-lime-950 dark:text-lime-200",
  C: "bg-amber-100 text-amber-900 dark:bg-amber-950 dark:text-amber-200",
  D: "bg-orange-100 text-orange-900 dark:bg-orange-950 dark:text-orange-200",
  E: "bg-red-100 text-red-900 dark:bg-red-950 dark:text-red-200",
  BAJO: "bg-emerald-100 text-emerald-900 dark:bg-emerald-950 dark:text-emerald-200",
  MODERADO: "bg-amber-100 text-amber-900 dark:bg-amber-950 dark:text-amber-200",
  CRITICO: "bg-red-200 text-red-950 dark:bg-red-900 dark:text-red-100",
  ABIERTO: "bg-red-100 text-red-900 dark:bg-red-950 dark:text-red-200",
  EN_TRATAMIENTO: "bg-amber-100 text-amber-900 dark:bg-amber-950 dark:text-amber-200",
  CERRADO: "bg-zinc-200 text-zinc-800 dark:bg-zinc-800 dark:text-zinc-200",
  PERMITIDO: "bg-emerald-100 text-emerald-900 dark:bg-emerald-950 dark:text-emerald-200",
  DENEGADO: "bg-red-100 text-red-900 dark:bg-red-950 dark:text-red-200",
  FALLIDO: "bg-orange-100 text-orange-900 dark:bg-orange-950 dark:text-orange-200",
  VERDE: "bg-emerald-100 text-emerald-900 dark:bg-emerald-950 dark:text-emerald-200",
  AMARILLO: "bg-amber-100 text-amber-900 dark:bg-amber-950 dark:text-amber-200",
  ROJO: "bg-red-100 text-red-900 dark:bg-red-950 dark:text-red-200",
  SINCRONIZADA: "bg-emerald-100 text-emerald-900 dark:bg-emerald-950 dark:text-emerald-200",
  DEGRADADA: "bg-amber-100 text-amber-900 dark:bg-amber-950 dark:text-amber-200",
  MANUAL: "bg-sky-100 text-sky-900 dark:bg-sky-950 dark:text-sky-200",
  AUTOMATICO: "bg-zinc-100 text-zinc-800 dark:bg-zinc-800 dark:text-zinc-200",
  PRE_RESTAURACION: "bg-violet-100 text-violet-900 dark:bg-violet-950 dark:text-violet-200",
  CONCILIADA: "bg-emerald-100 text-emerald-900 dark:bg-emerald-950 dark:text-emerald-200",
  DIFERENCIA: "bg-red-100 text-red-900 dark:bg-red-950 dark:text-red-200",
};

export function Estado({ valor, texto }: { valor: string; texto?: string }) {
  return <Badge variant="outline" className={cn("border-transparent", COLORES[valor])}>{texto ?? valor.replace(/_/g, " ")}</Badge>;
}

export function Kpi({ titulo, valor, detalle, icono, tono, children }: { titulo: string; valor: ReactNode; detalle?: string; icono?: ReactNode; tono?: "ok" | "alerta" | "peligro"; children?: ReactNode }) {
  return (
    <Card size="sm" className={cn(tono === "peligro" && "ring-red-300 dark:ring-red-900", tono === "alerta" && "ring-amber-300 dark:ring-amber-900")}>
      <CardContent>
        <div className="flex items-start justify-between gap-2">
          <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">{titulo}</p>
          {icono && <span className={cn("text-muted-foreground [&_svg]:size-4", tono === "peligro" && "text-red-600", tono === "alerta" && "text-amber-600", tono === "ok" && "text-emerald-600")}>{icono}</span>}
        </div>
        <p className="mt-1 text-2xl font-semibold tabular-nums">{valor}</p>
        {detalle && <p className="text-xs text-muted-foreground">{detalle}</p>}
        {children}
      </CardContent>
    </Card>
  );
}

/** Indicador de datos en vivo (polling): punto pulsante y hora de la última actualización. */
export function EnVivo({ actualizado, cargando }: { actualizado: Date | null; cargando?: boolean }) {
  return (
    <span className="inline-flex items-center gap-1.5 rounded-full border px-2 py-0.5 text-xs text-muted-foreground">
      <span className="relative flex size-2">
        <span className={cn("absolute inline-flex size-full rounded-full bg-emerald-400 opacity-75", cargando ? "animate-ping" : "")} />
        <span className="relative inline-flex size-2 rounded-full bg-emerald-500" />
      </span>
      En vivo{actualizado ? ` · ${actualizado.toLocaleTimeString("es-CO", { hour: "2-digit", minute: "2-digit", second: "2-digit" })}` : ""}
    </span>
  );
}

/** Lista de definición compacta (clave: valor). */
export function Definiciones({ items, columnas = 2 }: { items: [string, ReactNode][]; columnas?: 1 | 2 }) {
  return (
    <dl className={cn("grid gap-x-4 gap-y-2 text-sm", columnas === 2 ? "grid-cols-[auto_1fr]" : "grid-cols-1")}>
      {items.map(([k, v]) => (
        <div key={k} className="contents">
          <dt className="text-muted-foreground">{k}</dt>
          <dd className="font-medium">{v}</dd>
        </div>
      ))}
    </dl>
  );
}

/** Etiqueta del caso de uso del enunciado que implementa una pantalla o acción. */
export function UC({ id }: { id: string }) {
  return <span className="rounded-md bg-primary/10 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-primary">{id}</span>;
}

export function Cargando({ error }: { error?: string | null }) {
  return <p className={cn("py-6 text-sm", error ? "text-red-600" : "text-muted-foreground")}>{error ?? "Cargando…"}</p>;
}

export function Vacio({ texto }: { texto: string }) {
  return <p className="py-4 text-sm text-muted-foreground">{texto}</p>;
}
