import type { ResumenCartera } from "@/application/casos-de-uso/cartera/GestionarCartera";
import type { EjecucionRubro, PosicionTesoreria } from "@/application/casos-de-uso/finanzas/GestionFinanciera";
import type { ResultadoCierre } from "@/application/casos-de-uso/operaciones/Operaciones";
import type { ComponenteCloud, Documento, EstadoDR, InformeRegulatorio, Notificacion, RegistroAcceso, Respaldo, TrazaSolicitud } from "@/application/puertos";
import { Conciliacion } from "@/domain/Conciliacion";
import { EstadosFinancieros, LineaEstado } from "@/domain/EstadosFinancieros";
import { GestionCobranza } from "@/domain/GestionCobranza";
import { IncidenteOperacional } from "@/domain/IncidenteOperacional";
import { Transaccion } from "@/domain/Transaccion";
import { UsuarioSistema } from "@/domain/UsuarioSistema";
import { NOMBRE_ROL } from "@/domain/Usuario";
import { etiqueta, formatoCOP, formatoFecha, formatoFechaHora, formatoPorcentaje } from "./formato";

const pct = (v: number) => formatoPorcentaje(v, 1);

export const GestionPresenter = {
  documento: (d: Documento) => ({ id: d.id, nombre: d.nombre, tipo: d.tipo, url: d.url, fecha: formatoFechaHora(d.fecha), tamano: d.tamanoBytes > 1024 ? `${(d.tamanoBytes / 1024).toFixed(1)} KB` : `${d.tamanoBytes} B` }),
  notificacion: (n: Notificacion) => ({ id: n.id, asunto: n.asunto, mensaje: n.mensaje, canal: n.canal, fecha: formatoFechaHora(n.fecha), fechaISO: n.fecha.toISOString() }),

  gestion: (g: GestionCobranza) => ({
    id: g.id, creditoId: g.creditoId, tipo: g.tipo, resultado: g.resultado, observacion: g.observacion, fecha: formatoFechaHora(g.fecha), usuario: g.usuario, diasMora: g.diasMora,
    compromiso: g.fechaCompromiso ? `${formatoFecha(g.fechaCompromiso)} · ${formatoCOP(g.valorCompromiso ?? 0)}` : null,
  }),

  cartera(r: ResumenCartera) {
    return {
      totalCarteraTexto: formatoCOP(r.totalCartera), carteraVencidaTexto: formatoCOP(r.carteraVencida), indicadorMoraTexto: pct(r.indicadorMora), indicadorMora: r.indicadorMora,
      provisionRequeridaTexto: formatoCOP(r.provisionRequerida), provisionConstituidaTexto: formatoCOP(r.provisionConstituida), brechaProvision: r.provisionRequerida - r.provisionConstituida,
      brechaProvisionTexto: formatoCOP(r.provisionRequerida - r.provisionConstituida),
      porCalificacion: r.porCalificacion.map((c) => ({ ...c, saldoTexto: formatoCOP(c.saldo), provisionTexto: formatoCOP(c.provision) })),
      porBanda: r.porBanda.map((b) => ({ ...b, saldoTexto: formatoCOP(b.saldo) })),
      porTipo: r.porTipo.map((t) => ({ ...t, tipo: etiqueta(t.tipo), saldoTexto: formatoCOP(t.saldo) })),
      porCiudad: r.porCiudad.map((t) => ({ ...t, saldoTexto: formatoCOP(t.saldo) })),
      items: r.items.map((i) => ({
        creditoId: i.credito.id, tipo: etiqueta(i.credito.tipo), cliente: i.cliente.nombre, documento: i.cliente.documento, telefono: i.cliente.telefono, ciudad: i.cliente.ciudad,
        saldoTexto: formatoCOP(i.saldoCapital), vencidoTexto: formatoCOP(i.valorVencido), diasMora: i.diasMora, calificacion: i.calificacion, banda: i.banda,
        provisionTexto: formatoCOP(i.provisionRequerida), estrategia: i.estrategia, gestiones: i.gestiones, cuotaTexto: formatoCOP(i.credito.valorCuota),
        ultimaGestion: i.ultimaGestion ? `${i.ultimaGestion.tipo} · ${i.ultimaGestion.resultado} · ${formatoFecha(i.ultimaGestion.fecha)}` : null,
      })),
    };
  },

  estados(e: EstadosFinancieros, ind: { solvencia: number; roe: number; carteraSobreDepositos: number; margenFinanciero: number }, fecha: Date) {
    const l = (x: LineaEstado) => ({ ...x, valorTexto: formatoCOP(x.valor) });
    return {
      fechaCorte: formatoFecha(fecha),
      activos: e.activos.map(l), pasivos: e.pasivos.map(l), patrimonio: e.patrimonio.map(l), ingresos: e.ingresos.map(l), gastos: e.gastos.map(l), contingentes: e.contingentes.map(l),
      totalActivosTexto: formatoCOP(e.totalActivos), totalPasivosTexto: formatoCOP(e.totalPasivos), totalPatrimonioTexto: formatoCOP(e.totalPatrimonio),
      totalIngresosTexto: formatoCOP(e.totalIngresos), totalGastosTexto: formatoCOP(e.totalGastos), utilidad: e.utilidad, utilidadTexto: formatoCOP(e.utilidad),
      pasivoMasPatrimonioTexto: formatoCOP(e.totalPasivos + e.totalPatrimonio + e.utilidad), ecuacionCuadra: e.ecuacionCuadra,
      indicadores: [
        { nombre: "Solvencia (patrimonio / activos)", valor: pct(ind.solvencia) },
        { nombre: "ROE (utilidad / patrimonio)", valor: pct(ind.roe) },
        { nombre: "Cartera / depósitos", valor: pct(ind.carteraSobreDepositos) },
        { nombre: "Margen neto", valor: pct(ind.margenFinanciero) },
      ],
    };
  },

  tesoreria(t: PosicionTesoreria) {
    return {
      ...t,
      cajaTexto: formatoCOP(t.caja), bancoRepublicaTexto: formatoCOP(t.bancoRepublica), inversionesTexto: formatoCOP(t.inversiones), depositosVistaTexto: formatoCOP(t.depositosVista),
      cdtTexto: formatoCOP(t.cdt), encajeRequeridoTexto: formatoCOP(t.encajeRequerido), disponibleEncajeTexto: formatoCOP(t.disponibleEncaje), excedenteTexto: formatoCOP(t.excedente),
      efectivoPorCiudad: t.efectivoPorCiudad.map((c) => ({ ...c, entradasTexto: formatoCOP(c.entradas), salidasTexto: formatoCOP(c.salidas), netoTexto: formatoCOP(c.neto) })),
      inversionesDetalle: t.inversionesDetalle.map((i) => ({ id: i.id, titulo: i.titulo, fecha: formatoFecha(i.fecha), nominalTexto: formatoCOP(i.valorNominal), actualTexto: formatoCOP(i.valorActual), tasa: pct(i.tasaEA), plazoDias: i.plazoDias, valorizacionTexto: formatoCOP(i.valorActual - i.valorNominal) })),
    };
  },

  presupuesto: (rs: EjecucionRubro[]) => rs.map((r) => ({ ...r, presupuestadoTexto: formatoCOP(r.presupuestado), ejecutadoTexto: formatoCOP(r.ejecutado), porcentajeTexto: pct(r.porcentaje) })),

  conciliacion: (c: Conciliacion) => ({
    id: c.id, fecha: formatoFechaHora(c.fecha), usuario: c.usuario, conciliada: c.conciliada, conDiferencia: c.partidasConDiferencia,
    partidas: c.partidas.map((p) => {
      const esConteo = p.concepto === "Eventos de negocio";
      const f = (v: number) => (esConteo ? v.toLocaleString("es-CO") : formatoCOP(v));
      return { ...p, valorATexto: f(p.valorA), valorBTexto: f(p.valorB), diferenciaTexto: f(p.diferencia) };
    }),
  }),

  transaccion: (t: Transaccion) => ({
    id: t.id, fecha: formatoFechaHora(t.fecha), tipo: t.tipo, tipoTexto: etiqueta(t.tipo), naturaleza: t.naturaleza, canal: t.canal, ciudad: t.ciudad, clienteId: t.clienteId,
    descripcion: t.descripcion, monto: t.monto, montoTexto: formatoCOP(t.monto),
  }),

  cierre: (r: ResultadoCierre) => ({
    ...r, fechaNegocio: formatoFecha(r.fechaNegocio), interesesAhorroTexto: formatoCOP(r.interesesAhorro), valoracionTexto: formatoCOP(r.valoracionInversiones), ajusteProvisionTexto: formatoCOP(r.ajusteProvision),
  }),

  incidente: (i: IncidenteOperacional) => ({
    id: i.id, categoria: i.categoria, descripcion: i.descripcion, probabilidad: i.probabilidad, impacto: i.impacto, nivel: i.nivel, estado: i.estado,
    perdidaTexto: formatoCOP(i.perdidaEstimada), fecha: formatoFechaHora(i.fecha), reportadoPor: i.reportadoPor, plan: i.planTratamiento,
  }),

  informe: (i: InformeRegulatorio, conFilas = false) => ({
    radicado: i.radicado, tipo: i.tipo, nombre: i.nombre, entidad: i.entidad, fecha: formatoFechaHora(i.fecha), usuario: i.usuario, registros: i.registros,
    columnas: i.columnas, filas: conFilas ? i.filas : [],
  }),

  usuario: (u: UsuarioSistema) => ({
    usuario: u.usuario, nombre: u.nombre, rol: u.rol, rolTexto: NOMBRE_ROL[u.rol], ciudad: u.ciudad, activo: u.activo, mfa: u.mfa, requiereMFA: u.requiereMFA,
    ultimoAcceso: u.ultimoAcceso ? formatoFechaHora(u.ultimoAcceso) : "Nunca", intentosFallidos: u.intentosFallidos,
  }),

  acceso: (a: RegistroAcceso) => ({ ...a, fecha: formatoFechaHora(a.fecha) }),
  componente: (c: ComponenteCloud) => c,
  traza: (t: TrazaSolicitud) => ({ ...t, fecha: formatoFechaHora(t.fecha) }),
  respaldo: (r: Respaldo) => ({ ...r, fecha: formatoFechaHora(r.fecha), tamano: `${(r.tamanoBytes / 1024).toFixed(0)} KB`, registros: Object.values(r.resumen).reduce((s, n) => s + n, 0) }),
  dr: (d: EstadoDR) => ({ ...d, ultimaConmutacion: d.ultimaConmutacion ? formatoFechaHora(d.ultimaConmutacion) : null }),
};
