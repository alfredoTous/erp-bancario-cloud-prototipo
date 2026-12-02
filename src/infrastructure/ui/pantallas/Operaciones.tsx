"use client";
import { useState } from "react";
import { CalendarClock, CheckCircle2, Download, GitCompareArrows, Moon, XCircle } from "lucide-react";
import { CIUDADES } from "@/domain/comunes";
import { Rol } from "@/domain/Usuario";
import { Cargando, Definiciones, Encabezado, EnVivo, Estado, Kpi, Mensaje, Selector, Seccion, UC, Vacio } from "../components/comunes";
import { Dona } from "../components/graficos";
import { Button } from "../components/ui/button";
import { Input } from "../components/ui/input";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "../components/ui/table";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "../components/ui/tabs";
import { useAccion, useDatos } from "../hooks/useDatos";
import { api, descargarCSV } from "../lib/api";

interface TxVM { id: string; fecha: string; tipo: string; tipoTexto: string; naturaleza: string; canal: string; ciudad: string; clienteId: string; descripcion: string; montoTexto: string }
interface MonitorVM { transacciones: TxVM[]; total: number; porCanal: Record<string, number>; porTipo: Record<string, number>; volumenTexto: string }
interface ConciliacionVM { id: string; fecha: string; usuario: string; conciliada: boolean; conDiferencia: number; partidas: { concepto: string; fuenteA: string; valorATexto: string; fuenteB: string; valorBTexto: string; diferenciaTexto: string; conciliada: boolean }[] }
interface CierreVM { fechaNegocio: string; dias: number; interesesAhorroTexto: string; cuentasRemuneradas: number; cdtsVencidos: number; cuotasVencidas: number; valoracionTexto: string; ajusteProvisionTexto: string; respaldoId: string }

/** Operaciones: transacciones, conciliaciones y procesos batch. */
export function Operaciones({ rol }: { rol: Rol }) {
  const puedeCierre = rol === "DIRECTOR_FINANCIERO" || rol === "ADMIN_TI";
  return (
    <div>
      <Encabezado titulo="Operaciones" descripcion="Monitor transaccional de las 5 ciudades, conciliación entre sistemas y cierre diario" acciones={<div className="flex gap-1"><UC id="UC-009" /><UC id="UC-010" /><UC id="UC-012" /></div>} />
      <Tabs defaultValue="monitor">
        <TabsList>
          <TabsTrigger value="monitor">Monitor transaccional</TabsTrigger>
          <TabsTrigger value="conciliacion">Conciliaciones</TabsTrigger>
          <TabsTrigger value="cierre">Cierre diario (batch)</TabsTrigger>
        </TabsList>
        <TabsContent value="monitor" className="pt-4"><Monitor /></TabsContent>
        <TabsContent value="conciliacion" className="pt-4"><Conciliaciones puede={rol !== "AUDITOR"} /></TabsContent>
        <TabsContent value="cierre" className="pt-4"><Cierre puede={puedeCierre} /></TabsContent>
      </Tabs>
    </div>
  );
}

function Monitor() {
  const [f, setF] = useState({ ciudad: "", canal: "", tipo: "", texto: "" });
  const qs = new URLSearchParams(Object.entries(f).filter(([, v]) => v)).toString();
  const { data, error, actualizado, cargando } = useDatos<MonitorVM>(`/api/transacciones?${qs}`, { intervaloMs: 5000 });
  const set = (k: keyof typeof f) => (v: string) => setF((x) => ({ ...x, [k]: v }));
  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-end gap-2">
        <Selector className="w-48" value={f.ciudad} onChange={set("ciudad")} vacio="Todas las ciudades" opciones={CIUDADES.map((c) => ({ valor: c, texto: c }))} />
        <Selector className="w-44" value={f.canal} onChange={set("canal")} vacio="Todos los canales" opciones={["OFICINA", "CAJA", "WEB", "MOVIL", "SISTEMA"].map((c) => ({ valor: c, texto: c }))} />
        <Selector className="w-44" value={f.tipo} onChange={set("tipo")} vacio="Todos los tipos" opciones={["APERTURA", "RECAUDO", "RETIRO", "TRANSFERENCIA", "PAGO_CUOTA", "DESEMBOLSO", "CONSTITUCION_CDT", "REDENCION_CDT", "INTERES_AHORRO", "GMF"].map((c) => ({ valor: c, texto: c.replace("_", " ").toLowerCase() }))} />
        <Input className="w-52" placeholder="Buscar descripción o id…" value={f.texto} onChange={(e) => set("texto")(e.target.value)} />
        <EnVivo actualizado={actualizado} cargando={cargando} />
        {data && <Button variant="outline" size="sm" onClick={() => descargarCSV("transacciones", ["Id", "Fecha", "Tipo", "Naturaleza", "Canal", "Ciudad", "Cliente", "Descripción", "Monto"], data.transacciones.map((t) => [t.id, t.fecha, t.tipo, t.naturaleza, t.canal, t.ciudad, t.clienteId, t.descripcion, t.montoTexto]))}><Download /> CSV</Button>}
      </div>
      {!data ? <Cargando error={error} /> : (
        <>
          <div className="grid gap-4 lg:grid-cols-[1fr_1fr_1fr]">
            <div className="grid grid-cols-2 gap-3 lg:grid-cols-1">
              <Kpi titulo="Transacciones" valor={data.total.toLocaleString("es-CO")} />
              <Kpi titulo="Volumen" valor={<span className="text-lg">{data.volumenTexto}</span>} />
            </div>
            <Seccion titulo="Por canal"><Dona titulo="Operaciones" datos={Object.entries(data.porCanal).map(([etiqueta, valor]) => ({ etiqueta, valor }))} /></Seccion>
            <Seccion titulo="Por tipo"><Dona titulo="Operaciones" datos={Object.entries(data.porTipo).sort((a, b) => b[1] - a[1]).slice(0, 6).map(([etiqueta, valor]) => ({ etiqueta: etiqueta.replace("_", " ").toLowerCase(), valor }))} /></Seccion>
          </div>
          <Seccion titulo="Últimas transacciones">
            <div className="max-h-[32rem] overflow-auto">
              <Table>
                <TableHeader><TableRow><TableHead>Fecha</TableHead><TableHead>Tipo</TableHead><TableHead>Descripción</TableHead><TableHead>Canal</TableHead><TableHead>Ciudad</TableHead><TableHead className="text-right">Monto</TableHead></TableRow></TableHeader>
                <TableBody>
                  {data.transacciones.map((t) => (
                    <TableRow key={t.id}>
                      <TableCell className="text-xs whitespace-nowrap">{t.fecha}</TableCell>
                      <TableCell className="text-xs">{t.tipoTexto}</TableCell>
                      <TableCell className="max-w-sm text-xs whitespace-normal text-muted-foreground">{t.descripcion}</TableCell>
                      <TableCell className="text-xs">{t.canal}</TableCell>
                      <TableCell className="text-xs">{t.ciudad}</TableCell>
                      <TableCell className={`text-right tabular-nums ${t.naturaleza === "DEBITO" ? "text-red-600" : "text-emerald-700"}`}>{t.montoTexto}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          </Seccion>
        </>
      )}
    </div>
  );
}

function Conciliaciones({ puede }: { puede: boolean }) {
  const { data, error } = useDatos<ConciliacionVM[]>("/api/conciliaciones");
  const { mensaje, enviando, ejecutar } = useAccion();
  const ultima = data?.[0];
  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-center gap-3">
        {puede && <Button disabled={enviando} onClick={() => ejecutar(() => api<ConciliacionVM>("/api/conciliaciones", { body: {} }), (c) => (c.conciliada ? "Conciliación exitosa: todos los sistemas cuadran" : `${c.conDiferencia} partidas con diferencia`))}><GitCompareArrows /> Ejecutar conciliación</Button>}
        <p className="text-sm text-muted-foreground">Compara saldos del Core Banking contra la Contabilidad, el ERP de tesorería contra el PUC y el bus de eventos contra el Data Lake.</p>
      </div>
      <Mensaje mensaje={mensaje} />
      {!data ? <Cargando error={error} /> : !ultima ? <Vacio texto="Aún no se ha ejecutado ninguna conciliación." /> : (
        <>
          <Seccion titulo={`Última conciliación ${ultima.id}`} descripcion={`${ultima.fecha} · ${ultima.usuario}`} accion={<Estado valor={ultima.conciliada ? "CONCILIADA" : "DIFERENCIA"} texto={ultima.conciliada ? "Conciliada" : `${ultima.conDiferencia} diferencia(s)`} />}>
            <div className="overflow-x-auto">
              <Table>
                <TableHeader><TableRow><TableHead>Concepto</TableHead><TableHead>Fuente A</TableHead><TableHead className="text-right">Valor A</TableHead><TableHead>Fuente B</TableHead><TableHead className="text-right">Valor B</TableHead><TableHead className="text-right">Diferencia</TableHead><TableHead /></TableRow></TableHeader>
                <TableBody>
                  {ultima.partidas.map((p) => (
                    <TableRow key={p.concepto}>
                      <TableCell className="font-medium">{p.concepto}</TableCell>
                      <TableCell className="text-xs text-muted-foreground">{p.fuenteA}</TableCell><TableCell className="text-right tabular-nums">{p.valorATexto}</TableCell>
                      <TableCell className="text-xs text-muted-foreground">{p.fuenteB}</TableCell><TableCell className="text-right tabular-nums">{p.valorBTexto}</TableCell>
                      <TableCell className={`text-right tabular-nums ${p.conciliada ? "" : "font-semibold text-red-600"}`}>{p.diferenciaTexto}</TableCell>
                      <TableCell>{p.conciliada ? <CheckCircle2 className="size-4 text-emerald-600" /> : <XCircle className="size-4 text-red-600" />}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          </Seccion>
          <Seccion titulo="Historial">
            <ul className="flex flex-col gap-1 text-sm">
              {data.map((c) => <li key={c.id} className="flex items-center justify-between rounded-lg border px-3 py-1.5"><span>{c.id} · {c.fecha} · {c.usuario}</span><Estado valor={c.conciliada ? "CONCILIADA" : "DIFERENCIA"} texto={c.conciliada ? "OK" : `${c.conDiferencia} dif.`} /></li>)}
            </ul>
          </Seccion>
        </>
      )}
    </div>
  );
}

function Cierre({ puede }: { puede: boolean }) {
  const [dias, setDias] = useState("1");
  const [resultado, setResultado] = useState<CierreVM | null>(null);
  const { mensaje, enviando, ejecutar } = useAccion();
  const ejecutarCierre = async () => {
    const r = await ejecutar(() => api<CierreVM>("/api/operaciones/cierre", { body: { dias: Number(dias) } }), (r) => `Cierre ejecutado. Nueva fecha de negocio: ${r.fechaNegocio}`);
    if (r) setResultado(r);
  };
  return (
    <div className="grid gap-6 lg:grid-cols-[1fr_1fr]">
      <Seccion titulo="Proceso batch nocturno" descripcion="Avanza la fecha de negocio y ejecuta los procesos de fin de día">
        <ol className="mb-4 flex list-decimal flex-col gap-1 pl-5 text-sm text-muted-foreground">
          <li>Liquidación de intereses de cuentas de ahorro (3 % EA) → asiento 5102 / 2120</li>
          <li>Vencimiento de CDT que cumplen su plazo</li>
          <li>Marcación de cuotas vencidas (mora) en la cartera</li>
          <li>Valoración del portafolio de TES → asiento 1302 / 4108</li>
          <li>Ajuste de provisiones según calificación A–E → asiento 5190 / 1498</li>
          <li>Respaldo automático post-cierre (UC-017)</li>
        </ol>
        {puede ? (
          <div className="flex flex-wrap items-center gap-2">
            <Selector className="w-48" value={dias} onChange={setDias} opciones={[["1", "1 día (cierre diario)"], ["7", "7 días"], ["30", "30 días (cierre mensual)"], ["90", "90 días"]].map(([v, t]) => ({ valor: v, texto: t }))} />
            <Button onClick={ejecutarCierre} disabled={enviando}><Moon /> Ejecutar cierre</Button>
          </div>
        ) : <p className="text-sm text-muted-foreground">Solo el director financiero o TI ejecutan el cierre.</p>}
        <div className="mt-3"><Mensaje mensaje={mensaje} /></div>
        <p className="mt-3 text-xs text-muted-foreground">Sugerencia para la demo: ejecute un cierre de 30 días y revise cómo cambian la cartera (mora y calificación), los intereses en el portal del cliente, los estados financieros y el BI.</p>
      </Seccion>
      <Seccion titulo="Resultado del último cierre">
        {!resultado ? <Vacio texto="Ejecute un cierre para ver el resultado." /> : (
          <div className="flex flex-col gap-3">
            <div className="flex items-center gap-2 rounded-lg bg-amber-50 px-3 py-2 text-sm text-amber-900 dark:bg-amber-950 dark:text-amber-100"><CalendarClock className="size-4" /> Nueva fecha de negocio: <strong>{resultado.fechaNegocio}</strong> (+{resultado.dias} d)</div>
            <Definiciones items={[
              ["Intereses de ahorro liquidados", `${resultado.interesesAhorroTexto} en ${resultado.cuentasRemuneradas} cuentas`],
              ["CDT vencidos", resultado.cdtsVencidos],
              ["Cuotas que entraron en mora", resultado.cuotasVencidas],
              ["Valoración de inversiones", resultado.valoracionTexto],
              ["Ajuste de provisión", resultado.ajusteProvisionTexto],
              ["Respaldo automático", resultado.respaldoId],
            ]} />
          </div>
        )}
      </Seccion>
    </div>
  );
}
