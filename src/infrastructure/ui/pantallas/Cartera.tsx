"use client";
import { useState } from "react";
import { AlertTriangle, Download, Landmark, PiggyBank, TrendingDown } from "lucide-react";
import { Rol } from "@/domain/Usuario";
import { Campo, Cargando, Encabezado, Estado, Kpi, Mensaje, Selector, Seccion, UC, Vacio } from "../components/comunes";
import { BarrasH, Dona } from "../components/graficos";
import { Button } from "../components/ui/button";
import { Input } from "../components/ui/input";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "../components/ui/table";
import { useAccion, useDatos } from "../hooks/useDatos";
import { api, copCompacto, descargarCSV } from "../lib/api";

interface ItemVM {
  creditoId: string; tipo: string; cliente: string; documento: string; telefono: string; ciudad: string; saldoTexto: string; vencidoTexto: string; diasMora: number;
  calificacion: string; banda: string; provisionTexto: string; estrategia: string; gestiones: number; cuotaTexto: string; ultimaGestion: string | null;
}
interface CarteraVM {
  totalCarteraTexto: string; carteraVencidaTexto: string; indicadorMoraTexto: string; indicadorMora: number; provisionRequeridaTexto: string; provisionConstituidaTexto: string;
  brechaProvision: number; brechaProvisionTexto: string;
  porCalificacion: { calificacion: string; descripcion: string; creditos: number; saldo: number; saldoTexto: string; provisionTexto: string }[];
  porBanda: { banda: string; creditos: number; saldo: number }[];
  porTipo: { tipo: string; saldo: number }[];
  porCiudad: { ciudad: string; saldo: number }[];
  items: ItemVM[];
}
interface GestionVM { id: string; tipo: string; resultado: string; observacion: string; fecha: string; usuario: string; diasMora: number; compromiso: string | null }

const COLOR_CALIF: Record<string, string> = { A: "oklch(0.7 0.15 150)", B: "oklch(0.78 0.15 120)", C: "oklch(0.8 0.15 80)", D: "oklch(0.7 0.17 50)", E: "oklch(0.6 0.2 25)" };

/** UC-011 Gestionar cartera y cobranza. */
export function Cartera({ rol }: { rol: Rol }) {
  const { data, error } = useDatos<CarteraVM>("/api/cartera");
  const [filtro, setFiltro] = useState("TODAS");
  const [sel, setSel] = useState<string | null>(null);
  const { mensaje, enviando, ejecutar } = useAccion();
  if (!data) return <Cargando error={error} />;
  const items = data.items.filter((i) => filtro === "TODAS" || (filtro === "MORA" ? i.diasMora > 0 : i.calificacion === filtro));
  const item = data.items.find((i) => i.creditoId === sel);
  const puedeProvisionar = rol === "ANALISTA_CARTERA" || rol === "DIRECTOR_FINANCIERO";
  const puedeGestionar = rol === "ANALISTA_CARTERA" || rol === "GERENTE_OFICINA";

  return (
    <div>
      <Encabezado
        titulo="Cartera y cobranza"
        descripcion="Edad de mora, calificación A–E, provisiones y estrategia de cobro por crédito"
        acciones={<div className="flex items-center gap-2"><UC id="UC-011" /><Button variant="outline" onClick={() => descargarCSV("cartera", ["Crédito", "Cliente", "Documento", "Ciudad", "Modalidad", "Saldo", "Días mora", "Calificación", "Provisión"], data.items.map((i) => [i.creditoId, i.cliente, i.documento, i.ciudad, i.tipo, i.saldoTexto, i.diasMora, i.calificacion, i.provisionTexto]))}><Download /> CSV</Button></div>}
      />
      <div className="mb-6 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Kpi titulo="Cartera bruta" valor={<span className="text-xl">{data.totalCarteraTexto}</span>} icono={<Landmark />} detalle={`${data.items.length} créditos vigentes`} />
        <Kpi titulo="Cartera vencida (> 30 d)" valor={<span className="text-xl">{data.carteraVencidaTexto}</span>} icono={<TrendingDown />} tono={data.indicadorMora > 0.05 ? "peligro" : "ok"} />
        <Kpi titulo="Indicador de mora" valor={data.indicadorMoraTexto} icono={<AlertTriangle />} tono={data.indicadorMora > 0.05 ? "peligro" : data.indicadorMora > 0.03 ? "alerta" : "ok"} detalle="Vencida / total (meta < 5 %)" />
        <Kpi titulo="Provisión" valor={<span className="text-xl">{data.provisionConstituidaTexto}</span>} icono={<PiggyBank />} tono={Math.abs(data.brechaProvision) > 1 ? "alerta" : "ok"} detalle={`Requerida ${data.provisionRequeridaTexto}`}>
          {puedeProvisionar && Math.abs(data.brechaProvision) > 1 && (
            <Button size="xs" className="mt-2" disabled={enviando} onClick={() => ejecutar(() => api<{ ajusteTexto: string }>("/api/cartera/provisiones", { body: {} }), (r) => `Provisión ajustada en ${r.ajusteTexto}`)}>Ajustar {data.brechaProvisionTexto}</Button>
          )}
        </Kpi>
      </div>
      <Mensaje mensaje={mensaje} />
      <div className="mt-4 mb-6 grid gap-6 lg:grid-cols-3">
        <Seccion titulo="Saldo por calificación">
          <Dona formato={copCompacto} titulo="Cartera" datos={data.porCalificacion.filter((c) => c.saldo > 0).map((c) => ({ etiqueta: `${c.calificacion} · ${c.descripcion}`, valor: c.saldo, color: COLOR_CALIF[c.calificacion] }))} />
        </Seccion>
        <Seccion titulo="Edad de la cartera (aging)">
          <BarrasH formato={copCompacto} datos={data.porBanda.map((b, i) => ({ etiqueta: `${b.banda} (${b.creditos})`, valor: b.saldo, color: ["oklch(0.7 0.15 150)", "oklch(0.78 0.15 120)", "oklch(0.8 0.15 80)", "oklch(0.75 0.16 60)", "oklch(0.7 0.17 45)", "oklch(0.6 0.2 25)"][i] }))} />
        </Seccion>
        <Seccion titulo="Concentración">
          <p className="mb-2 text-xs font-medium text-muted-foreground">Por modalidad</p>
          <BarrasH formato={copCompacto} datos={data.porTipo.map((t) => ({ etiqueta: t.tipo, valor: t.saldo }))} />
          <p className="mt-4 mb-2 text-xs font-medium text-muted-foreground">Por ciudad</p>
          <BarrasH formato={copCompacto} datos={data.porCiudad.map((t) => ({ etiqueta: t.ciudad, valor: t.saldo }))} />
        </Seccion>
      </div>
      <div className="grid gap-6 xl:grid-cols-[1.5fr_1fr]">
        <Seccion titulo="Créditos vigentes" accion={
          <div className="flex flex-wrap gap-1">{["TODAS", "MORA", "A", "B", "C", "D", "E"].map((f) => <Button key={f} size="xs" variant={filtro === f ? "default" : "outline"} onClick={() => setFiltro(f)}>{f === "TODAS" ? "Todas" : f === "MORA" ? "En mora" : f}</Button>)}</div>
        }>
          <div className="overflow-x-auto">
            <Table>
              <TableHeader><TableRow><TableHead>Crédito / cliente</TableHead><TableHead className="text-right">Saldo</TableHead><TableHead className="text-right">Mora</TableHead><TableHead>Calif.</TableHead><TableHead>Gestiones</TableHead></TableRow></TableHeader>
              <TableBody>
                {items.map((i) => (
                  <TableRow key={i.creditoId} onClick={() => setSel(i.creditoId)} className={`cursor-pointer ${sel === i.creditoId ? "bg-muted" : ""}`}>
                    <TableCell><div className="font-medium">{i.cliente}</div><div className="text-xs text-muted-foreground">{i.creditoId} · {i.tipo} · {i.ciudad}</div></TableCell>
                    <TableCell className="text-right tabular-nums">{i.saldoTexto}</TableCell>
                    <TableCell className={`text-right tabular-nums ${i.diasMora > 30 ? "font-semibold text-red-600" : ""}`}>{i.diasMora} d</TableCell>
                    <TableCell><Estado valor={i.calificacion} /></TableCell>
                    <TableCell className="text-xs">{i.gestiones}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        </Seccion>
        {item ? <PanelCobranza key={item.creditoId} item={item} puedeGestionar={puedeGestionar} /> : <Seccion titulo="Gestión de cobranza"><Vacio texto="Seleccione un crédito para ver su estrategia y registrar gestiones." /></Seccion>}
      </div>
    </div>
  );
}

function PanelCobranza({ item, puedeGestionar }: { item: ItemVM; puedeGestionar: boolean }) {
  const { data: gestiones } = useDatos<GestionVM[]>(`/api/cartera/${item.creditoId}/gestiones`);
  const [f, setF] = useState({ tipo: "LLAMADA", resultado: "CONTACTADO", observacion: "", fechaCompromiso: "", valorCompromiso: "" });
  const { mensaje, enviando, ejecutar } = useAccion();
  const requiereCompromiso = f.resultado === "PROMESA_PAGO" || f.resultado === "ACUERDO_FIRMADO";
  const set = (k: keyof typeof f) => (v: string) => setF((x) => ({ ...x, [k]: v }));
  return (
    <Seccion titulo={item.cliente} descripcion={`${item.creditoId} · ${item.tipo} · tel. ${item.telefono}`} accion={<Estado valor={item.calificacion} texto={`Calificación ${item.calificacion}`} />}>
      <div className="mb-4 grid grid-cols-2 gap-2 text-sm">
        <div className="rounded-lg bg-muted p-2"><p className="text-xs text-muted-foreground">Días de mora</p><p className="text-lg font-semibold">{item.diasMora}</p></div>
        <div className="rounded-lg bg-muted p-2"><p className="text-xs text-muted-foreground">Valor vencido</p><p className="text-lg font-semibold tabular-nums">{item.vencidoTexto}</p></div>
        <div className="rounded-lg bg-muted p-2"><p className="text-xs text-muted-foreground">Saldo capital</p><p className="font-semibold tabular-nums">{item.saldoTexto}</p></div>
        <div className="rounded-lg bg-muted p-2"><p className="text-xs text-muted-foreground">Provisión</p><p className="font-semibold tabular-nums">{item.provisionTexto}</p></div>
      </div>
      <p className="mb-4 rounded-lg border border-dashed px-3 py-2 text-sm"><strong>Estrategia sugerida:</strong> {item.estrategia}</p>
      {puedeGestionar && item.diasMora >= 0 && (
        <div className="mb-4 flex flex-col gap-2 rounded-lg border p-3">
          <p className="text-sm font-medium">Registrar gestión</p>
          <div className="grid grid-cols-2 gap-2">
            <Campo etiqueta="Tipo"><Selector value={f.tipo} onChange={set("tipo")} opciones={["SMS", "LLAMADA", "VISITA", "CARTA", "ACUERDO_PAGO"].map((x) => ({ valor: x, texto: x.replace("_", " ").toLowerCase() }))} /></Campo>
            <Campo etiqueta="Resultado"><Selector value={f.resultado} onChange={set("resultado")} opciones={["CONTACTADO", "NO_CONTACTADO", "PROMESA_PAGO", "ACUERDO_FIRMADO", "RENUENTE"].map((x) => ({ valor: x, texto: x.replace("_", " ").toLowerCase() }))} /></Campo>
          </div>
          {requiereCompromiso && (
            <div className="grid grid-cols-2 gap-2">
              <Campo etiqueta="Fecha compromiso"><Input type="date" value={f.fechaCompromiso} onChange={(e) => set("fechaCompromiso")(e.target.value)} /></Campo>
              <Campo etiqueta="Valor (COP)"><Input type="number" value={f.valorCompromiso} placeholder={item.cuotaTexto} onChange={(e) => set("valorCompromiso")(e.target.value)} /></Campo>
            </div>
          )}
          <Campo etiqueta="Observación"><Input value={f.observacion} onChange={(e) => set("observacion")(e.target.value)} /></Campo>
          <Button disabled={enviando} onClick={() => ejecutar(() => api(`/api/cartera/${item.creditoId}/gestiones`, { body: f }), () => "Gestión registrada; el cliente recibe un recordatorio por el canal cloud")}>Guardar gestión</Button>
          <Mensaje mensaje={mensaje} />
        </div>
      )}
      <p className="mb-2 text-sm font-medium">Historial de gestiones</p>
      {!gestiones || gestiones.length === 0 ? <Vacio texto="Sin gestiones registradas." /> : (
        <ol className="relative ml-2 border-l">
          {gestiones.map((g) => (
            <li key={g.id} className="mb-3 ml-4 text-sm">
              <span className="absolute -left-[5px] mt-1.5 size-2.5 rounded-full bg-primary" />
              <p><strong>{g.tipo}</strong> → {g.resultado.replace("_", " ")} <span className="text-xs text-muted-foreground">· {g.fecha} · {g.usuario}</span></p>
              {g.observacion && <p className="text-muted-foreground">{g.observacion}</p>}
              {g.compromiso && <p className="text-xs text-emerald-700 dark:text-emerald-400">Compromiso: {g.compromiso}</p>}
            </li>
          ))}
        </ol>
      )}
    </Seccion>
  );
}
