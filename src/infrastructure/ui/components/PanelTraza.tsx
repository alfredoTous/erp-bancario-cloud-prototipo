"use client";
import { useEffect, useState } from "react";
import { CheckCircle2, ChevronDown, ChevronUp, CircleX, Database, FileCheck2, Radio, ShieldCheck, X } from "lucide-react";
import { DetalleTraza, EVENTO_TRAZA, cop } from "../lib/api";
import { cn } from "../lib/utils";

/**
 * Comprobante de operación: muestra, para cada comando, lo que quedó en cada sistema —
 * registrada (Core/ERP), validada (Riesgos/AML), contabilizada (asientos), auditada (hash) y evento publicado.
 */
export function PanelTraza() {
  const [trazas, setTrazas] = useState<(DetalleTraza & { id: number })[]>([]);
  const [expandido, setExpandido] = useState<number | null>(null);

  useEffect(() => {
    const alRecibir = (e: Event) => {
      const d = (e as CustomEvent<DetalleTraza>).detail;
      const id = Date.now();
      setTrazas((t) => [{ ...d, id }, ...t].slice(0, 3));
      setExpandido(id);
      setTimeout(() => setTrazas((t) => t.filter((x) => x.id !== id)), 14000);
    };
    window.addEventListener(EVENTO_TRAZA, alRecibir);
    return () => window.removeEventListener(EVENTO_TRAZA, alRecibir);
  }, []);

  if (trazas.length === 0) return null;
  return (
    <div className="fixed right-3 bottom-3 z-50 flex w-[min(26rem,calc(100vw-1.5rem))] flex-col gap-2">
      {trazas.map((t) => {
        const abierto = expandido === t.id;
        const tr = t.traza;
        const operacion = tr.auditoria.at(-1)?.operacion ?? `${t.metodo} ${t.url}`;
        const pasos = [
          { icono: <Database />, titulo: "Registrada", ok: t.ok, detalle: t.ok ? `Core Banking · ${tr.erp.length} comprobante(s) ERP ${tr.erp.map((e) => e.comprobante).join(", ")}` : "No se modificó el Core (operación rechazada)" },
          { icono: <ShieldCheck />, titulo: "Validada", ok: t.ok, detalle: t.ok ? (tr.alertas.length ? `Riesgos/AML: ${tr.alertas.length} alerta(s) ${tr.alertas.map((a) => a.tipo).join(", ")}` : "Reglas de dominio y AML sin alertas") : (t.mensaje ?? "Regla de negocio incumplida") },
          { icono: <FileCheck2 />, titulo: "Contabilizada", ok: tr.asientos.length > 0, neutro: t.ok && tr.asientos.length === 0, detalle: tr.asientos.length ? tr.asientos.map((a) => `${a.id} (${cop(a.total)})`).join(" · ") : "Sin movimiento económico: no requiere asiento" },
          { icono: <CheckCircle2 />, titulo: "Auditada", ok: tr.auditoria.length > 0, detalle: tr.auditoria.map((a) => `${a.id} ${a.resultado} · hash ${a.hash}…`).join(" · ") || "—" },
          { icono: <Radio />, titulo: "Evento publicado", ok: tr.eventos.length > 0, neutro: tr.eventos.length === 0, detalle: tr.eventos.map((e) => `${e.topico}#${e.offset} → ${e.suscriptores.length} suscriptores`).join(" · ") || "Sin evento" },
        ];
        return (
          <div key={t.id} className={cn("overflow-hidden rounded-xl border bg-popover text-popover-foreground shadow-lg ring-1 animate-in slide-in-from-bottom-4 fade-in", t.ok ? "ring-emerald-500/30" : "ring-red-500/40")}>
            <div className="flex items-center gap-2 px-3 py-2">
              {t.ok ? <CheckCircle2 className="size-4 shrink-0 text-emerald-600" /> : <CircleX className="size-4 shrink-0 text-red-600" />}
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-medium">{t.ok ? "Operación completada" : "Operación rechazada y auditada"}</p>
                <p className="truncate text-xs text-muted-foreground">{operacion} · {tr.servicio} · {tr.duracionMs} ms · {tr.traceId}</p>
              </div>
              <button className="rounded p-1 hover:bg-muted" onClick={() => setExpandido(abierto ? null : t.id)} aria-label="Detalle">{abierto ? <ChevronDown className="size-4" /> : <ChevronUp className="size-4" />}</button>
              <button className="rounded p-1 hover:bg-muted" onClick={() => setTrazas((x) => x.filter((y) => y.id !== t.id))} aria-label="Cerrar"><X className="size-4" /></button>
            </div>
            {abierto && (
              <ol className="flex flex-col gap-1.5 border-t px-3 py-2">
                {pasos.map((p, i) => (
                  <li key={p.titulo} className="flex gap-2 text-xs" style={{ animationDelay: `${i * 80}ms` }}>
                    <span className={cn("mt-0.5 [&_svg]:size-3.5", p.neutro ? "text-muted-foreground" : p.ok ? "text-emerald-600" : "text-red-600")}>{p.icono}</span>
                    <span className="min-w-0">
                      <span className="font-medium">{i + 1}. {p.titulo}</span>
                      <span className="block break-words text-muted-foreground">{p.detalle}</span>
                    </span>
                  </li>
                ))}
                {tr.notificaciones > 0 && <li className="pl-5 text-xs text-muted-foreground">✉ {tr.notificaciones} notificación(es) enviada(s) al cliente por el servicio cloud</li>}
              </ol>
            )}
          </div>
        );
      })}
    </div>
  );
}
