"use client";
import { useState } from "react";
import { Check, KeyRound, Lock, ShieldCheck, Unlock, UserPlus, Users } from "lucide-react";
import { CIUDADES } from "@/domain/comunes";
import { NOMBRE_ROL, Rol, ROLES } from "@/domain/Usuario";
import { matrizPermisos } from "../../gateway/politicas";
import { Campo, Cargando, Encabezado, EnVivo, Estado, Kpi, Mensaje, Selector, Seccion, UC } from "../components/comunes";
import { BarrasH } from "../components/graficos";
import { Button } from "../components/ui/button";
import { Input } from "../components/ui/input";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "../components/ui/table";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "../components/ui/tabs";
import { useAccion, useDatos } from "../hooks/useDatos";
import { api } from "../lib/api";

interface UsuarioVM { usuario: string; nombre: string; rol: Rol; rolTexto: string; ciudad: string; activo: boolean; mfa: boolean; requiereMFA: boolean; ultimoAcceso: string; intentosFallidos: number }
interface UsuariosVM { usuarios: UsuarioVM[]; total: number; porRol: Record<string, number>; bloqueados: number; sinMFA: number }
interface AccesoVM { id: string; fecha: string; usuario: string; rol: string; accion: string; recurso: string; resultado: string; detalle: string; ip: string }
interface AccesosVM { accesos: AccesoVM[]; denegados: number; fallidos: number; total: number }
const INTERNOS = ROLES.filter((r) => !r.startsWith("CLIENTE"));

/** UC-015 Gestionar identidades y accesos. */
export function Seguridad({ rol }: { rol: Rol }) {
  const puede = rol === "OFICIAL_SEGURIDAD";
  return (
    <div>
      <Encabezado titulo="Identidades y accesos" descripcion="Directorio de colaboradores, MFA, bloqueo, segregación de funciones y registro de accesos (SIEM)" acciones={<UC id="UC-015" />} />
      <Tabs defaultValue="usuarios">
        <TabsList>
          <TabsTrigger value="usuarios">Usuarios</TabsTrigger>
          <TabsTrigger value="accesos">Registro de accesos (SIEM)</TabsTrigger>
          <TabsTrigger value="matriz">Matriz de permisos</TabsTrigger>
        </TabsList>
        <TabsContent value="usuarios" className="pt-4"><Usuarios puede={puede} /></TabsContent>
        <TabsContent value="accesos" className="pt-4"><Accesos /></TabsContent>
        <TabsContent value="matriz" className="pt-4"><Matriz /></TabsContent>
      </Tabs>
    </div>
  );
}

function Usuarios({ puede }: { puede: boolean }) {
  const [f, setF] = useState({ texto: "", rol: "", ciudad: "" });
  const qs = new URLSearchParams(Object.entries(f).filter(([, v]) => v)).toString();
  const { data, error } = useDatos<UsuariosVM>(`/api/seguridad/usuarios?${qs}`);
  const { mensaje, enviando, ejecutar } = useAccion();
  const [nuevo, setNuevo] = useState({ usuario: "", nombre: "", rol: "CAJERO", ciudad: "Barranquilla" });
  const accion = (usuario: string, a: string, rolNuevo?: string) => ejecutar(() => api<UsuarioVM>(`/api/seguridad/usuarios/${usuario}`, { body: { accion: a, rol: rolNuevo } }), (u) => `${u.usuario}: ${u.activo ? "activo" : "bloqueado"} · ${u.rolTexto} · MFA ${u.mfa ? "sí" : "no"}`);
  if (!data) return <Cargando error={error} />;
  return (
    <div className="flex flex-col gap-6">
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Kpi titulo="Colaboradores" valor={data.total} icono={<Users />} detalle="5 ciudades" />
        <Kpi titulo="Bloqueados" valor={data.bloqueados} icono={<Lock />} tono={data.bloqueados ? "alerta" : "ok"} />
        <Kpi titulo="Sin MFA" valor={data.sinMFA} icono={<KeyRound />} tono={data.sinMFA ? "alerta" : "ok"} detalle="Riesgo de acceso" />
        <Kpi titulo="Cobertura MFA" valor={`${(((data.total - data.sinMFA) / Math.max(1, data.total)) * 100).toFixed(1)} %`} icono={<ShieldCheck />} />
      </div>
      <div className="grid gap-6 lg:grid-cols-[1fr_340px]">
        <Seccion titulo="Directorio" accion={<span className="text-xs text-muted-foreground">{data.usuarios.length} mostrados</span>}>
          <div className="mb-3 flex flex-wrap gap-2">
            <Input className="w-56" placeholder="Buscar usuario o nombre…" value={f.texto} onChange={(e) => setF({ ...f, texto: e.target.value })} />
            <Selector className="w-48" value={f.rol} onChange={(v) => setF({ ...f, rol: v })} vacio="Todos los roles" opciones={INTERNOS.map((r) => ({ valor: r, texto: NOMBRE_ROL[r] }))} />
            <Selector className="w-40" value={f.ciudad} onChange={(v) => setF({ ...f, ciudad: v })} vacio="Todas las ciudades" opciones={CIUDADES.map((c) => ({ valor: c, texto: c }))} />
          </div>
          <Mensaje mensaje={mensaje} />
          <div className="mt-2 max-h-[34rem] overflow-auto">
            <Table>
              <TableHeader><TableRow><TableHead>Usuario</TableHead><TableHead>Rol</TableHead><TableHead>Estado</TableHead><TableHead>MFA</TableHead><TableHead>Último acceso</TableHead>{puede && <TableHead>Acciones</TableHead>}</TableRow></TableHeader>
              <TableBody>
                {data.usuarios.map((u) => (
                  <TableRow key={u.usuario}>
                    <TableCell><div className="font-medium">{u.nombre}</div><div className="font-mono text-xs text-muted-foreground">{u.usuario} · {u.ciudad}</div></TableCell>
                    <TableCell>
                      {puede ? <Selector className="w-44" value={u.rol} onChange={(v) => void accion(u.usuario, "CAMBIAR_ROL", v)} opciones={INTERNOS.map((r) => ({ valor: r, texto: NOMBRE_ROL[r] }))} /> : <span className="text-xs">{u.rolTexto}</span>}
                    </TableCell>
                    <TableCell><Estado valor={u.activo ? "ACTIVA" : "BLOQUEADA"} texto={u.activo ? "Activo" : "Bloqueado"} />{u.intentosFallidos > 0 && <div className="text-[10px] text-red-600">{u.intentosFallidos} intento(s) fallido(s)</div>}</TableCell>
                    <TableCell>{u.mfa ? <Check className="size-4 text-emerald-600" /> : <span className="text-xs text-amber-600">No</span>}{u.requiereMFA && <div className="text-[10px] text-muted-foreground">obligatorio</div>}</TableCell>
                    <TableCell className="text-xs">{u.ultimoAcceso}</TableCell>
                    {puede && (
                      <TableCell>
                        <div className="flex gap-1">
                          {u.activo ? <Button size="icon-xs" variant="outline" aria-label="Bloquear" disabled={enviando} onClick={() => accion(u.usuario, "BLOQUEAR")}><Lock /></Button> : <Button size="icon-xs" variant="outline" aria-label="Desbloquear" disabled={enviando} onClick={() => accion(u.usuario, "DESBLOQUEAR")}><Unlock /></Button>}
                          <Button size="xs" variant="ghost" disabled={enviando} onClick={() => accion(u.usuario, u.mfa ? "DESACTIVAR_MFA" : "ACTIVAR_MFA")}>{u.mfa ? "Quitar MFA" : "Exigir MFA"}</Button>
                        </div>
                      </TableCell>
                    )}
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        </Seccion>
        <div className="flex flex-col gap-6">
          {puede && (
            <Seccion titulo="Alta de colaborador">
              <div className="flex flex-col gap-3">
                <Campo etiqueta="Usuario" ayuda="nombre.apellido"><Input value={nuevo.usuario} onChange={(e) => setNuevo({ ...nuevo, usuario: e.target.value })} /></Campo>
                <Campo etiqueta="Nombre completo"><Input value={nuevo.nombre} onChange={(e) => setNuevo({ ...nuevo, nombre: e.target.value })} /></Campo>
                <Campo etiqueta="Rol"><Selector value={nuevo.rol} onChange={(v) => setNuevo({ ...nuevo, rol: v })} opciones={INTERNOS.map((r) => ({ valor: r, texto: NOMBRE_ROL[r] }))} /></Campo>
                <Campo etiqueta="Ciudad"><Selector value={nuevo.ciudad} onChange={(v) => setNuevo({ ...nuevo, ciudad: v })} opciones={CIUDADES.map((c) => ({ valor: c, texto: c }))} /></Campo>
                <Button disabled={enviando} onClick={() => ejecutar(() => api<UsuarioVM>("/api/seguridad/usuarios", { body: nuevo }), (u) => `Usuario ${u.usuario} creado con MFA`)}><UserPlus /> Crear</Button>
              </div>
            </Seccion>
          )}
          <Seccion titulo="Planta por rol">
            <BarrasH datos={Object.entries(data.porRol).sort((a, b) => b[1] - a[1]).map(([r, n]) => ({ etiqueta: NOMBRE_ROL[r as Rol] ?? r, valor: n }))} />
          </Seccion>
          <p className="text-xs text-muted-foreground">Prueba sugerida: bloquee a <span className="font-mono">maria.rodriguez</span> (cajera) y luego intente entrar como Cajero desde el login o el cambio rápido de rol.</p>
        </div>
      </div>
    </div>
  );
}

function Accesos() {
  const [resultado, setResultado] = useState("");
  const { data, error, actualizado, cargando } = useDatos<AccesosVM>(`/api/seguridad/accesos?resultado=${resultado}`, { intervaloMs: 4000 });
  if (!data) return <Cargando error={error} />;
  return (
    <div className="flex flex-col gap-6">
      <div className="grid grid-cols-3 gap-3">
        <Kpi titulo="Eventos registrados" valor={data.total} />
        <Kpi titulo="Denegados por el gateway" valor={data.denegados} tono={data.denegados ? "alerta" : "ok"} />
        <Kpi titulo="Logins fallidos" valor={data.fallidos} tono={data.fallidos ? "peligro" : "ok"} />
      </div>
      <Seccion titulo="Registro de accesos" accion={
        <div className="flex items-center gap-2">
          <EnVivo actualizado={actualizado} cargando={cargando} />
          {["", "PERMITIDO", "DENEGADO", "FALLIDO"].map((r) => <Button key={r} size="xs" variant={resultado === r ? "default" : "outline"} onClick={() => setResultado(r)}>{r ? r.toLowerCase() : "todos"}</Button>)}
        </div>
      }>
        <div className="max-h-[36rem] overflow-auto">
          <Table>
            <TableHeader><TableRow><TableHead>Fecha</TableHead><TableHead>Usuario</TableHead><TableHead>Acción / recurso</TableHead><TableHead>Resultado</TableHead><TableHead>Detalle</TableHead></TableRow></TableHeader>
            <TableBody>
              {data.accesos.map((a) => (
                <TableRow key={a.id}>
                  <TableCell className="text-xs whitespace-nowrap">{a.fecha}</TableCell>
                  <TableCell><div className="font-mono text-xs">{a.usuario}</div><div className="text-[10px] text-muted-foreground">{a.rol} · {a.ip}</div></TableCell>
                  <TableCell className="font-mono text-xs">{a.accion} {a.recurso}</TableCell>
                  <TableCell><Estado valor={a.resultado} /></TableCell>
                  <TableCell className="max-w-xs text-xs whitespace-normal text-muted-foreground">{a.detalle}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      </Seccion>
    </div>
  );
}

function Matriz() {
  const matriz = matrizPermisos();
  return (
    <Seccion titulo="Matriz rol × pantalla" descripcion="Política aplicada por el API Gateway (src/infrastructure/gateway/politicas.ts)">
      <div className="overflow-x-auto">
        <table className="w-full text-xs">
          <thead>
            <tr><th className="sticky left-0 bg-card p-2 text-left">Pantalla</th>{ROLES.map((r) => <th key={r} className="p-1 align-bottom font-medium [writing-mode:vertical-rl] rotate-180 text-muted-foreground">{NOMBRE_ROL[r]}</th>)}</tr>
          </thead>
          <tbody>
            {matriz.map((p) => (
              <tr key={p.ruta} className="border-t">
                <td className="sticky left-0 bg-card p-2"><span className="font-medium">{p.titulo}</span><span className="block text-[10px] text-muted-foreground">{p.grupo}</span></td>
                {ROLES.map((r) => <td key={r} className="p-1 text-center">{p.roles.includes(r) ? <span className="inline-block size-4 rounded bg-primary/80" title="Permitido" /> : <span className="inline-block size-4 rounded bg-muted" />}</td>)}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </Seccion>
  );
}
