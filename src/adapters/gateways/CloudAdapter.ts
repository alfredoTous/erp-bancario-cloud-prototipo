import type { Documento, EstadoServicio, IBusEventos, ICloud, Notificacion } from "@/application/puertos";
import { EventoDominio, Topico } from "@/domain/Evento";

const MENSAJES: Partial<Record<Topico, (e: EventoDominio) => [string, string]>> = {
  "cuenta.abierta": (e) => ["Bienvenido a su nueva cuenta", `Su cuenta ${e.datos.tipo} ${e.datos.numero} está activa.`],
  "cdt.constituido": (e) => ["CDT constituido", `Constituyó un CDT por $${Number(e.datos.monto).toLocaleString("es-CO")} a ${e.datos.plazoDias} días.`],
  "credito.solicitado": (e) => ["Solicitud recibida", `Recibimos su solicitud de crédito ${e.datos.creditoId}; está en estudio.`],
  "credito.aprobado": (e) => ["¡Crédito aprobado!", `Su crédito ${e.datos.creditoId} fue aprobado y será desembolsado pronto.`],
  "credito.desembolsado": (e) => ["Crédito desembolsado", `Abonamos $${Number(e.datos.monto).toLocaleString("es-CO")} en su cuenta. Cuota: $${Number(e.datos.valorCuota).toLocaleString("es-CO")}.`],
  "pago.registrado": (e) => ["Transacción registrada", `${String(e.datos.tipoPago).replace("_", " ").toLowerCase()} por $${Number(e.datos.monto).toLocaleString("es-CO")}.`],
  "transferencia.realizada": (e) => ["Transferencia exitosa", `Transferiste $${Number(e.datos.monto).toLocaleString("es-CO")} a la cuenta ${e.datos.cuentaDestino}.`],
  "cdt.redimido": (e) => ["CDT redimido", `Se abonaron $${Number(e.datos.total).toLocaleString("es-CO")} por la redención de tu CDT.`],
  "cobranza.gestionada": (e) => ["Recordatorio de pago", `Tu crédito ${e.datos.creditoId} presenta ${e.datos.diasMora} días de mora. Ponte al día para evitar reportes.`],
  "nomina.procesada": (e) => ["Nómina procesada", `Se dispersaron ${e.datos.exitosas} pagos por $${Number(e.datos.total).toLocaleString("es-CO")}.`],
  "cliente.actualizado": () => ["Datos actualizados", "Actualizamos tu información. Si no fuiste tú, comunícate con nosotros."],
};

/** Adaptador de servicios cloud simulados: notificaciones (email/SMS/push) y almacenamiento de documentos. */
export class CloudAdapter implements ICloud {
  private notificaciones: Notificacion[] = [];
  private documentos: Documento[] = [];
  private contenidos = new Map<string, string>();
  private n = 0;

  constructor(private readonly reloj: { ahora(): Date }) {}

  suscribirA(bus: IBusEventos): void {
    for (const topico of Object.keys(MENSAJES) as Topico[]) {
      bus.suscribir(topico, "CloudAdapter", async (e) => {
        const [asunto, mensaje] = MENSAJES[topico]!(e);
        await this.notificar(e.clienteId, asunto, mensaje);
      });
    }
  }

  async notificar(clienteId: string, asunto: string, mensaje: string): Promise<Notificacion> {
    this.n += 1;
    const canales: Notificacion["canal"][] = ["PUSH", "EMAIL", "SMS"];
    const notif: Notificacion = { id: `NOT-${this.n}`, fecha: this.reloj.ahora(), clienteId, canal: canales[this.n % 3], asunto, mensaje };
    this.notificaciones.push(notif);
    return notif;
  }

  async guardarDocumento(clienteId: string, nombre: string, tipo: string, contenido: string): Promise<Documento> {
    this.n += 1;
    const doc: Documento = {
      id: `DOC-${this.n}`, fecha: this.reloj.ahora(), clienteId, nombre, tipo,
      url: `s3://banco-documentos/${clienteId}/${nombre}`, tamanoBytes: contenido.length,
    };
    this.documentos.push(doc);
    this.contenidos.set(doc.id, contenido);
    return doc;
  }

  async listarNotificaciones(clienteId?: string) {
    return this.notificaciones.filter((n) => !clienteId || n.clienteId === clienteId);
  }

  async listarDocumentos(clienteId?: string) {
    return this.documentos.filter((d) => !clienteId || d.clienteId === clienteId);
  }

  async descargarDocumento(id: string) {
    const documento = this.documentos.find((d) => d.id === id);
    return documento ? { documento, contenido: this.contenidos.get(id) ?? "" } : null;
  }

  async estadoServicios(): Promise<EstadoServicio[]> {
    // Latencias pseudoaleatorias estables por minuto para simular monitoreo.
    const minuto = Math.floor(Date.now() / 60000);
    const lat = (base: number, k: number) => base + ((minuto * 31 + k * 17) % 40);
    return [
      { nombre: "API Gateway", estado: "OPERATIVO", latenciaMs: lat(12, 1), region: "us-east-1" },
      { nombre: "Core Banking", estado: "OPERATIVO", latenciaMs: lat(35, 2), region: "us-east-1" },
      { nombre: "ERP", estado: "OPERATIVO", latenciaMs: lat(60, 3), region: "us-east-1" },
      { nombre: "Motor Riesgos/AML", estado: "OPERATIVO", latenciaMs: lat(45, 4), region: "us-east-1" },
      { nombre: "Contabilidad", estado: "OPERATIVO", latenciaMs: lat(25, 5), region: "us-east-1" },
      { nombre: "Bus de eventos (Kafka)", estado: "OPERATIVO", latenciaMs: lat(5, 6), region: "us-east-1" },
      { nombre: "Data Lake", estado: minuto % 7 === 0 ? "DEGRADADO" : "OPERATIVO", latenciaMs: lat(120, 7), region: "us-east-2" },
      { nombre: "Notificaciones", estado: "OPERATIVO", latenciaMs: lat(80, 8), region: "us-east-1" },
      { nombre: "Almacenamiento documentos", estado: "OPERATIVO", latenciaMs: lat(40, 9), region: "us-east-2" },
    ];
  }
}
