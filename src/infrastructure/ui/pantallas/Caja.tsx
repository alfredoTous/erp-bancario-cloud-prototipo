"use client";
import { useState } from "react";
import type { PosicionVM } from "@/adapters/presenters/ClientePresenter";
import type { ResultadoPagoVM } from "@/adapters/presenters/PagoPresenter";
import { BuscadorCliente } from "../components/BuscadorCliente";
import { Campo, Encabezado, Mensaje, Selector, Seccion, Vacio } from "../components/comunes";
import { Button } from "../components/ui/button";
import { Input } from "../components/ui/input";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "../components/ui/tabs";
import { useAccion, useDatos } from "../hooks/useDatos";
import { FormularioTransferencia } from "../components/OperacionesCliente";
import { api } from "../lib/api";

/** UC-010: caja para pagos de cuota, recaudos (consignaciones) y retiros. */
export function Caja() {
  const [clienteId, setClienteId] = useState<string | null>(null);
  const [recibos, setRecibos] = useState<ResultadoPagoVM[]>([]);
  const [version, setVersion] = useState(0);
  const { data: posicion, recargar } = useDatos<PosicionVM>(clienteId ? `/api/clientes/${clienteId}/posicion` : null);
  const alRegistrar = (r: ResultadoPagoVM) => {
    setRecibos((x) => [r, ...x].slice(0, 8));
    setVersion((v) => v + 1);
    void recargar();
  };

  return (
    <div>
      <Encabezado titulo="Caja" descripcion="Pagos de cuotas, recaudos y retiros. Cada operación se valida, contabiliza, evalúa en AML y audita." />
      <div className="grid gap-6 lg:grid-cols-[320px_1fr]">
        <Seccion titulo="Cliente"><BuscadorCliente seleccionado={clienteId} alSeleccionar={setClienteId} version={version} /></Seccion>
        <div className="flex flex-col gap-6">
          {!posicion || posicion.cliente.id !== clienteId ? <Seccion titulo="Operación"><Vacio texto="Seleccione un cliente para operar." /></Seccion> : (
            <Seccion titulo={posicion.cliente.nombre} descripcion={`${posicion.cliente.documento} · ${posicion.cliente.ciudad}`}>
              <div className="mb-4 grid gap-2 sm:grid-cols-2">
                {posicion.cuentas.map((c) => (
                  <div key={c.id} className="rounded-lg border p-3 text-sm">
                    <p className="text-muted-foreground">{c.tipoTexto} · {c.numero}</p>
                    <p className="text-lg font-semibold tabular-nums">{c.saldoTexto}</p>
                  </div>
                ))}
              </div>
              <Tabs defaultValue="recaudo">
                <TabsList>
                  <TabsTrigger value="recaudo">Recaudo</TabsTrigger>
                  <TabsTrigger value="retiro">Retiro</TabsTrigger>
                  <TabsTrigger value="cuota">Pago de cuota</TabsTrigger>
                  <TabsTrigger value="traslado">Traslado</TabsTrigger>
                </TabsList>
                <TabsContent value="traslado" className="pt-3 sm:max-w-md"><FormularioTransferencia key={posicion.movimientos[0]?.id} posicion={posicion} canal="OFICINA" /></TabsContent>
                <TabsContent value="recaudo" className="pt-3"><MovimientoCaja tipo="RECAUDO" posicion={posicion} alRegistrar={alRegistrar} /></TabsContent>
                <TabsContent value="retiro" className="pt-3"><MovimientoCaja tipo="RETIRO" posicion={posicion} alRegistrar={alRegistrar} /></TabsContent>
                <TabsContent value="cuota" className="pt-3"><PagoCuota posicion={posicion} alRegistrar={alRegistrar} permitirEfectivo /></TabsContent>
              </Tabs>
            </Seccion>
          )}
          <Seccion titulo="Comprobantes de la sesión">
            {recibos.length === 0 ? <Vacio texto="Aún no hay operaciones." /> : (
              <ul className="flex flex-col gap-2 text-sm">
                {recibos.map((r) => (
                  <li key={r.transaccionId} className="rounded-lg border p-3">
                    <div className="flex justify-between gap-2"><strong>{r.tipo}</strong><span className="tabular-nums">{r.montoTexto}</span></div>
                    <p className="text-muted-foreground">{r.descripcion}</p>
                    <p className="text-xs text-muted-foreground">{r.fecha} · {r.transaccionId} · asiento {r.asientoId}{r.saldoTexto ? ` · saldo ${r.saldoTexto}` : ""}</p>
                    {r.alertas > 0 && <p className="text-xs font-medium text-amber-700">⚠ {r.alertas} alerta(s) AML/fraude enviadas a Riesgos</p>}
                    {r.creditoCancelado && <p className="text-xs font-medium text-emerald-700">Crédito cancelado en su totalidad</p>}
                  </li>
                ))}
              </ul>
            )}
          </Seccion>
        </div>
      </div>
    </div>
  );
}

function MovimientoCaja({ tipo, posicion, alRegistrar }: { tipo: "RECAUDO" | "RETIRO"; posicion: PosicionVM; alRegistrar: (r: ResultadoPagoVM) => void }) {
  const [cuentaId, setCuentaId] = useState(posicion.cuentas[0]?.id ?? "");
  const [monto, setMonto] = useState("");
  const { mensaje, enviando, ejecutar } = useAccion();
  const enviar = async () => {
    const r = await ejecutar(() => api<ResultadoPagoVM>("/api/pagos", { body: { tipo, cuentaId, monto } }), (r) => `${r.tipo} registrado por ${r.montoTexto}`);
    if (r) { alRegistrar(r); setMonto(""); }
  };
  if (posicion.cuentas.length === 0) return <Vacio texto="El cliente no tiene cuentas." />;
  return (
    <div className="flex flex-col gap-3 sm:max-w-md">
      <Campo etiqueta="Cuenta"><Selector value={cuentaId} onChange={setCuentaId} opciones={posicion.cuentas.map((c) => ({ valor: c.id, texto: `${c.tipoTexto} ${c.numero} (${c.saldoTexto})` }))} /></Campo>
      <Campo etiqueta="Monto (COP)" ayuda="Montos > $10.000.000 generan alerta AML"><Input type="number" value={monto} onChange={(e) => setMonto(e.target.value)} /></Campo>
      <Button onClick={enviar} disabled={enviando || !monto}>{tipo === "RECAUDO" ? "Registrar recaudo" : "Registrar retiro"}</Button>
      <Mensaje mensaje={mensaje} />
    </div>
  );
}

/** Pago de la siguiente cuota (reutilizado en el portal cliente). */
export function PagoCuota({ posicion, alRegistrar, permitirEfectivo = false, canal }: { posicion: PosicionVM; alRegistrar: (r: ResultadoPagoVM) => void; permitirEfectivo?: boolean; canal?: "WEB" | "MOVIL" }) {
  const activos = posicion.creditos.filter((c) => c.estado === "DESEMBOLSADO");
  const [creditoId, setCreditoId] = useState(activos[0]?.id ?? "");
  const [origen, setOrigen] = useState(permitirEfectivo ? "EFECTIVO" : "CUENTA");
  const [cuentaId, setCuentaId] = useState(posicion.cuentas[0]?.id ?? "");
  const { mensaje, enviando, ejecutar } = useAccion();
  const credito = activos.find((c) => c.id === creditoId);
  if (activos.length === 0) return <Vacio texto="No hay créditos con cuotas pendientes." />;
  const enviar = async () => {
    const r = await ejecutar(() => api<ResultadoPagoVM>("/api/pagos", { body: { tipo: "PAGO_CUOTA", creditoId, origen, cuentaId, canal } }), (r) => `Cuota pagada: ${r.montoTexto}`);
    if (r) alRegistrar(r);
  };
  return (
    <div className="flex flex-col gap-3 sm:max-w-md">
      <Campo etiqueta="Crédito"><Selector value={creditoId} onChange={setCreditoId} opciones={activos.map((c) => ({ valor: c.id, texto: `${c.id} · ${c.tipoTexto} · saldo ${c.saldoCapitalTexto}` }))} /></Campo>
      {credito?.proximaCuota && (
        <p className="rounded-lg bg-muted px-3 py-2 text-sm">Próxima cuota #{credito.proximaCuota.numero}: <strong className="tabular-nums">{credito.proximaCuota.valorTexto}</strong> · vence {credito.proximaCuota.vence} {credito.proximaCuota.estado === "VENCIDA" && <span className="font-medium text-red-600">(VENCIDA)</span>}</p>
      )}
      {permitirEfectivo && (
        <Campo etiqueta="Medio de pago"><Selector value={origen} onChange={setOrigen} opciones={[{ valor: "EFECTIVO", texto: "Efectivo en caja" }, { valor: "CUENTA", texto: "Débito a cuenta" }]} /></Campo>
      )}
      {origen === "CUENTA" && (
        <Campo etiqueta="Cuenta a debitar"><Selector value={cuentaId} onChange={setCuentaId} opciones={posicion.cuentas.map((c) => ({ valor: c.id, texto: `${c.tipoTexto} ${c.numero} (${c.saldoTexto})` }))} /></Campo>
      )}
      <Button onClick={enviar} disabled={enviando}>Pagar cuota</Button>
      <Mensaje mensaje={mensaje} />
    </div>
  );
}
