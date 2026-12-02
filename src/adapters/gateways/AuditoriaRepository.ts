import type { IRegistroAuditoria, ResultadoIntegridad } from "@/application/puertos";
import { Auditoria } from "@/domain/Auditoria";

const GENESIS = "0".repeat(64);

async function sha256(texto: string): Promise<string> {
  const datos = new TextEncoder().encode(texto);
  const digest = await globalThis.crypto.subtle.digest("SHA-256", datos);
  return [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

/**
 * Registro de auditoría append-only con hash encadenado SHA-256: cada registro guarda el hash
 * del anterior, así que cualquier alteración posterior rompe la cadena y se detecta.
 */
export class AuditoriaRepository implements IRegistroAuditoria {
  private registros: Auditoria[] = [];
  private cola: Promise<void> = Promise.resolve();

  async registrar(r: Auditoria): Promise<void> {
    // Se serializa el sellado para que la cadena respete el orden de llegada.
    this.cola = this.cola.then(async () => {
      const anterior = this.registros.at(-1)?.hash ?? GENESIS;
      r.sellar(anterior, await sha256(anterior + r.contenidoCanonico));
      this.registros.push(r);
    });
    await this.cola;
  }

  async listar() {
    return [...this.registros];
  }

  async verificarIntegridad(): Promise<ResultadoIntegridad> {
    let anterior = GENESIS;
    for (let i = 0; i < this.registros.length; i++) {
      const r = this.registros[i];
      const esperado = await sha256(anterior + r.contenidoCanonico);
      if (r.hashAnterior !== anterior || r.hash !== esperado) {
        return { integra: false, total: this.registros.length, verificados: i, primerRegistroAlterado: r.id };
      }
      anterior = r.hash;
    }
    return { integra: true, total: this.registros.length, verificados: this.registros.length };
  }

  private originales = new Map<string, string>();

  async pruebaDeManipulacion(id: string, revertir: boolean): Promise<boolean> {
    const r = this.registros.find((x) => x.id === id) as unknown as { detalle: string } | undefined;
    if (!r) return false;
    if (revertir) {
      const original = this.originales.get(id);
      if (original === undefined) return false;
      r.detalle = original;
      this.originales.delete(id);
    } else if (!this.originales.has(id)) {
      this.originales.set(id, r.detalle);
      r.detalle = r.detalle + " [ALTERADO POR PRUEBA]";
    }
    return true;
  }
}
