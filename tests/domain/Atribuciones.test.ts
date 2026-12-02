import { describe, expect, it } from "vitest";
import { instanciaRequerida, verificarAtribucion } from "@/domain/Atribuciones";

describe("Atribuciones de aprobación", () => {
  it("el analista aprueba hasta 100 millones", () => {
    expect(() => verificarAtribucion("ANALISTA_CREDITO", 100_000_000)).not.toThrow();
    expect(() => verificarAtribucion("ANALISTA_CREDITO", 100_000_001)).toThrow(/Gerente de oficina/);
  });

  it("sobre 500 millones solo el comité (director financiero)", () => {
    expect(() => verificarAtribucion("GERENTE_OFICINA", 600_000_000)).toThrow(/Comité/);
    expect(() => verificarAtribucion("DIRECTOR_FINANCIERO", 2_000_000_000)).not.toThrow();
    expect(instanciaRequerida(600_000_000)).toMatch(/Comité/);
  });

  it("roles sin atribución no aprueban", () => {
    expect(() => verificarAtribucion("CAJERO", 1)).toThrow(/no tiene atribuciones/);
  });
});
