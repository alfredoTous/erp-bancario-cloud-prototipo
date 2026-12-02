import { describe, expect, it } from "vitest";
import { Credito } from "@/domain/Credito";

const fecha = new Date("2026-01-15T12:00:00");
const nuevo = (monto = 12_000_000, plazo = 12) =>
  Credito.solicitar({ clienteId: "CLI-1", tipo: "LIBRE_INVERSION", monto, plazoMeses: plazo, score: 700, fecha });

describe("Crédito - sistema francés", () => {
  it("calcula la cuota fija con la fórmula del sistema francés", () => {
    const i = 0.01;
    // 1.000.000 a 12 meses al 1% mensual => 88.849 (valor de tabla financiera)
    expect(Credito.calcularCuotaFrancesa(1_000_000, i, 12)).toBe(88849);
  });

  it("convierte tasa EA a mensual equivalente", () => {
    expect(Credito.tasaMensual(0.12)).toBeCloseTo(0.009489, 6);
  });

  it("la tabla de amortización amortiza exactamente el capital y la cuota es constante", () => {
    const tabla = Credito.generarTablaAmortizacion(12_000_000, 0.22, 12, fecha);
    expect(tabla).toHaveLength(12);
    expect(tabla.reduce((s, c) => s + c.capital, 0)).toBe(12_000_000);
    expect(tabla.at(-1)!.saldoDespues).toBe(0);
    const cuota = tabla[0].valorCuota;
    tabla.slice(0, -1).forEach((c) => expect(c.valorCuota).toBe(cuota));
    // el interés decrece y el abono a capital crece
    expect(tabla[0].interes).toBeGreaterThan(tabla[11].interes);
    expect(tabla[0].capital).toBeLessThan(tabla[11].capital);
  });

  it("valida rangos de monto y plazo por producto", () => {
    expect(() => nuevo(500_000)).toThrow(/Monto fuera de rango/);
    expect(() => nuevo(5_000_000, 100)).toThrow(/Plazo fuera de rango/);
  });

  it("respeta el ciclo de vida solicitado -> aprobado -> desembolsado -> cancelado", () => {
    const c = nuevo(3_000_000, 6);
    expect(() => c.desembolsar("CTA-1", fecha)).toThrow(/APROBADOS/);
    c.aprobar("analista");
    c.desembolsar("CTA-1", fecha);
    expect(c.estado).toBe("DESEMBOLSADO");
    expect(c.saldoCapital).toBe(3_000_000);
    for (let n = 0; n < 6; n++) c.pagarSiguienteCuota(fecha);
    expect(c.estado).toBe("CANCELADO");
    expect(c.saldoCapital).toBe(0);
    expect(() => c.pagarSiguienteCuota(fecha)).toThrow();
  });

  it("marca cuotas vencidas según la fecha", () => {
    const c = nuevo(3_000_000, 6);
    c.aprobar("a");
    c.desembolsar("CTA-1", fecha);
    const vencidas = c.actualizarMora(new Date("2026-04-20T12:00:00"));
    expect(vencidas).toBe(3); // cuotas de feb, mar y abr
    expect(c.cuotasVencidas).toBe(3);
  });

  it("no se puede rechazar sin motivo", () => {
    expect(() => nuevo().rechazar("")).toThrow(/motivo/);
  });
});
