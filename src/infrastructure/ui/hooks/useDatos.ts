"use client";
import { useCallback, useEffect, useState } from "react";
import { api } from "../lib/api";

export function useDatos<T>(url: string | null) {
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [cargando, setCargando] = useState(false);

  const recargar = useCallback(async () => {
    if (!url) return;
    setCargando(true);
    try {
      setData(await api<T>(url));
      setError(null);
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setCargando(false);
    }
  }, [url]);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- carga inicial de datos
    void recargar();
  }, [recargar]);

  return { data, error, cargando, recargar };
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
