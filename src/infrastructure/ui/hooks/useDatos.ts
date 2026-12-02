"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { api, EVENTO_CAMBIO } from "../lib/api";

/**
 * Carga datos del API. Se refresca solo: al ocurrir cualquier operación en la app (evento global)
 * y, opcionalmente, cada `intervaloMs` mientras la pestaña está visible (monitoreo en vivo).
 */
export function useDatos<T>(url: string | null, opciones: { intervaloMs?: number } = {}) {
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [cargando, setCargando] = useState(false);
  const [actualizado, setActualizado] = useState<Date | null>(null);
  const urlRef = useRef(url);
  useEffect(() => {
    urlRef.current = url;
  }, [url]);

  const recargar = useCallback(async () => {
    const actual = urlRef.current;
    if (!actual) return;
    setCargando(true);
    try {
      const d = await api<T>(actual);
      if (urlRef.current === actual) {
        setData(d);
        setError(null);
        setActualizado(new Date());
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setCargando(false);
    }
  }, []);

  useEffect(() => {
    void recargar();
  }, [url, recargar]);

  useEffect(() => {
    const alCambiar = () => void recargar();
    window.addEventListener(EVENTO_CAMBIO, alCambiar);
    let id: ReturnType<typeof setInterval> | undefined;
    if (opciones.intervaloMs) {
      id = setInterval(() => {
        if (document.visibilityState === "visible") void recargar();
      }, opciones.intervaloMs);
    }
    return () => {
      window.removeEventListener(EVENTO_CAMBIO, alCambiar);
      if (id) clearInterval(id);
    };
  }, [recargar, opciones.intervaloMs]);

  return { data, error, cargando, recargar, actualizado };
}

/** Ejecuta una acción (POST) mostrando mensaje de éxito o error. */
export function useAccion() {
  const [mensaje, setMensaje] = useState<{ tipo: "ok" | "error"; texto: string } | null>(null);
  const [enviando, setEnviando] = useState(false);

  const ejecutar = useCallback(async <T,>(fn: () => Promise<T>, exito: (r: T) => string): Promise<T | null> => {
    setEnviando(true);
    setMensaje(null);
    try {
      const r = await fn();
      setMensaje({ tipo: "ok", texto: exito(r) });
      return r;
    } catch (e) {
      setMensaje({ tipo: "error", texto: e instanceof Error ? e.message : String(e) });
      return null;
    } finally {
      setEnviando(false);
    }
  }, []);

  return { mensaje, enviando, ejecutar, limpiar: () => setMensaje(null) };
}
