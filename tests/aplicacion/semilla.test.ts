import { describe, expect, it } from "vitest";
import { crearContenedor } from "@/infrastructure/contenedor";
import { sembrarDatos } from "@/infrastructure/semilla/datosSemilla";

describe("Datos semilla", () => {
  it("cargan 30 clientes, 5 CDT, 10 créditos en varios estados y la contabilidad cuadra", async () => {
    const c = crearContenedor();
    await sembrarDatos(c);
    const clientes = await c.d.core.listarClientes();
    const creditos = await c.d.core.listarCreditos();
    const estados = creditos.reduce<Record<string, number>>((m, cr) => ({ ...m, [cr.estado]: (m[cr.estado] ?? 0) + 1 }), {});
    const balance = await c.d.contabilidad.balanceComprobacion();
    const alertas = await c.d.riesgos.listarAlertas();
    expect(clientes).toHaveLength(30);
    expect(new Set(clientes.map((x) => x.ciudad)).size).toBe(5);
    expect(await c.d.core.listarCDTs()).toHaveLength(5);
    expect(creditos).toHaveLength(10);
    expect(Object.keys(estados).length).toBeGreaterThanOrEqual(4);
    expect(balance.cuadra).toBe(true);
    expect(alertas.length).toBeGreaterThan(0);
  });
});
