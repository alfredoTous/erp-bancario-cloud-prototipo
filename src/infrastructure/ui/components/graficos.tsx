"use client";
import { useState } from "react";
import { cn } from "../lib/utils";

/** Paleta categórica (definida como tokens en globals.css, con variante oscura). */
export const COLORES = ["var(--chart-1)", "var(--chart-2)", "var(--chart-3)", "var(--chart-4)", "var(--chart-5)"];

export interface Dato {
  etiqueta: string;
  valor: number;
  color?: string;
  detalle?: string;
}

/** Barras horizontales con etiqueta y valor (ideal para rankings y distribución). */
export function BarrasH({ datos, formato = (n) => n.toLocaleString("es-CO"), alto = "h-2.5" }: { datos: Dato[]; formato?: (n: number) => string; alto?: string }) {
  const max = Math.max(1, ...datos.map((d) => Math.abs(d.valor)));
  return (
    <ul className="flex flex-col gap-2.5">
      {datos.map((d, i) => (
        <li key={d.etiqueta} className="grid grid-cols-[minmax(6rem,9rem)_1fr_auto] items-center gap-3 text-sm" title={d.detalle}>
          <span className="truncate text-muted-foreground">{d.etiqueta}</span>
          <span className={cn("overflow-hidden rounded-full bg-muted", alto)}>
            <span className={cn("block rounded-full transition-all duration-700", alto)} style={{ width: `${(Math.abs(d.valor) / max) * 100}%`, background: d.color ?? COLORES[i % COLORES.length] }} />
          </span>
          <span className="tabular-nums">{formato(d.valor)}</span>
        </li>
      ))}
    </ul>
  );
}

/** Columnas verticales con tooltip nativo. */
export function Columnas({ datos, formato = (n) => n.toLocaleString("es-CO"), alto = 160 }: { datos: Dato[]; formato?: (n: number) => string; alto?: number }) {
  const max = Math.max(1, ...datos.map((d) => d.valor));
  return (
    <div className="flex items-end gap-1 overflow-x-auto pb-1" style={{ height: alto + 40 }}>
      {datos.map((d, i) => (
        <div key={`${d.etiqueta}-${i}`} className="group flex min-w-7 flex-1 flex-col items-center gap-1" title={`${d.etiqueta}: ${formato(d.valor)}`}>
          <span className="text-[10px] tabular-nums text-muted-foreground opacity-0 transition-opacity group-hover:opacity-100">{formato(d.valor)}</span>
          <span className="w-full rounded-t-md transition-all duration-700" style={{ height: Math.max(2, (d.valor / max) * alto), background: d.color ?? COLORES[0] }} />
          <span className="max-w-full truncate text-[10px] text-muted-foreground">{d.etiqueta}</span>
        </div>
      ))}
    </div>
  );
}

/** Dona con leyenda; muestra el total al centro. */
export function Dona({ datos, formato = (n) => n.toLocaleString("es-CO"), titulo = "Total" }: { datos: Dato[]; formato?: (n: number) => string; titulo?: string }) {
  const [activo, setActivo] = useState<number | null>(null);
  const total = datos.reduce((s, d) => s + Math.max(0, d.valor), 0);
  const R = 42;
  const C = 2 * Math.PI * R;
  let acumulado = 0;
  const visible = activo !== null ? datos[activo] : null;
  return (
    <div className="@container">
    <div className="flex flex-col items-center gap-4 @md:flex-row">
      <svg viewBox="0 0 120 120" className="size-36 shrink-0 -rotate-90" role="img" aria-label={titulo}>
        <circle cx="60" cy="60" r={R} fill="none" stroke="var(--muted)" strokeWidth="16" />
        {total > 0 && datos.map((d, i) => {
          const largo = (Math.max(0, d.valor) / total) * C;
          const el = (
            <circle key={d.etiqueta} cx="60" cy="60" r={R} fill="none" stroke={d.color ?? COLORES[i % COLORES.length]} strokeWidth={activo === i ? 20 : 16}
              strokeDasharray={`${largo} ${C - largo}`} strokeDashoffset={-acumulado} className="cursor-pointer transition-all duration-500"
              onMouseEnter={() => setActivo(i)} onMouseLeave={() => setActivo(null)} />
          );
          acumulado += largo;
          return el;
        })}
        <g className="rotate-90" style={{ transformOrigin: "60px 60px" }}>
          <text x="60" y="56" textAnchor="middle" className="fill-muted-foreground text-[8px]">{visible ? visible.etiqueta : titulo}</text>
          <text x="60" y="70" textAnchor="middle" className="fill-foreground text-[11px] font-semibold">{formato(visible ? visible.valor : total)}</text>
        </g>
      </svg>
      <ul className="flex w-full flex-col gap-1.5 text-sm">
        {datos.map((d, i) => (
          <li key={d.etiqueta} className={cn("flex items-center justify-between gap-3 rounded-md px-2 py-0.5", activo === i && "bg-muted")} onMouseEnter={() => setActivo(i)} onMouseLeave={() => setActivo(null)}>
            <span className="flex items-center gap-2"><span className="size-2.5 rounded-full" style={{ background: d.color ?? COLORES[i % COLORES.length] }} />{d.etiqueta}</span>
            <span className="tabular-nums text-muted-foreground">{formato(d.valor)}{total > 0 ? ` · ${((Math.max(0, d.valor) / total) * 100).toFixed(0)}%` : ""}</span>
          </li>
        ))}
      </ul>
    </div>
    </div>
  );
}

/** Línea (con área) y tramo de pronóstico punteado opcional. */
export function Linea({ historico, pronostico = [], formato = (n) => n.toLocaleString("es-CO"), alto = 180, color = COLORES[0] }: { historico: Dato[]; pronostico?: Dato[]; formato?: (n: number) => string; alto?: number; color?: string }) {
  const [hover, setHover] = useState<number | null>(null);
  const todos = [...historico, ...pronostico];
  if (todos.length === 0) return null;
  const W = 600;
  const H = alto;
  const pad = 24;
  const max = Math.max(1, ...todos.map((d) => d.valor));
  const min = Math.min(0, ...todos.map((d) => d.valor));
  const x = (i: number) => pad + (i * (W - pad * 2)) / Math.max(1, todos.length - 1);
  const y = (v: number) => H - pad - ((v - min) / (max - min || 1)) * (H - pad * 2);
  const ruta = (ds: Dato[], desde: number) => ds.map((d, i) => `${i === 0 ? "M" : "L"}${x(desde + i).toFixed(1)},${y(d.valor).toFixed(1)}`).join(" ");
  const area = historico.length > 1 ? `${ruta(historico, 0)} L${x(historico.length - 1)},${H - pad} L${x(0)},${H - pad} Z` : "";
  const enlace = pronostico.length && historico.length ? [historico[historico.length - 1], ...pronostico] : [];
  const h = hover !== null ? todos[hover] : null;
  return (
    <div className="relative">
      <svg viewBox={`0 0 ${W} ${H}`} className="w-full" preserveAspectRatio="none" style={{ height: alto }} onMouseLeave={() => setHover(null)}>
        {[0, 0.5, 1].map((t) => <line key={t} x1={pad} x2={W - pad} y1={pad + t * (H - pad * 2)} y2={pad + t * (H - pad * 2)} stroke="var(--border)" strokeDasharray="3 4" />)}
        {area && <path d={area} fill={color} opacity="0.12" />}
        <path d={ruta(historico, 0)} fill="none" stroke={color} strokeWidth="2.5" strokeLinejoin="round" />
        {enlace.length > 0 && <path d={ruta(enlace, historico.length - 1)} fill="none" stroke={color} strokeWidth="2.5" strokeDasharray="6 5" opacity="0.8" />}
        {todos.map((d, i) => (
          <g key={i} onMouseEnter={() => setHover(i)}>
            <rect x={x(i) - (W / todos.length) / 2} y={0} width={W / todos.length} height={H} fill="transparent" />
            {hover === i && <circle cx={x(i)} cy={y(d.valor)} r="5" fill={color} stroke="var(--background)" strokeWidth="2" />}
          </g>
        ))}
      </svg>
      <div className="flex justify-between px-1 text-[10px] text-muted-foreground">
        <span>{todos[0]?.etiqueta}</span>
        {pronostico.length > 0 && <span className="italic">— — pronóstico</span>}
        <span>{todos[todos.length - 1]?.etiqueta}</span>
      </div>
      {h && (
        <div className="pointer-events-none absolute top-1 right-2 rounded-md border bg-popover px-2 py-1 text-xs shadow-sm">
          <span className="text-muted-foreground">{h.etiqueta}{hover !== null && hover >= historico.length ? " (pronóstico)" : ""}: </span>
          <strong className="tabular-nums">{formato(h.valor)}</strong>
        </div>
      )}
    </div>
  );
}

/** Mini gráfico de tendencia para tarjetas KPI. */
export function Sparkline({ valores, color = COLORES[0] }: { valores: number[]; color?: string }) {
  if (valores.length < 2) return null;
  const max = Math.max(...valores);
  const min = Math.min(...valores);
  const pts = valores.map((v, i) => `${(i / (valores.length - 1)) * 100},${28 - ((v - min) / (max - min || 1)) * 26}`).join(" ");
  return (
    <svg viewBox="0 0 100 30" className="h-8 w-full" preserveAspectRatio="none">
      <polyline points={pts} fill="none" stroke={color} strokeWidth="2" vectorEffect="non-scaling-stroke" />
    </svg>
  );
}

/** Barra de progreso con umbral (ej. encaje, presupuesto, CPU). */
export function Medidor({ valor, max = 1, umbral, invertido = false, etiqueta }: { valor: number; max?: number; umbral?: number; invertido?: boolean; etiqueta?: string }) {
  const p = Math.max(0, Math.min(1, valor / (max || 1)));
  const malo = umbral !== undefined && (invertido ? valor < umbral : valor > umbral);
  return (
    <div className="flex flex-col gap-1">
      <div className="relative h-2 overflow-hidden rounded-full bg-muted">
        <div className={cn("h-full rounded-full transition-all duration-700", malo ? "bg-red-500" : p > 0.8 ? "bg-amber-500" : "bg-emerald-500")} style={{ width: `${p * 100}%` }} />
        {umbral !== undefined && <div className="absolute top-0 h-full w-0.5 bg-foreground/60" style={{ left: `${Math.min(1, umbral / (max || 1)) * 100}%` }} />}
      </div>
      {etiqueta && <span className="text-xs text-muted-foreground">{etiqueta}</span>}
    </div>
  );
}

/** Mapa de calor probabilidad x impacto (matriz de riesgo 5x5). */
export function MatrizRiesgo({ puntos }: { puntos: { probabilidad: number; impacto: number; id: string }[] }) {
  const color = (v: number) => (v >= 15 ? "bg-red-500/80" : v >= 10 ? "bg-orange-400/80" : v >= 5 ? "bg-amber-300/80" : "bg-emerald-300/80");
  return (
    <div className="flex gap-2">
      <div className="flex flex-col justify-between py-1 text-[10px] text-muted-foreground [writing-mode:vertical-rl] rotate-180">Probabilidad →</div>
      <div className="flex-1">
        <div className="grid grid-cols-5 gap-1">
          {[5, 4, 3, 2, 1].map((p) => [1, 2, 3, 4, 5].map((i) => {
            const aqui = puntos.filter((x) => x.probabilidad === p && x.impacto === i);
            return (
              <div key={`${p}-${i}`} className={cn("flex aspect-square items-center justify-center rounded-md text-xs font-semibold text-zinc-900", color(p * i))} title={aqui.map((x) => x.id).join(", ")}>
                {aqui.length > 0 ? aqui.length : ""}
              </div>
            );
          }))}
        </div>
        <p className="mt-1 text-center text-[10px] text-muted-foreground">Impacto →</p>
      </div>
    </div>
  );
}
