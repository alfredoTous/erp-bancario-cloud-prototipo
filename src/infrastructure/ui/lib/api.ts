import type { TrazaOperacion } from "../../api/manejador";

export const EVENTO_TRAZA = "erp:traza";
export const EVENTO_CAMBIO = "erp:cambio";

export interface DetalleTraza {
  ok: boolean;
  metodo: string;
  url: string;
  mensaje?: string;
  traza: TrazaOperacion;
}

/** Cliente HTTP del front: todas las pantallas pasan por el API Gateway. */
export async function api<T>(url: string, opciones: { method?: string; body?: unknown } = {}): Promise<T> {
  const method = opciones.method ?? (opciones.body ? "POST" : "GET");
  const res = await fetch(url, {
    method,
    headers: opciones.body ? { "Content-Type": "application/json" } : undefined,
    body: opciones.body ? JSON.stringify(opciones.body) : undefined,
    cache: "no-store",
  });
  const json = (await res.json().catch(() => ({ ok: false, error: `Error HTTP ${res.status}` }))) as { ok: boolean; data?: T; error?: string; traza?: TrazaOperacion };
  if (typeof window !== "undefined" && method !== "GET") {
    // Comprobante de la operación (registrada → validada → contabilizada → auditada → evento) y refresco global.
    if (json.traza) window.dispatchEvent(new CustomEvent<DetalleTraza>(EVENTO_TRAZA, { detail: { ok: json.ok, metodo: method, url, mensaje: json.error, traza: json.traza } }));
    if (json.ok) window.dispatchEvent(new CustomEvent(EVENTO_CAMBIO));
  }
  if (!json.ok) throw new Error(json.error ?? `Error HTTP ${res.status}`);
  return json.data as T;
}

/** Descarga un CSV (separador ; para Excel en español) desde el navegador. */
export function descargarCSV(nombre: string, columnas: string[], filas: (string | number | null | undefined)[][]) {
  const esc = (v: string | number | null | undefined) => {
    const s = v === null || v === undefined ? "" : String(v);
    return /[;"\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  const contenido = "﻿" + [columnas, ...filas].map((f) => f.map(esc).join(";")).join("\n");
  const url = URL.createObjectURL(new Blob([contenido], { type: "text/csv;charset=utf-8" }));
  const a = document.createElement("a");
  a.href = url;
  a.download = nombre.endsWith(".csv") ? nombre : `${nombre}.csv`;
  a.click();
  URL.revokeObjectURL(url);
}

export const cop = (n: number) => new Intl.NumberFormat("es-CO", { style: "currency", currency: "COP", maximumFractionDigits: 0 }).format(n);
export const copCompacto = (n: number) => new Intl.NumberFormat("es-CO", { style: "currency", currency: "COP", maximumFractionDigits: 1, notation: "compact" }).format(n);
