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
};

export function Estado({ valor, texto }: { valor: string; texto?: string }) {
  return <Badge variant="outline" className={cn("border-transparent", COLORES[valor])}>{texto ?? valor.replace(/_/g, " ")}</Badge>;
}

export function Kpi({ titulo, valor, detalle }: { titulo: string; valor: ReactNode; detalle?: string }) {
  return (
    <Card size="sm">
      <CardContent>
        <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">{titulo}</p>
        <p className="mt-1 text-2xl font-semibold tabular-nums">{valor}</p>
        {detalle && <p className="text-xs text-muted-foreground">{detalle}</p>}
      </CardContent>
    </Card>
  );
}

export function Cargando({ error }: { error?: string | null }) {
  return <p className={cn("py-6 text-sm", error ? "text-red-600" : "text-muted-foreground")}>{error ?? "Cargando…"}</p>;
}

export function Vacio({ texto }: { texto: string }) {
  return <p className="py-4 text-sm text-muted-foreground">{texto}</p>;
}
