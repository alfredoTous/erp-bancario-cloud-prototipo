"use client";
import { useState } from "react";
import { FileUp, Download } from "lucide-react";
import type { PosicionVM } from "@/adapters/presenters/ClientePresenter";
import { CIUDADES } from "@/domain/comunes";
import { Campo, Estado, Mensaje, Selector, Vacio } from "./comunes";
import { Button } from "./ui/button";
import { Input } from "./ui/input";
import { Textarea } from "./ui/textarea";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "./ui/table";
import { useAccion, useDatos } from "../hooks/useDatos";
import { api, cop } from "../lib/api";

/** UC-010: transferencia a cuentas propias o de terceros del banco (con GMF en corriente). */
export function FormularioTransferencia({ posicion, canal = "WEB", compacto = false }: { posicion: PosicionVM; canal?: "WEB" | "MOVIL" | "OFICINA"; compacto?: boolean }) {
  const [origen, setOrigen] = useState(posicion.cuentas[0]?.id ?? "");
  const [destino, setDestino] = useState("");
  const [monto, setMonto] = useState("");
  const [descripcion, setDescripcion] = useState("");
  const { mensaje, enviando, ejecutar } = useAccion();
  const cuentaOrigen = posicion.cuentas.find((c) => c.id === origen);
  const gmf = cuentaOrigen?.tipo === "CORRIENTE" ? Math.round((Number(monto) || 0) * 0.004) : 0;
  const propias = posicion.cuentas.filter((c) => c.id !== origen);
  const enviar = async () => {
    const r = await ejecutar(
      () => api<{ montoTexto: string; beneficiario: string; cuentaDestino: string; gmfTexto: string; gmf: number }>("/api/transferencias", { body: { cuentaOrigenId: origen, cuentaDestino: destino, monto, descripcion, canal } }),
      (r) => `Transferencia de ${r.montoTexto} a ${r.beneficiario} (${r.cuentaDestino})${r.gmf ? ` · GMF ${r.gmfTexto}` : ""}`,
    );
    if (r) { setMonto(""); setDescripcion(""); }
  };
  if (posicion.cuentas.length === 0) return <Vacio texto="No tiene cuentas para transferir." />;
  return (
    <div className="flex flex-col gap-3">
      <Campo etiqueta="Desde"><Selector value={origen} onChange={setOrigen} opciones={posicion.cuentas.map((c) => ({ valor: c.id, texto: `${c.tipoTexto} ${c.numero} · ${c.saldoTexto}` }))} /></Campo>
      <Campo etiqueta="Cuenta destino" ayuda={compacto ? undefined : "Número de cuenta del banco (propia o de un tercero)"}>
        <Input value={destino} onChange={(e) => setDestino(e.target.value)} placeholder="Ej. 2400000012" inputMode="numeric" />
      </Campo>
      {propias.length > 0 && (
        <div className="flex flex-wrap gap-1">
          {propias.map((c) => <Button key={c.id} size="xs" variant="outline" onClick={() => setDestino(c.numero)}>Mi {c.tipoTexto.toLowerCase()} {c.numero.slice(-4)}</Button>)}
        </div>
      )}
      <Campo etiqueta="Monto (COP)" ayuda={canal === "MOVIL" ? "Límite app móvil: $5.000.000 por transacción" : undefined}><Input type="number" value={monto} onChange={(e) => setMonto(e.target.value)} /></Campo>
      {!compacto && <Campo etiqueta="Descripción"><Input value={descripcion} onChange={(e) => setDescripcion(e.target.value)} placeholder="Arriendo, pago a proveedor…" /></Campo>}
      {gmf > 0 && <p className="rounded-lg bg-muted px-3 py-2 text-xs">GMF 4x1000 a cargo de la cuenta corriente: <strong>{cop(gmf)}</strong></p>}
      <Button onClick={enviar} disabled={enviando || !destino || !monto}>Transferir</Button>
      <Mensaje mensaje={mensaje} />
    </div>
  );
}

const EJEMPLO_NOMINA = "# cuenta;monto;beneficiario\n";

/** UC-010 (portal empresarial): dispersión masiva desde archivo plano. */
export function FormularioNomina({ posicion }: { posicion: PosicionVM }) {
  const [origen, setOrigen] = useState(posicion.cuentas.find((c) => c.tipo === "CORRIENTE")?.id ?? posicion.cuentas[0]?.id ?? "");
  const [archivo, setArchivo] = useState(EJEMPLO_NOMINA);
  const [concepto, setConcepto] = useState("Nómina quincena");
  const { mensaje, enviando, ejecutar } = useAccion();
  const [resultado, setResultado] = useState<{ resultados: { linea: number; cuentaDestino: string; montoTexto: string; ok: boolean; detalle: string }[]; totalTexto: string } | null>(null);
  const { data: opciones } = useDatos<{ clientes: { id: string; tipo: string }[] }>("/api/sesion/opciones");
  const cargarEjemplo = async () => {
    // Toma cuentas reales de personas del banco para armar un archivo de ejemplo.
    const naturales = (opciones?.clientes ?? []).filter((c) => c.tipo === "NATURAL").slice(0, 4);
    const lineas = await Promise.all(naturales.map(async (c, i) => {
      try {
        const p = await fetch(`/api/clientes/${c.id}/posicion`).then((r) => r.json());
        return p.ok ? `${p.data.cuentas[0].numero};${1_500_000 + i * 250_000};${p.data.cliente.nombre}` : null;
      } catch { return null; }
    }));
    const validas = lineas.filter(Boolean);
    setArchivo(EJEMPLO_NOMINA + (validas.length ? validas.join("\n") : "2400000012;1500000;Empleado 1") + "\n9999999999;100000;Cuenta inexistente (fallará)");
  };
  const enviar = async () => {
    const r = await ejecutar(
      () => api<{ resultados: { linea: number; cuentaDestino: string; montoTexto: string; ok: boolean; detalle: string }[]; exitosas: number; fallidas: number; totalTexto: string }>("/api/nomina", { body: { cuentaOrigenId: origen, archivo, concepto } }),
      (r) => `Lote procesado: ${r.exitosas} pagos exitosos (${r.totalTexto}), ${r.fallidas} fallidos`,
    );
    if (r) setResultado(r);
  };
  return (
    <div className="flex flex-col gap-3">
      <Campo etiqueta="Cuenta a debitar"><Selector value={origen} onChange={setOrigen} opciones={posicion.cuentas.map((c) => ({ valor: c.id, texto: `${c.tipoTexto} ${c.numero} · ${c.saldoTexto}` }))} /></Campo>
      <Campo etiqueta="Concepto"><Input value={concepto} onChange={(e) => setConcepto(e.target.value)} /></Campo>
      <Campo etiqueta="Archivo plano (cuenta;monto;beneficiario)" ayuda="Puede pegar el contenido de un CSV o cargar un archivo .csv/.txt">
        <Textarea rows={6} value={archivo} onChange={(e) => setArchivo(e.target.value)} className="font-mono text-xs" />
      </Campo>
      <div className="flex flex-wrap gap-2">
        <Button variant="outline" size="sm" onClick={cargarEjemplo}>Cargar ejemplo</Button>
        <label className="inline-flex cursor-pointer items-center gap-1 rounded-lg border px-2.5 text-sm hover:bg-muted">
          <FileUp className="size-3.5" /> Subir archivo
          <input type="file" accept=".csv,.txt" className="hidden" onChange={async (e) => { const f = e.target.files?.[0]; if (f) setArchivo(await f.text()); }} />
        </label>
      </div>
      <Button onClick={enviar} disabled={enviando}>Procesar lote</Button>
      <Mensaje mensaje={mensaje} />
      {resultado && (
        <div className="max-h-60 overflow-auto rounded-lg border">
          <Table>
            <TableHeader><TableRow><TableHead>#</TableHead><TableHead>Cuenta</TableHead><TableHead className="text-right">Monto</TableHead><TableHead>Resultado</TableHead></TableRow></TableHeader>
            <TableBody>
              {resultado.resultados.map((x) => (
                <TableRow key={x.linea}>
                  <TableCell>{x.linea}</TableCell><TableCell className="font-mono text-xs">{x.cuentaDestino}</TableCell><TableCell className="text-right tabular-nums">{x.montoTexto}</TableCell>
                  <TableCell className="text-xs whitespace-normal"><Estado valor={x.ok ? "EXITO" : "FALLO"} /> {x.detalle}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      )}
    </div>
  );
}

/** UC-004 (administrar CDT): redención al vencimiento o cancelación anticipada. */
export function RedencionCDT({ posicion }: { posicion: PosicionVM }) {
  const vigentes = posicion.cdts.filter((c) => c.estado !== "REDIMIDO");
  const [cdt, setCdt] = useState(vigentes[0]?.id ?? "");
  const [cuenta, setCuenta] = useState(posicion.cuentas[0]?.id ?? "");
  const { mensaje, enviando, ejecutar } = useAccion();
  const sel = vigentes.find((c) => c.id === cdt);
  if (vigentes.length === 0) return <Vacio texto="No hay CDT vigentes para redimir." />;
  const enviar = () => ejecutar(
    () => api<{ totalAbonado: number; penalidad: number; anticipada: boolean }>(`/api/cdts/${cdt}/redimir`, { body: { cuentaDestinoId: cuenta } }),
    (r) => `${r.anticipada ? "Cancelación anticipada" : "Redención"}: abonados ${cop(r.totalAbonado)}${r.penalidad ? ` (penalidad ${cop(r.penalidad)})` : ""}`,
  );
  return (
    <div className="flex flex-col gap-3">
      <Campo etiqueta="CDT"><Selector value={cdt} onChange={setCdt} opciones={vigentes.map((c) => ({ valor: c.id, texto: `${c.numero} · ${c.montoTexto} · vence ${c.fechaVencimiento}` }))} /></Campo>
      {sel && (
        <p className={`rounded-lg px-3 py-2 text-xs ${sel.estado === "VENCIDO" ? "bg-emerald-50 text-emerald-900 dark:bg-emerald-950 dark:text-emerald-100" : "bg-amber-50 text-amber-900 dark:bg-amber-950 dark:text-amber-100"}`}>
          {sel.estado === "VENCIDO" ? `Vencido: recibe capital + interés pactado (${sel.valorVencimientoTexto}).` : `Vigente hasta ${sel.fechaVencimiento}: la cancelación anticipada paga solo el 50 % del interés causado.`}
        </p>
      )}
      <Campo etiqueta="Abonar en"><Selector value={cuenta} onChange={setCuenta} opciones={posicion.cuentas.map((c) => ({ valor: c.id, texto: `${c.tipoTexto} ${c.numero}` }))} /></Campo>
      <Button onClick={enviar} disabled={enviando || !cuenta} variant={sel?.estado === "VENCIDO" ? "default" : "outline"}>{sel?.estado === "VENCIDO" ? "Redimir CDT" : "Cancelar anticipadamente"}</Button>
      <Mensaje mensaje={mensaje} />
    </div>
  );
}

/** UC-001 (administrar): actualización de datos y KYC. */
export function DatosCliente({ posicion, completo = false }: { posicion: PosicionVM; completo?: boolean }) {
  const c = posicion.cliente;
  const [f, setF] = useState({ email: c.email, telefono: c.telefono, ciudad: c.ciudad, ingresosMensuales: String(c.ingresos), actividadEconomica: c.actividad, esPEP: c.esPEP });
  const { mensaje, enviando, ejecutar } = useAccion();
  const set = (k: keyof typeof f) => (v: string | boolean) => setF((x) => ({ ...x, [k]: v }));
  const enviar = () => ejecutar(() => api<{ kycEstado: string; kycRiesgo: string }>(`/api/clientes/${c.id}/actualizar`, { body: completo ? f : { email: f.email, telefono: f.telefono, ciudad: f.ciudad } }), (r) => `Datos actualizados. KYC ${r.kycEstado} · riesgo ${r.kycRiesgo}`);
  return (
    <div className="flex flex-col gap-3">
      <div className="grid gap-3 sm:grid-cols-2">
        <Campo etiqueta="Email"><Input value={f.email} onChange={(e) => set("email")(e.target.value)} /></Campo>
        <Campo etiqueta="Teléfono"><Input value={f.telefono} onChange={(e) => set("telefono")(e.target.value)} /></Campo>
      </div>
      <Campo etiqueta="Ciudad"><Selector value={f.ciudad} onChange={set("ciudad")} opciones={CIUDADES.map((x) => ({ valor: x, texto: x }))} /></Campo>
      {completo && (
        <>
          <Campo etiqueta="Ingresos mensuales (COP)"><Input type="number" value={f.ingresosMensuales} onChange={(e) => set("ingresosMensuales")(e.target.value)} /></Campo>
          <Campo etiqueta="Actividad económica" ayuda="Actividades como casa de cambio o criptoactivos elevan el riesgo KYC"><Input value={f.actividadEconomica} onChange={(e) => set("actividadEconomica")(e.target.value)} /></Campo>
          <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={f.esPEP} onChange={(e) => set("esPEP")(e.target.checked)} /> Persona expuesta políticamente (PEP)</label>
        </>
      )}
      <Button onClick={enviar} disabled={enviando}>Guardar cambios</Button>
      <Mensaje mensaje={mensaje} />
    </div>
  );
}

interface DocumentoVM { id: string; nombre: string; tipo: string; url: string; fecha: string; tamano: string }
const TIPOS = ["CEDULA", "RUT", "CAMARA_COMERCIO", "CERTIFICADO_INGRESOS", "EXTRACTOS", "ESTADOS_FINANCIEROS", "FORMULARIO_KYC", "OTRO"];

/** UC-001: expediente digital del cliente (almacenamiento de documentos en la nube). */
export function Expediente({ clienteId }: { clienteId: string }) {
  const { data } = useDatos<DocumentoVM[]>(`/api/clientes/${clienteId}/expediente`);
  const [tipo, setTipo] = useState("CERTIFICADO_INGRESOS");
  const { mensaje, enviando, ejecutar } = useAccion();
  const subir = async (archivo: File) => {
    const base64 = await new Promise<string>((res, rej) => {
      const r = new FileReader();
      r.onload = () => res(String(r.result).split(",")[1] ?? "");
      r.onerror = rej;
      r.readAsDataURL(archivo);
    });
    await ejecutar(() => api<DocumentoVM>(`/api/clientes/${clienteId}/expediente`, { body: { nombre: archivo.name, tipo, contenidoBase64: base64 } }), (d) => `Documento ${d.nombre} guardado en ${d.url}`);
  };
  const descargar = async (id: string) => {
    const d = await api<DocumentoVM & { contenido: string }>(`/api/documentos/${id}`);
    let blob: Blob;
    try {
      const bin = atob(d.contenido);
      blob = new Blob([Uint8Array.from(bin, (ch) => ch.charCodeAt(0))]);
    } catch {
      blob = new Blob([d.contenido], { type: "text/plain" });
    }
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = d.nombre;
    a.click();
    URL.revokeObjectURL(url);
  };
  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap items-end gap-2">
        <Campo etiqueta="Tipo de soporte"><Selector value={tipo} onChange={setTipo} opciones={TIPOS.map((t) => ({ valor: t, texto: t.replace(/_/g, " ").toLowerCase() }))} className="w-56" /></Campo>
        <label className={`inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-lg bg-primary px-3 text-sm text-primary-foreground ${enviando ? "opacity-50" : ""}`}>
          <FileUp className="size-4" /> Adjuntar archivo
          <input type="file" className="hidden" disabled={enviando} onChange={(e) => { const f = e.target.files?.[0]; if (f) void subir(f); e.target.value = ""; }} />
        </label>
      </div>
      <Mensaje mensaje={mensaje} />
      {!data || data.length === 0 ? <Vacio texto="El expediente está vacío." /> : (
        <ul className="flex flex-col divide-y rounded-lg border">
          {data.map((d) => (
            <li key={d.id} className="flex items-center justify-between gap-2 px-3 py-2 text-sm">
              <span className="min-w-0">
                <span className="block truncate font-medium">{d.nombre}</span>
                <span className="block truncate text-xs text-muted-foreground">{d.tipo.replace(/_/g, " ")} · {d.tamano} · {d.fecha} · {d.url}</span>
              </span>
              <Button size="icon-sm" variant="ghost" aria-label="Descargar" onClick={() => void descargar(d.id)}><Download /></Button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
