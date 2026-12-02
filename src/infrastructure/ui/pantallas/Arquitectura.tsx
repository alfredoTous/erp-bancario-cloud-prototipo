"use client";
import Link from "next/link";
import { useState } from "react";
import { ArrowDown, ArrowRight, CheckCircle2, Database, FileCheck2, Landmark, Radio, ShieldCheck, Workflow } from "lucide-react";
import { Seccion } from "../components/comunes";
import { Button } from "../components/ui/button";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "../components/ui/table";
import { cn } from "../lib/utils";
import { ACTORES, CAPAS_CLEAN, COBERTURA_UC, DOMINIOS, GUION_DEMO, INFRA_PDF } from "./arquitecturaDatos";

/** Mapa de la solución: Clean Architecture, flujo de una operación y cobertura del enunciado. */
export function Arquitectura({ autenticado }: { autenticado: boolean }) {
  const [capa, setCapa] = useState(1);
  const sel = CAPAS_CLEAN.find((c) => c.id === capa)!;
  return (
    <div className="mx-auto flex max-w-6xl flex-col gap-8">
      <header className="flex flex-col gap-4 rounded-2xl bg-gradient-to-br from-primary to-primary/70 p-6 text-primary-foreground md:p-10">
        <div className="flex items-center gap-2 text-sm opacity-90"><Landmark className="size-4" /> Banco Andino · Taller final de Diseño de Software</div>
        <h1 className="text-3xl font-bold tracking-tight md:text-4xl">ERP bancario integral basado en cloud computing</h1>
        <p className="max-w-3xl opacity-90">Prototipo funcional con Clean Architecture para 250.000 clientes personales, 10.000 corporativos, 5 ciudades y 500 colaboradores. Cada operación queda <strong>registrada, validada, contabilizada y auditada</strong>, y además publica un evento.</p>
        <div className="flex flex-wrap gap-2">
          <Link href={autenticado ? "/" : "/login"}><Button variant="secondary" size="lg">{autenticado ? "Ir a mi pantalla" : "Entrar al prototipo"} <ArrowRight /></Button></Link>
          <a href="#cobertura"><Button variant="outline" size="lg" className="border-primary-foreground/40 bg-transparent text-primary-foreground hover:bg-primary-foreground/10">Cobertura UC-001 a UC-020</Button></a>
        </div>
        <div className="grid grid-cols-2 gap-3 pt-2 sm:grid-cols-4">
          {[["20/20", "casos de uso"], ["13", "roles"], ["22", "pantallas"], ["9/9", "dominios funcionales"]].map(([v, t]) => (
            <div key={t} className="rounded-xl bg-primary-foreground/10 p-3"><p className="text-2xl font-bold">{v}</p><p className="text-xs opacity-80">{t}</p></div>
          ))}
        </div>
      </header>

      <Seccion titulo="Clean Architecture: cuatro capas, dependencias hacia adentro" descripcion="Haga clic en un anillo. ESLint (no-restricted-imports) impide que las capas internas importen las externas.">
        <div className="grid items-center gap-6 lg:grid-cols-[minmax(0,420px)_1fr]">
          <div className="relative mx-auto aspect-square w-full max-w-[420px]">
            {[...CAPAS_CLEAN].reverse().map((c) => {
              const tam = 31 + (c.id - 1) * 23;
              return (
                <button
                  key={c.id}
                  onClick={(e) => { e.stopPropagation(); setCapa(c.id); }}
                  className={cn("absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 rounded-full border-4 transition-all", capa === c.id ? "border-foreground/70 shadow-xl" : "border-background")}
                  style={{ width: `${tam}%`, height: `${tam}%`, background: c.color }}
                  aria-label={c.nombre}
                >
                  <span className={cn("absolute left-1/2 -translate-x-1/2 text-[10px] font-semibold whitespace-nowrap text-white drop-shadow sm:text-xs", c.id === 1 ? "top-1/2 -translate-y-1/2" : "top-[3%]")}>{c.id}. {c.nombre}</span>
                </button>
              );
            })}
          </div>
          <div className="flex flex-col gap-3">
            <p className="text-sm font-medium" style={{ color: sel.color }}>CAPA {sel.id}</p>
            <h3 className="text-2xl font-semibold">{sel.nombre}</h3>
            <p className="font-mono text-sm text-muted-foreground">{sel.carpeta}</p>
            <p className="text-sm">{sel.descripcion}</p>
            <div className="flex flex-wrap gap-1.5">
              {sel.elementos.map((e) => <span key={e} className="rounded-md border px-2 py-1 text-xs">{e}</span>)}
            </div>
            <p className="text-xs text-muted-foreground">Regla de dependencia: {sel.id === 1 ? "no importa nada externo." : `solo puede importar capas ${Array.from({ length: sel.id - 1 }, (_, i) => i + 1).join(" y ")}.`}</p>
          </div>
        </div>
      </Seccion>

      <Seccion titulo="Flujo de una operación (ejemplo: transferencia desde la app móvil)">
        <div className="flex flex-col items-stretch gap-2 lg:flex-row lg:items-center">
          {[
            ["App móvil (capa 4)", "Formulario → fetch /api/transferencias"],
            ["API Gateway (capa 4)", "Sesión, rol, identidad activa, SIEM, circuit breaker"],
            ["PagoController (capa 3)", "Valida entrada y llama al caso de uso"],
            ["TransferirFondos (capa 2)", "Orquesta los pasos con puertos"],
            ["Entidades (capa 1)", "Cuenta.retirar, GMF, límites de canal, Asiento.crear"],
          ].map(([t, d], i, arr) => (
            <div key={t} className="flex flex-1 flex-col items-center gap-2 lg:flex-row">
              <div className="w-full rounded-xl border bg-muted/40 p-3 text-center"><p className="text-sm font-medium">{t}</p><p className="text-xs text-muted-foreground">{d}</p></div>
              {i < arr.length - 1 && <><ArrowRight className="hidden size-4 shrink-0 text-muted-foreground lg:block" /><ArrowDown className="size-4 text-muted-foreground lg:hidden" /></>}
            </div>
          ))}
        </div>
        <div className="mt-4 grid gap-2 sm:grid-cols-5">
          {[[Database, "Registrada", "Core Banking + ERP (centro de costo)"], [ShieldCheck, "Validada", "Reglas de dominio + Riesgos/AML"], [FileCheck2, "Contabilizada", "Asiento de partida doble vía bus"], [CheckCircle2, "Auditada", "Registro con hash SHA-256 encadenado"], [Radio, "Evento", "Kafka → Contabilidad, Data Lake, Cloud"]].map(([Icono, t, d]) => {
            const I = Icono as typeof Database;
            return <div key={t as string} className="rounded-xl border p-3"><I className="mb-1 size-5 text-primary" /><p className="text-sm font-medium">{t as string}</p><p className="text-xs text-muted-foreground">{d as string}</p></div>;
          })}
        </div>
        <p className="mt-3 text-xs text-muted-foreground">En el prototipo, cada acción muestra este comprobante en la esquina inferior derecha con los identificadores reales (asiento, auditoría, offset del evento).</p>
      </Seccion>

      <Seccion titulo="Cobertura del catálogo de casos de uso" descripcion="Los 20 casos de uso del enunciado están implementados con pantalla, caso de uso y pruebas">
        <div id="cobertura" className="overflow-x-auto">
          <Table>
            <TableHeader><TableRow><TableHead>ID</TableHead><TableHead>Caso de uso</TableHead><TableHead>Actor</TableHead><TableHead>Pantalla</TableHead><TableHead>Qué se puede hacer</TableHead><TableHead>Archivo (src/application/casos-de-uso)</TableHead></TableRow></TableHeader>
            <TableBody>
              {COBERTURA_UC.map((u) => (
                <TableRow key={u.id}>
                  <TableCell className="font-mono text-xs font-semibold"><span className="inline-flex items-center gap-1"><CheckCircle2 className="size-3.5 text-emerald-600" />{u.id}</span></TableCell>
                  <TableCell className="font-medium whitespace-normal">{u.nombre}</TableCell>
                  <TableCell className="text-xs">{u.actor}</TableCell>
                  <TableCell className="font-mono text-xs">{u.pantalla}</TableCell>
                  <TableCell className="max-w-sm text-xs whitespace-normal text-muted-foreground">{u.detalle}</TableCell>
                  <TableCell className="font-mono text-[11px] whitespace-normal">{u.archivo}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      </Seccion>

      <div className="grid gap-6 lg:grid-cols-2">
        <Seccion titulo="Arquitectura funcional (9 dominios)">
          <ul className="flex flex-col gap-2">
            {DOMINIOS.map((d) => (
              <li key={d.n} className="flex gap-3 rounded-lg border p-2 text-sm">
                <span className="flex size-7 shrink-0 items-center justify-center rounded-full bg-primary/10 font-semibold text-primary">{d.n}</span>
                <span><span className="font-medium">{d.nombre}</span><span className="block text-xs text-muted-foreground">{d.items}</span><span className="block font-mono text-[11px] text-muted-foreground">{d.pantallas.join(" · ")}</span></span>
              </li>
            ))}
          </ul>
        </Seccion>
        <Seccion titulo="Actores del enunciado → roles del prototipo">
          <Table>
            <TableBody>
              {ACTORES.map(([actor, rol, pantallas]) => (
                <TableRow key={rol}><TableCell className="font-medium">{actor}</TableCell><TableCell className="text-xs whitespace-normal text-muted-foreground">{pantallas}</TableCell></TableRow>
              ))}
            </TableBody>
          </Table>
        </Seccion>
      </div>

      <Seccion titulo="Componentes de infraestructura esperados → cómo se representan" descripcion="Arquitectura Cloud First / Cloud Native">
        <div className="overflow-x-auto">
          <Table>
            <TableHeader><TableRow><TableHead>Capa</TableHead><TableHead>Componentes del enunciado</TableHead><TableHead>En el prototipo</TableHead></TableRow></TableHeader>
            <TableBody>
              {INFRA_PDF.map((i) => <TableRow key={i.capa}><TableCell className="font-medium">{i.capa}</TableCell><TableCell className="text-xs whitespace-normal">{i.esperado}</TableCell><TableCell className="text-xs whitespace-normal text-muted-foreground">{i.prototipo}</TableCell></TableRow>)}
            </TableBody>
          </Table>
        </div>
      </Seccion>

      <Seccion titulo="Guion sugerido para la demostración" descripcion="Use el selector de cambio rápido de rol del menú lateral">
        <ol className="flex flex-col gap-2">
          {GUION_DEMO.map((g, i) => <li key={i} className="flex gap-3 text-sm"><Workflow className="mt-0.5 size-4 shrink-0 text-primary" /><span><strong>{i + 1}.</strong> {g}</span></li>)}
        </ol>
      </Seccion>
    </div>
  );
}
