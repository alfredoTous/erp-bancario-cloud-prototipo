import { describe, expect, it } from "vitest";
import { Cliente, DatosCliente } from "@/domain/Cliente";

const base: DatosCliente = { tipo: "NATURAL", documento: "1045678901", nombre: "Ana Pérez", ciudad: "Barranquilla", email: "a@x.co", telefono: "300", ingresosMensuales: 4_000_000, actividadEconomica: "Empleada", origenFondos: "Salario" };

describe("Cliente - KYC", () => {
  it("queda VERIFICADO con información completa", () => {
    const c = Cliente.registrar(base, new Date());
    expect(c.kyc.estado).toBe("VERIFICADO");
    expect(c.kyc.nivelRiesgo).toBe("BAJO");
  });

  it("queda PENDIENTE sin origen de fondos", () => {
    const c = Cliente.registrar({ ...base, origenFondos: "" }, new Date());
    expect(c.kyc.estado).toBe("PENDIENTE");
    expect(() => c.asegurarKYCVerificado()).toThrow(/KYC/);
  });

  it("PEP eleva el riesgo a ALTO", () => {
    expect(Cliente.registrar({ ...base, esPEP: true }, new Date()).kyc.nivelRiesgo).toBe("ALTO");
  });

  it("persona jurídica requiere NIT", () => {
    expect(() => Cliente.registrar({ ...base, tipo: "JURIDICA" }, new Date())).toThrow(/NIT/);
    expect(Cliente.registrar({ ...base, tipo: "JURIDICA", documento: "900123456-7" }, new Date()).id).toMatch(/^EMP-/);
  });
});
