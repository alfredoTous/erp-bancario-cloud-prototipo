import { describe, expect, it } from "vitest";
import { crearContenedor } from "@/infrastructure/contenedor";
import { sembrarDatos } from "@/infrastructure/semilla/datosSemilla";

describe("Datos semilla", () => {
  it("cargan clientes, productos, colaboradores y dejan los sistemas conciliados", async () => {
    const c = crearContenedor();
    await sembrarDatos(c);
    const clientes = await c.d.core.listarClientes();
    const creditos = await c.d.core.listarCreditos();
    const estados = new Set(creditos.map((cr) => cr.estado));
    expect(clientes).toHaveLength(30);
    expect(new Set(clientes.map((x) => x.ciudad)).size).toBe(5);
    expect(await c.d.core.listarCDTs()).toHaveLength(5);
    expect(creditos.length).toBeGreaterThanOrEqual(10);
    expect([...estados].sort()).toEqual(["APROBADO", "CANCELADO", "DESEMBOLSADO", "RECHAZADO", "SOLICITADO"]);
    expect(await c.d.identidades.listarUsuarios()).toHaveLength(500);
    expect((await c.d.contabilidad.balanceComprobacion()).cuadra).toBe(true);
    expect((await c.d.riesgos.listarAlertas()).length).toBeGreaterThan(0);

    const calificaciones = new Set((await c.casos.consultarCartera.ejecutar()).items.map((i) => i.calificacion));
    expect(calificaciones.has("D") || calificaciones.has("E")).toBe(true);

    const conciliacion = await c.casos.ejecutarConciliacion.ejecutar({ usuario: "test", rol: "DIRECTOR_FINANCIERO" });
    expect(conciliacion.partidas.filter((p) => !p.conciliada)).toEqual([]);
    expect((await c.d.auditoria.verificarIntegridad()).integra).toBe(true);
  });
});
