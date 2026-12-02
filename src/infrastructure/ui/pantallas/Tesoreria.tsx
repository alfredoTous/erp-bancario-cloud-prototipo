"use client";
import { useState } from "react";
import { Banknote, Building2, Scale, TrendingUp } from "lucide-react";
import { Campo, Cargando, Encabezado, Kpi, Mensaje, Selector, Seccion, UC, Vacio } from "../components/comunes";
import { BarrasH, Columnas, Medidor } from "../components/graficos";
import { Button } from "../components/ui/button";
import { Input } from "../components/ui/input";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "../components/ui/table";
import { useAccion, useDatos } from "../hooks/useDatos";
import { api, copCompacto } from "../lib/api";

interface TesoreriaVM {
  caja: number; bancoRepublica: number; inversiones: number; encajeRequerido: number; disponibleEncaje: number; excedente: number; cumpleEncaje: boolean;
  cajaTexto: string; bancoRepublicaTexto: string; inversionesTexto: string; depositosVistaTexto: string; cdtTexto: string; encajeRequeridoTexto: string; disponibleEncajeTexto: string; excedenteTexto: string;
  efectivoPorCiudad: { ciudad: string; entradas: number; salidas: number; neto: number; netoTexto: string }[];
  inversionesDetalle: { id: string; titulo: string; fecha: string; nominalTexto: string; actualTexto: string; tasa: string; plazoDias: number; valorizacionTexto: string }[];
  flujoDiario: { dia: string; entradas: number; salidas: number }[];
  titulos: { titulo: string; tasaEA: number; plazoDias: number }[];
}

/** Gestión financiera — Tesorería: liquidez, encaje legal e inversiones. */
export function Tesoreria() {
  const { data, error } = useDatos<TesoreriaVM>("/api/tesoreria");
  const [titulo, setTitulo] = useState("TES UVR 2030");
  const [monto, setMonto] = useState("100000000");
  const { mensaje, enviando, ejecutar } = useAccion();
  if (!data) return <Cargando error={error} />;
  return (
    <div>
      <Encabezado titulo="Tesorería" descripcion="Posición de liquidez, encaje legal (8 % vista, 3,5 % CDT) y portafolio de inversiones" acciones={<UC id="UC-012" />} />
      <div className="mb-6 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Kpi titulo="Caja (oficinas)" valor={<span className="text-xl">{data.cajaTexto}</span>} icono={<Banknote />} />
        <Kpi titulo="Banco de la República" valor={<span className="text-xl">{data.bancoRepublicaTexto}</span>} icono={<Building2 />} />
        <Kpi titulo="Portafolio TES" valor={<span className="text-xl">{data.inversionesTexto}</span>} icono={<TrendingUp />} />
        <Kpi titulo="Excedente de encaje" valor={<span className="text-xl">{data.excedenteTexto}</span>} icono={<Scale />} tono={data.cumpleEncaje ? "ok" : "peligro"} detalle={data.cumpleEncaje ? "Cumple el encaje legal" : "Encaje en defecto"} />
      </div>
      <div className="mb-6 grid gap-6 lg:grid-cols-2">
        <Seccion titulo="Encaje legal" descripcion={`Depósitos vista ${data.depositosVistaTexto} · CDT ${data.cdtTexto}`}>
          <div className="flex flex-col gap-3 text-sm">
            <div className="flex justify-between"><span>Encaje requerido</span><strong className="tabular-nums">{data.encajeRequeridoTexto}</strong></div>
            <div className="flex justify-between"><span>Disponible (caja + BanRep)</span><strong className="tabular-nums">{data.disponibleEncajeTexto}</strong></div>
            <Medidor valor={data.encajeRequerido} max={Math.max(data.disponibleEncaje, data.encajeRequerido)} etiqueta={`Uso del disponible: ${((data.encajeRequerido / Math.max(1, data.disponibleEncaje)) * 100).toFixed(1)} %`} />
          </div>
        </Seccion>
        <Seccion titulo="Efectivo neto por ciudad" descripcion="Entradas − salidas de caja (recaudos, aperturas, retiros)">
          <BarrasH formato={copCompacto} datos={data.efectivoPorCiudad.map((c) => ({ etiqueta: c.ciudad, valor: c.neto, color: c.neto < 0 ? "var(--chart-5)" : undefined }))} />
        </Seccion>
      </div>
      <Seccion titulo="Flujo diario de efectivo (entradas)" className="mb-6">
        {data.flujoDiario.length ? <Columnas formato={copCompacto} datos={data.flujoDiario.map((d) => ({ etiqueta: d.dia.slice(5), valor: d.entradas }))} /> : <Vacio texto="Sin movimientos de caja." />}
      </Seccion>
      <div className="grid gap-6 lg:grid-cols-[1.4fr_1fr]">
        <Seccion titulo="Portafolio de inversiones">
          {data.inversionesDetalle.length === 0 ? <Vacio texto="Sin inversiones." /> : (
            <div className="overflow-x-auto">
              <Table>
                <TableHeader><TableRow><TableHead>Título</TableHead><TableHead>Compra</TableHead><TableHead className="text-right">Nominal</TableHead><TableHead className="text-right">Valor actual</TableHead><TableHead className="text-right">Valorización</TableHead></TableRow></TableHeader>
                <TableBody>
                  {data.inversionesDetalle.map((i) => (
                    <TableRow key={i.id}>
                      <TableCell><div className="font-medium">{i.titulo}</div><div className="text-xs text-muted-foreground">{i.id} · {i.tasa} EA · {i.plazoDias} días</div></TableCell>
                      <TableCell className="text-xs">{i.fecha}</TableCell>
                      <TableCell className="text-right tabular-nums">{i.nominalTexto}</TableCell>
                      <TableCell className="text-right tabular-nums">{i.actualTexto}</TableCell>
                      <TableCell className="text-right tabular-nums text-emerald-700">{i.valorizacionTexto}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          )}
          <p className="mt-2 text-xs text-muted-foreground">La valoración diaria se causa en el cierre (Operaciones → Cierre diario).</p>
        </Seccion>
        <Seccion titulo="Invertir excedentes" descripcion="No se permite dejar el encaje en defecto">
          <div className="flex flex-col gap-3">
            <Campo etiqueta="Título"><Selector value={titulo} onChange={setTitulo} opciones={data.titulos.map((t) => ({ valor: t.titulo, texto: `${t.titulo} · ${(t.tasaEA * 100).toFixed(1)}% EA` }))} /></Campo>
            <Campo etiqueta="Monto (COP)" ayuda={`Excedente disponible: ${data.excedenteTexto}`}><Input type="number" value={monto} onChange={(e) => setMonto(e.target.value)} /></Campo>
            <Button disabled={enviando} onClick={() => ejecutar(() => api<{ id: string; titulo: string }>("/api/tesoreria/inversiones", { body: { titulo, monto } }), (r) => `Inversión ${r.id} en ${r.titulo} registrada (asiento 1302/1110)`)}>Comprar título</Button>
            <Mensaje mensaje={mensaje} />
          </div>
        </Seccion>
      </div>
    </div>
  );
}
