"use client";
import { useState } from "react";
import type { CuentaVM } from "@/adapters/presenters/ClientePresenter";
import { CDT, TASAS_CDT } from "@/domain/CDT";
import { Campo, Mensaje, Selector } from "./comunes";
import { Button } from "./ui/button";
import { Input } from "./ui/input";
import { useAccion } from "../hooks/useDatos";
import { api } from "../lib/api";

const cop = (n: number) => new Intl.NumberFormat("es-CO", { style: "currency", currency: "COP", maximumFractionDigits: 0 }).format(n);

/** UC-004 Constituir CDT con simulación del interés a plazo. */
export function FormularioCDT({ clienteId, cuentas, permitirEfectivo, alCrear }: { clienteId: string; cuentas: CuentaVM[]; permitirEfectivo: boolean; alCrear: () => void }) {
  const [monto, setMonto] = useState("5000000");
  const [plazo, setPlazo] = useState("360");
  const [origen, setOrigen] = useState(cuentas[0]?.id ?? (permitirEfectivo ? "" : ""));
  const { mensaje, enviando, ejecutar } = useAccion();
  const m = Number(monto) || 0;
  const tasa = TASAS_CDT.find((t) => t.plazoDias === Number(plazo))?.tasaEA ?? 0;
  const interes = m > 0 ? CDT.calcularInteres(m, tasa, Number(plazo)) : 0;

  const enviar = async () => {
    const r = await ejecutar(
      () => api<{ numero: string; valorVencimientoTexto: string }>("/api/cdts", { body: { clienteId, monto: m, plazoDias: Number(plazo), cuentaOrigenId: origen || undefined } }),
      (r) => `CDT ${r.numero} constituido. Valor al vencimiento: ${r.valorVencimientoTexto}`,
    );
    if (r) alCrear();
  };

  const opcionesOrigen = [
    ...cuentas.map((c) => ({ valor: c.id, texto: `Débito a ${c.tipoTexto} ${c.numero} (${c.saldoTexto})` })),
    ...(permitirEfectivo ? [{ valor: "", texto: "Efectivo en oficina" }] : []),
  ];

  return (
    <div className="flex flex-col gap-3">
      <div className="grid grid-cols-2 gap-3">
        <Campo etiqueta="Monto (COP)" ayuda="Mínimo $1.000.000"><Input type="number" value={monto} onChange={(e) => setMonto(e.target.value)} /></Campo>
        <Campo etiqueta="Plazo">
          <Selector value={plazo} onChange={setPlazo} opciones={TASAS_CDT.map((t) => ({ valor: String(t.plazoDias), texto: `${t.plazoDias} días · ${(t.tasaEA * 100).toFixed(1)}% EA` }))} />
        </Campo>
      </div>
      <Campo etiqueta="Origen de los fondos"><Selector value={origen} onChange={setOrigen} opciones={opcionesOrigen} /></Campo>
      <p className="rounded-lg bg-muted px-3 py-2 text-sm">Interés estimado: <strong className="tabular-nums">{cop(interes)}</strong> · al vencimiento: <strong className="tabular-nums">{cop(m + interes)}</strong></p>
      <Button onClick={enviar} disabled={enviando || opcionesOrigen.length === 0}>Constituir CDT</Button>
      <Mensaje mensaje={mensaje} />
    </div>
  );
}
