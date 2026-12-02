"use client";
import { useMemo, useState } from "react";
import type { ItemBandejaVM, ResumenCuotasVM } from "@/adapters/presenters/CreditoPresenter";
import type { ClienteVM, CuentaVM } from "@/adapters/presenters/ClientePresenter";
import { ATRIBUCIONES } from "@/domain/Atribuciones";
import { Credito, PRODUCTOS_CREDITO, TipoCredito } from "@/domain/Credito";
import { NOMBRE_ROL, Rol } from "@/domain/Usuario";
import { Campo, Cargando, Encabezado, Estado, Mensaje, Selector, Seccion, Vacio } from "../components/comunes";
import { TablaCuotas } from "../components/TablaCuotas";
import { Button } from "../components/ui/button";
import { Input } from "../components/ui/input";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "../components/ui/table";
import { useAccion, useDatos } from "../hooks/useDatos";
import { api } from "../lib/api";

const ESTADOS = ["TODOS", "SOLICITADO", "APROBADO", "DESEMBOLSADO", "RECHAZADO", "CANCELADO"];
const cop = (n: number) => new Intl.NumberFormat("es-CO", { style: "currency", currency: "COP", maximumFractionDigits: 0 }).format(n);

/** UC-006/007/008/009: bandeja de créditos con atribuciones por rol. */
export function BandejaCreditos({ rol }: { rol: Rol }) {
  const { data, error, recargar } = useDatos<ItemBandejaVM[]>("/api/creditos");
  const [filtro, setFiltro] = useState("SOLICITADO");
  const [seleccion, setSeleccion] = useState<string | null>(null);
  const items = useMemo(() => (data ?? []).filter((i) => filtro === "TODOS" || i.credito.estado === filtro), [data, filtro]);
  const item = data?.find((i) => i.credito.id === seleccion) ?? null;
  const tope = ATRIBUCIONES[rol];

  return (
    <div>
      <Encabezado
        titulo="Bandeja de créditos"
        descripcion={tope !== undefined ? `${NOMBRE_ROL[rol]}: atribución de aprobación hasta ${Number.isFinite(tope) ? cop(tope) : "sin límite (comité)"}` : "Radicación de solicitudes de crédito"}
      />
      <div className="grid gap-6 xl:grid-cols-[1.4fr_1fr]">
        <Seccion titulo="Solicitudes" descripcion="Seleccione un crédito para evaluarlo">
          <div className="mb-3 flex flex-wrap gap-1">
            {ESTADOS.map((e) => (
              <Button key={e} size="sm" variant={filtro === e ? "default" : "outline"} onClick={() => setFiltro(e)}>
                {e === "TODOS" ? "Todos" : e.charAt(0) + e.slice(1).toLowerCase()} ({(data ?? []).filter((i) => e === "TODOS" || i.credito.estado === e).length})
              </Button>
            ))}
          </div>
          {!data ? <Cargando error={error} /> : items.length === 0 ? <Vacio texto="No hay créditos en este estado" /> : (
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow><TableHead>Crédito</TableHead><TableHead>Cliente</TableHead><TableHead className="text-right">Monto</TableHead><TableHead>Score</TableHead><TableHead>Estado</TableHead></TableRow>
                </TableHeader>
                <TableBody>
                  {items.map((i) => (
                    <TableRow key={i.credito.id} onClick={() => setSeleccion(i.credito.id)} className={`cursor-pointer ${seleccion === i.credito.id ? "bg-muted" : ""}`}>
                      <TableCell><div className="font-medium">{i.credito.id}</div><div className="text-xs text-muted-foreground">{i.credito.tipoTexto} · {i.credito.plazoMeses} m</div></TableCell>
                      <TableCell><div>{i.clienteNombre}</div><div className="text-xs text-muted-foreground">{i.clienteCiudad}</div></TableCell>
                      <TableCell className="text-right tabular-nums">{i.credito.montoTexto}</TableCell>
                      <TableCell className="tabular-nums">{i.credito.score}</TableCell>
                      <TableCell><Estado valor={i.credito.estado} /></TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          )}
        </Seccion>
        <div className="flex flex-col gap-6">
          {item ? <DetalleCredito key={item.credito.id} item={item} rol={rol} alCambiar={recargar} /> : <Seccion titulo="Detalle"><Vacio texto="Seleccione una solicitud de la lista." /></Seccion>}
          {(rol === "ASESOR_COMERCIAL") && <NuevaSolicitud alCrear={recargar} />}
        </div>
      </div>
    </div>
  );
}

function DetalleCredito({ item, rol, alCambiar }: { item: ItemBandejaVM; rol: Rol; alCambiar: () => void }) {
  const { credito } = item;
  const { mensaje, enviando, ejecutar } = useAccion();
  const [motivo, setMotivo] = useState("");
  const [cuenta, setCuenta] = useState(item.cuentas[0]?.id ?? "");
  const [cuotas, setCuotas] = useState<ResumenCuotasVM | null>(null);
  const puedeDecidir = rol in ATRIBUCIONES;
  const recomendacion = credito.score >= 650 ? "APROBAR" : credito.score >= 500 ? "REVISAR" : "RECHAZAR";

  const accion = async (url: string, body: unknown, exito: string) => {
    if (await ejecutar(() => api(url, { body }), () => exito)) alCambiar();
  };
  const verCuotas = () => ejecutar(() => api<ResumenCuotasVM>(`/api/creditos/${credito.id}/cuotas`), (r) => { setCuotas(r); return `Tabla de amortización: ${r.cuotas.length} cuotas`; });

  return (
    <Seccion titulo={`${credito.id} · ${credito.tipoTexto}`} descripcion={`${item.clienteNombre} (${item.clienteCiudad}) · ingresos ${item.clienteIngresosTexto}`} accion={<Estado valor={credito.estado} />}>
      <dl className="mb-4 grid grid-cols-2 gap-x-4 gap-y-2 text-sm">
        <dt className="text-muted-foreground">Monto</dt><dd className="font-medium tabular-nums">{credito.montoTexto}</dd>
        <dt className="text-muted-foreground">Plazo / tasa</dt><dd>{credito.plazoMeses} meses · {credito.tasaTexto}</dd>
        <dt className="text-muted-foreground">Cuota (francés)</dt><dd className="tabular-nums">{credito.valorCuotaTexto}</dd>
        <dt className="text-muted-foreground">Score riesgos</dt><dd className="flex items-center gap-2">{credito.score} <Estado valor={recomendacion} /></dd>
        <dt className="text-muted-foreground">Instancia requerida</dt><dd>{item.instancia}</dd>
        <dt className="text-muted-foreground">Solicitado</dt><dd>{credito.fechaSolicitud}</dd>
        {credito.aprobadoPor && (<><dt className="text-muted-foreground">Aprobado por</dt><dd>{credito.aprobadoPor}</dd></>)}
        {credito.motivoRechazo && (<><dt className="text-muted-foreground">Motivo rechazo</dt><dd>{credito.motivoRechazo}</dd></>)}
        {credito.fechaDesembolso && (<><dt className="text-muted-foreground">Desembolso</dt><dd>{credito.fechaDesembolso}</dd></>)}
      </dl>

      {credito.estado === "SOLICITADO" && puedeDecidir && (
        <div className="flex flex-col gap-3 rounded-lg border p-3">
          <p className="text-sm font-medium">UC-007 Decisión de crédito</p>
          <Button disabled={enviando} onClick={() => accion(`/api/creditos/${credito.id}/decision`, { decision: "APROBAR" }, "Crédito aprobado: asiento contingente registrado y evento credito.aprobado publicado")}>Aprobar</Button>
          <div className="flex gap-2">
            <Input placeholder="Motivo del rechazo" value={motivo} onChange={(e) => setMotivo(e.target.value)} />
            <Button variant="destructive" disabled={enviando} onClick={() => accion(`/api/creditos/${credito.id}/decision`, { decision: "RECHAZAR", motivo }, "Crédito rechazado y cliente notificado")}>Rechazar</Button>
          </div>
        </div>
      )}

      {credito.estado === "APROBADO" && puedeDecidir && (
        <div className="flex flex-col gap-3 rounded-lg border p-3">
          <p className="text-sm font-medium">UC-008 Desembolso</p>
          <Campo etiqueta="Cuenta destino del cliente">
            <Selector value={cuenta} onChange={setCuenta} opciones={item.cuentas.map((c) => ({ valor: c.id, texto: `${c.tipo} ${c.numero}` }))} />
          </Campo>
          <Button disabled={enviando || !cuenta} onClick={() => accion(`/api/creditos/${credito.id}/desembolso`, { cuentaDestinoId: cuenta }, "Desembolso realizado: tabla de amortización generada y asiento contabilizado")}>Desembolsar</Button>
        </div>
      )}

      {(credito.estado === "DESEMBOLSADO" || credito.estado === "CANCELADO") && (
        <div className="flex flex-col gap-3">
          <Button variant="outline" onClick={verCuotas} disabled={enviando}>UC-009 Ver / actualizar cuotas</Button>
          {cuotas && <TablaCuotas resumen={cuotas} />}
        </div>
      )}
      <div className="mt-3"><Mensaje mensaje={mensaje} /></div>
    </Seccion>
  );
}

function NuevaSolicitud({ alCrear }: { alCrear: () => void }) {
  const { data: clientes } = useDatos<(ClienteVM & { cuentas: CuentaVM[] })[]>("/api/clientes");
  const [clienteId, setClienteId] = useState("");
  return (
    <Seccion titulo="UC-006 Radicar solicitud" descripcion="El asesor radica a nombre del cliente">
      <div className="flex flex-col gap-3">
        <Campo etiqueta="Cliente">
          <Selector value={clienteId} onChange={setClienteId} vacio="Seleccione…" opciones={(clientes ?? []).map((c) => ({ valor: c.id, texto: `${c.nombre} · ${c.documento}` }))} />
        </Campo>
        {clienteId && <FormularioSolicitud clienteId={clienteId} alCrear={alCrear} />}
      </div>
    </Seccion>
  );
}

/** Formulario reutilizable (asesor y portal cliente) con simulador de cuota. */
export function FormularioSolicitud({ clienteId, alCrear }: { clienteId: string; alCrear: () => void }) {
  const [tipo, setTipo] = useState<TipoCredito>("LIBRE_INVERSION");
  const [monto, setMonto] = useState("10000000");
  const [plazo, setPlazo] = useState("36");
  const { mensaje, enviando, ejecutar } = useAccion();
  const p = PRODUCTOS_CREDITO[tipo];
  const m = Number(monto) || 0;
  const n = Number(plazo) || 0;
  const cuota = m > 0 && n > 0 ? Credito.calcularCuotaFrancesa(m, Credito.tasaMensual(p.tasaEA), n) : 0;

  const enviar = async () => {
    const r = await ejecutar(
      () => api<{ credito: { id: string }; evaluacion: { score: number; recomendacion: string } }>("/api/creditos", { body: { clienteId, tipo, monto: m, plazoMeses: n } }),
      (r) => `Solicitud ${r.credito.id} radicada. Score ${r.evaluacion.score} (${r.evaluacion.recomendacion})`,
    );
    if (r) alCrear();
  };

  return (
    <div className="flex flex-col gap-3">
      <Campo etiqueta="Tipo de crédito">
        <Selector value={tipo} onChange={(v) => setTipo(v as TipoCredito)} opciones={Object.keys(PRODUCTOS_CREDITO).map((k) => ({ valor: k, texto: k.replace("_", " ").toLowerCase().replace(/^./, (c) => c.toUpperCase()) }))} />
      </Campo>
      <div className="grid grid-cols-2 gap-3">
        <Campo etiqueta="Monto (COP)" ayuda={`${cop(p.montoMin)} – ${cop(p.montoMax)}`}><Input type="number" value={monto} onChange={(e) => setMonto(e.target.value)} /></Campo>
        <Campo etiqueta="Plazo (meses)" ayuda={`${p.plazoMinMeses} – ${p.plazoMaxMeses}`}><Input type="number" value={plazo} onChange={(e) => setPlazo(e.target.value)} /></Campo>
      </div>
      <p className="rounded-lg bg-muted px-3 py-2 text-sm">Tasa {(p.tasaEA * 100).toFixed(1)}% EA · cuota estimada (sistema francés): <strong className="tabular-nums">{cop(cuota)}</strong></p>
      <Button onClick={enviar} disabled={enviando}>Radicar solicitud</Button>
      <Mensaje mensaje={mensaje} />
    </div>
  );
}
