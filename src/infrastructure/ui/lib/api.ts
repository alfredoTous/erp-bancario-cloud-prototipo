/** Cliente HTTP del front: todas las pantallas pasan por el API Gateway. */
export async function api<T>(url: string, opciones: { method?: string; body?: unknown } = {}): Promise<T> {
  const res = await fetch(url, {
    method: opciones.method ?? (opciones.body ? "POST" : "GET"),
    headers: opciones.body ? { "Content-Type": "application/json" } : undefined,
    body: opciones.body ? JSON.stringify(opciones.body) : undefined,
    cache: "no-store",
  });
  const json = (await res.json().catch(() => ({ ok: false, error: `Error HTTP ${res.status}` }))) as { ok: boolean; data?: T; error?: string };
  if (!json.ok) throw new Error(json.error ?? `Error HTTP ${res.status}`);
  return json.data as T;
}
