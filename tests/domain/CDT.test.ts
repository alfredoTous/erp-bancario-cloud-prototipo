import { describe, expect, it } from "vitest";
import { CDT } from "@/domain/CDT";

describe("CDT", () => {
  it("calcula el interés a plazo con tasa efectiva anual", () => {
    // 10.000.000 a 360 días al 10,5% EA => 10.000.000 * (1.105^(360/365) - 1)
    const esperado = Math.round(10_000_000 * (Math.pow(1.105, 360 / 365) - 1));
    expect(CDT.calcularInteres(10_000_000, 0.105, 360)).toBe(esperado);
    expect(esperado).toBe(1034897);
  });

  it("asigna la tasa según el plazo y calcula valor y fecha de vencimiento", () => {
    const cdt = CDT.constituir({ clienteId: "CLI-1", monto: 5_000_000, plazoDias: 180, fecha: new Date("2026-01-01T12:00:00") });
    expect(cdt.tasaEA).toBe(0.1);
    expect(cdt.valorAlVencimiento).toBe(5_000_000 + cdt.interesAlVencimiento);
    expect(cdt.fechaVencimiento.toISOString().slice(0, 10)).toBe("2026-06-30");
  });

  it("valida monto mínimo y plazos permitidos", () => {
    expect(() => CDT.constituir({ clienteId: "c", monto: 999_999, plazoDias: 90, fecha: new Date() })).toThrow(/mínimo/);
    expect(() => CDT.constituir({ clienteId: "c", monto: 2_000_000, plazoDias: 45, fecha: new Date() })).toThrow(/Plazo/);
  });
});
