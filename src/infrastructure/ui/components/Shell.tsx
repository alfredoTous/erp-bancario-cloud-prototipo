"use client";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { ReactNode, useState } from "react";
import { Landmark, LogOut, Menu, X } from "lucide-react";
import { NOMBRE_ROL } from "@/domain/Usuario";
import { PAGINAS } from "../../gateway/politicas";
import type { Sesion } from "../../gateway/sesion";
import { Button } from "./ui/button";
import { cn } from "../lib/utils";

/** Layout responsive: menú lateral en escritorio, barra superior con menú desplegable en móvil. */
export function Shell({ sesion, children }: { sesion: Sesion; children: ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const [abierto, setAbierto] = useState(false);
  const paginas = PAGINAS.filter((p) => p.roles.includes(sesion.rol));

  const salir = async () => {
    await fetch("/api/sesion", { method: "DELETE" });
    router.push("/login");
    router.refresh();
  };

  const nav = (
    <nav className="flex flex-col gap-1">
      {paginas.map((p) => (
        <Link
          key={p.ruta}
          href={p.ruta}
          onClick={() => setAbierto(false)}
          className={cn(
            "rounded-lg px-3 py-2 text-sm transition-colors hover:bg-sidebar-accent",
            pathname.startsWith(p.ruta) ? "bg-sidebar-accent font-medium text-sidebar-accent-foreground" : "text-sidebar-foreground/80",
          )}
        >
          <span className="block">{p.titulo}</span>
          <span className="block text-xs text-muted-foreground">{p.descripcion}</span>
        </Link>
      ))}
    </nav>
  );

  const usuario = (
    <div className="flex flex-col gap-2 border-t border-sidebar-border pt-4">
      <div className="text-sm">
        <p className="font-medium">{sesion.nombre}</p>
        <p className="text-xs text-muted-foreground">{NOMBRE_ROL[sesion.rol]} · {sesion.usuario}</p>
      </div>
      <Button variant="outline" size="sm" onClick={salir}><LogOut /> Cambiar de rol</Button>
    </div>
  );

  return (
    <div className="flex min-h-screen flex-col md:flex-row">
      <aside className="hidden w-64 shrink-0 flex-col justify-between gap-6 border-r border-sidebar-border bg-sidebar p-4 md:flex md:sticky md:top-0 md:h-screen">
        <div className="flex flex-col gap-6 overflow-y-auto">
          <Marca />
          {nav}
        </div>
        {usuario}
      </aside>
      <header className="sticky top-0 z-20 flex items-center justify-between border-b bg-sidebar px-4 py-3 md:hidden">
        <Marca />
        <Button variant="ghost" size="icon" aria-label="Menú" onClick={() => setAbierto(!abierto)}>{abierto ? <X /> : <Menu />}</Button>
      </header>
      {abierto && (
        <div className="flex flex-col gap-4 border-b bg-sidebar p-4 md:hidden">
          {nav}
          {usuario}
        </div>
      )}
      <main className="min-w-0 flex-1 px-4 py-6 md:px-8">{children}</main>
    </div>
  );
}

function Marca() {
  return (
    <div className="flex items-center gap-2">
      <span className="flex size-8 items-center justify-center rounded-lg bg-primary text-primary-foreground"><Landmark className="size-4" /></span>
      <div className="leading-tight">
        <p className="text-sm font-semibold">Banco Andino</p>
        <p className="text-xs text-muted-foreground">ERP bancario · prototipo</p>
      </div>
    </div>
  );
}
