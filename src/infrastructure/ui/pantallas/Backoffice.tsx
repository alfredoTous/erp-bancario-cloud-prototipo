"use client";
import { useState } from "react";
import type { PosicionVM } from "@/adapters/presenters/ClientePresenter";
import { CIUDADES } from "@/domain/comunes";
import { BuscadorCliente } from "../components/BuscadorCliente";
import { Campo, Encabezado, Mensaje, Selector, Seccion, Vacio } from "../components/comunes";
import { FormularioCDT } from "../components/FormularioCDT";
import { Posicion } from "../components/Posicion";
import { DatosCliente, Expediente, FormularioTransferencia, RedencionCDT } from "../components/OperacionesCliente";
import { UC } from "../components/comunes";
import { Button } from "../components/ui/button";
import { Input } from "../components/ui/input";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "../components/ui/tabs";
import { useAccion, useDatos } from "../hooks/useDatos";
import { api } from "../lib/api";

/** Backoffice del asesor: UC-001 registrar cliente (KYC), UC-002/003 abrir cuentas, UC-004 CDT. */
export function Backoffice() {
  const [clienteId, setClienteId] = useState<string | null>(null);
  const [version, setVersion] = useState(0);
  const { data: posicion, recargar } = useDatos<PosicionVM>(clienteId ? `/api/clientes/${clienteId}/posicion?v=${version}` : null);
  const refrescar = () => { setVersion((v) => v + 1); void recargar(); };

  return (
    <div>
      <Encabezado titulo="Backoffice comercial" descripcion="Vinculación de clientes con KYC, apertura de cuentas y constitución de CDT" />
      <div className="grid gap-6 lg:grid-cols-[340px_1fr]">
        <div className="flex flex-col gap-6">
          <Seccion titulo="Clientes"><BuscadorCliente seleccionado={clienteId} alSeleccionar={setClienteId} version={version} /></Seccion>
          <Seccion titulo="UC-001 Registrar cliente" descripcion="Formulario de vinculación y KYC"><RegistroCliente alCrear={(id) => { setVersion((v) => v + 1); setClienteId(id); }} /></Seccion>
        </div>
        <div className="flex flex-col gap-6">
          {!posicion || posicion.cliente.id !== clienteId ? <Seccion titulo="Cliente"><Vacio texto="Seleccione o registre un cliente." /></Seccion> : (
            <>
              <Seccion titulo={posicion.cliente.nombre} descripcion={`${posicion.cliente.tipoTexto} · ${posicion.cliente.documento} · ${posicion.cliente.ciudad} · ingresos ${posicion.cliente.ingresosTexto} · ${posicion.cliente.actividad}`}>
                <Tabs defaultValue="cuenta">
                  <TabsList className="flex h-auto flex-wrap">
                    <TabsTrigger value="cuenta">Abrir cuenta</TabsTrigger>
                    <TabsTrigger value="cdt">CDT</TabsTrigger>
                    <TabsTrigger value="kyc">Actualizar / KYC</TabsTrigger>
                    <TabsTrigger value="expediente">Expediente digital</TabsTrigger>
                    <TabsTrigger value="transferir">Transferencia</TabsTrigger>
                  </TabsList>
                  <TabsContent value="cuenta" className="pt-3"><p className="mb-2"><UC id="UC-002" /> <UC id="UC-003" /></p><AperturaCuenta key={posicion.cliente.id} clienteId={posicion.cliente.id} corporativo={posicion.cliente.tipo === "JURIDICA"} alCrear={refrescar} /></TabsContent>
                  <TabsContent value="cdt" className="grid gap-6 pt-3 md:grid-cols-2">
                    <div><p className="mb-2 text-sm font-medium">Constituir <UC id="UC-004" /></p><FormularioCDT key={posicion.cliente.id} clienteId={posicion.cliente.id} cuentas={posicion.cuentas} permitirEfectivo alCrear={refrescar} /></div>
                    <div><p className="mb-2 text-sm font-medium">Redimir / cancelar <UC id="UC-004" /></p><RedencionCDT key={`${posicion.cliente.id}-${posicion.cdts.length}-${posicion.movimientos[0]?.id}`} posicion={posicion} /></div>
                  </TabsContent>
                  <TabsContent value="kyc" className="pt-3 sm:max-w-lg"><p className="mb-2"><UC id="UC-001" /> Actualización de datos y re-evaluación KYC</p><DatosCliente key={posicion.cliente.id} posicion={posicion} completo /></TabsContent>
                  <TabsContent value="expediente" className="pt-3"><p className="mb-2"><UC id="UC-001" /> Soportes de vinculación en almacenamiento cloud</p><Expediente clienteId={posicion.cliente.id} /></TabsContent>
                  <TabsContent value="transferir" className="pt-3 sm:max-w-md"><p className="mb-2"><UC id="UC-010" /> Transferencia en oficina</p><FormularioTransferencia key={posicion.movimientos[0]?.id} posicion={posicion} canal="OFICINA" /></TabsContent>
                </Tabs>
              </Seccion>
              <Posicion posicion={posicion} />
            </>
          )}
        </div>
      </div>
    </div>
  );
}

function RegistroCliente({ alCrear }: { alCrear: (id: string) => void }) {
  const [f, setF] = useState({ tipo: "NATURAL", documento: "", nombre: "", ciudad: "Barranquilla", email: "", telefono: "", ingresosMensuales: "", actividadEconomica: "", origenFondos: "", esPEP: false });
  const { mensaje, enviando, ejecutar } = useAccion();
  const set = (k: keyof typeof f) => (v: string | boolean) => setF((x) => ({ ...x, [k]: v }));
  const enviar = async () => {
    const r = await ejecutar(() => api<{ id: string; kycEstado: string; kycRiesgo: string }>("/api/clientes", { body: f }), (r) => `Cliente ${r.id} registrado. KYC ${r.kycEstado} · riesgo ${r.kycRiesgo}`);
    if (r) alCrear(r.id);
  };
  return (
    <div className="flex flex-col gap-3">
      <div className="grid grid-cols-2 gap-3">
        <Campo etiqueta="Tipo"><Selector value={f.tipo} onChange={set("tipo")} opciones={[{ valor: "NATURAL", texto: "Persona natural" }, { valor: "JURIDICA", texto: "Persona jurídica" }]} /></Campo>
        <Campo etiqueta="Ciudad"><Selector value={f.ciudad} onChange={set("ciudad")} opciones={CIUDADES.map((c) => ({ valor: c, texto: c }))} /></Campo>
      </div>
      <Campo etiqueta={f.tipo === "NATURAL" ? "Cédula" : "NIT (con dígito de verificación)"}><Input value={f.documento} placeholder={f.tipo === "NATURAL" ? "1045678901" : "900123456-7"} onChange={(e) => set("documento")(e.target.value)} /></Campo>
      <Campo etiqueta={f.tipo === "NATURAL" ? "Nombre completo" : "Razón social"}><Input value={f.nombre} onChange={(e) => set("nombre")(e.target.value)} /></Campo>
      <div className="grid grid-cols-2 gap-3">
        <Campo etiqueta="Email"><Input value={f.email} onChange={(e) => set("email")(e.target.value)} /></Campo>
        <Campo etiqueta="Teléfono"><Input value={f.telefono} onChange={(e) => set("telefono")(e.target.value)} /></Campo>
      </div>
      <Campo etiqueta="Ingresos mensuales (COP)"><Input type="number" value={f.ingresosMensuales} onChange={(e) => set("ingresosMensuales")(e.target.value)} /></Campo>
      <Campo etiqueta="Actividad económica"><Input value={f.actividadEconomica} onChange={(e) => set("actividadEconomica")(e.target.value)} /></Campo>
      <Campo etiqueta="Origen de fondos" ayuda="Sin origen de fondos el KYC queda PENDIENTE"><Input value={f.origenFondos} onChange={(e) => set("origenFondos")(e.target.value)} /></Campo>
      <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={f.esPEP} onChange={(e) => set("esPEP")(e.target.checked)} /> Persona expuesta políticamente (PEP)</label>
      <Button onClick={enviar} disabled={enviando}>Registrar cliente</Button>
      <Mensaje mensaje={mensaje} />
    </div>
  );
}

function AperturaCuenta({ clienteId, corporativo, alCrear }: { clienteId: string; corporativo: boolean; alCrear: () => void }) {
  const [tipo, setTipo] = useState(corporativo ? "CORRIENTE" : "AHORRO");
  const [monto, setMonto] = useState("100000");
  const [sobregiro, setSobregiro] = useState("0");
  const { mensaje, enviando, ejecutar } = useAccion();
  const enviar = async () => {
    const r = await ejecutar(() => api<{ numero: string; tipoTexto: string; saldoTexto: string }>("/api/cuentas", { body: { clienteId, tipo, montoInicial: monto, cupoSobregiro: tipo === "CORRIENTE" ? sobregiro : 0 } }), (r) => `${r.tipoTexto} ${r.numero} abierta con ${r.saldoTexto}`);
    if (r) alCrear();
  };
  return (
    <div className="flex flex-col gap-3 sm:max-w-md">
      <Campo etiqueta="Tipo de cuenta"><Selector value={tipo} onChange={setTipo} opciones={[{ valor: "AHORRO", texto: "UC-002 Cuenta de ahorro" }, { valor: "CORRIENTE", texto: "UC-003 Cuenta corriente" }]} /></Campo>
      <Campo etiqueta="Depósito inicial en efectivo (COP)" ayuda="Mínimo $10.000"><Input type="number" value={monto} onChange={(e) => setMonto(e.target.value)} /></Campo>
      {tipo === "CORRIENTE" && <Campo etiqueta="Cupo de sobregiro (COP)"><Input type="number" value={sobregiro} onChange={(e) => setSobregiro(e.target.value)} /></Campo>}
      <Button onClick={enviar} disabled={enviando}>Abrir cuenta</Button>
      <Mensaje mensaje={mensaje} />
    </div>
  );
}
