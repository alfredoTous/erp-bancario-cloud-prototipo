"use client";
import { useState } from "react";
import type { ClienteVM, CuentaVM } from "@/adapters/presenters/ClientePresenter";
import { Estado, Vacio } from "./comunes";
import { Input } from "./ui/input";
import { useDatos } from "../hooks/useDatos";

type ClienteConCuentas = ClienteVM & { cuentas: CuentaVM[] };

export function BuscadorCliente({ seleccionado, alSeleccionar, version = 0 }: { seleccionado: string | null; alSeleccionar: (id: string) => void; version?: number }) {
  const [q, setQ] = useState("");
  const { data } = useDatos<ClienteConCuentas[]>(`/api/clientes?v=${version}`);
  const filtrados = (data ?? []).filter((c) => !q || `${c.nombre} ${c.documento} ${c.id} ${c.ciudad}`.toLowerCase().includes(q.toLowerCase()));
  return (
    <div className="flex flex-col gap-2">
      <Input placeholder="Buscar por nombre, documento o ciudad…" value={q} onChange={(e) => setQ(e.target.value)} />
      <div className="max-h-96 overflow-y-auto rounded-lg border">
        {filtrados.length === 0 && <div className="px-3"><Vacio texto={data ? "Sin resultados" : "Cargando…"} /></div>}
        {filtrados.map((c) => (
          <button
            key={c.id}
            onClick={() => alSeleccionar(c.id)}
            className={`flex w-full items-center justify-between gap-2 border-b px-3 py-2 text-left text-sm last:border-b-0 hover:bg-muted ${seleccionado === c.id ? "bg-muted" : ""}`}
          >
            <span>
              <span className="block font-medium">{c.nombre}</span>
              <span className="block text-xs text-muted-foreground">{c.documento} · {c.ciudad} · {c.cuentas.length} cuenta(s)</span>
            </span>
            <Estado valor={c.kycEstado} texto={`KYC ${c.kycRiesgo}`} />
          </button>
        ))}
      </div>
    </div>
  );
}
