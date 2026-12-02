"use client";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { Landmark } from "lucide-react";
import { Rol } from "@/domain/Usuario";
import { Campo, Mensaje, Selector } from "../components/comunes";
import { Button } from "../components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "../components/ui/card";
import { useAccion, useDatos } from "../hooks/useDatos";
import { api } from "../lib/api";

interface Opciones {
  roles: { rol: Rol; nombre: string; usuario: string | null }[];
  clientes: { id: string; nombre: string; tipo: "NATURAL" | "JURIDICA"; ciudad: string }[];
}

export function Login() {
  const router = useRouter();
  const { data, error } = useDatos<Opciones>("/api/sesion/opciones");
  const [rol, setRol] = useState<Rol>("CLIENTE_PERSONAL");
  const [clienteId, setClienteId] = useState("");
  const { mensaje, enviando, ejecutar } = useAccion();

  const esCliente = rol === "CLIENTE_PERSONAL" || rol === "CLIENTE_CORPORATIVO";
  const clientes = useMemo(
    () => (data?.clientes ?? []).filter((c) => c.tipo === (rol === "CLIENTE_PERSONAL" ? "NATURAL" : "JURIDICA")),
    [data, rol],
  );
  const seleccionado = clienteId && clientes.some((c) => c.id === clienteId) ? clienteId : clientes[0]?.id ?? "";

  const entrar = async () => {
    const r = await ejecutar(
      () => api<{ inicio: string }>("/api/sesion", { body: { rol, clienteId: esCliente ? seleccionado : undefined } }),
      () => "Sesión iniciada",
    );
    if (r) {
      router.push(r.inicio);
      router.refresh();
    }
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-muted/40 p-4">
      <Card className="w-full max-w-md">
        <CardHeader>
          <div className="mb-2 flex size-10 items-center justify-center rounded-xl bg-primary text-primary-foreground"><Landmark className="size-5" /></div>
          <CardTitle className="text-xl">Banco Andino · ERP bancario</CardTitle>
          <CardDescription>Login simulado: elija un rol para entrar. El API Gateway autoriza cada pantalla y cada API según ese rol.</CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-4">
          {!data && <p className="text-sm text-muted-foreground">{error ?? "Cargando datos semilla…"}</p>}
          {data && (
            <>
              <Campo etiqueta="Rol">
                <Selector value={rol} onChange={(v) => setRol(v as Rol)} opciones={data.roles.map((r) => ({ valor: r.rol, texto: r.usuario ? `${r.nombre} — ${r.usuario}` : r.nombre }))} />
              </Campo>
              {esCliente && (
                <Campo etiqueta={rol === "CLIENTE_PERSONAL" ? "Cliente (persona natural)" : "Empresa (persona jurídica)"}>
                  <Selector value={seleccionado} onChange={setClienteId} opciones={clientes.map((c) => ({ valor: c.id, texto: `${c.nombre} · ${c.ciudad}` }))} />
                </Campo>
              )}
              <Button onClick={entrar} disabled={enviando} size="lg">Ingresar</Button>
              <Mensaje mensaje={mensaje?.tipo === "error" ? mensaje : null} />
            </>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
