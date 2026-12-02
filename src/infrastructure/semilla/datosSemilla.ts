import { DatosCliente, TipoCliente } from "@/domain/Cliente";
import { Ciudad, CIUDADES, sumarDias, sumarMeses } from "@/domain/comunes";
import { TipoCredito } from "@/domain/Credito";
import { Actor, Rol } from "@/domain/Usuario";
import { UsuarioSistema } from "@/domain/UsuarioSistema";
import { Asiento } from "@/domain/Asiento";
import { PUC } from "@/domain/PlanDeCuentas";
import type { Contenedor } from "../contenedor";

/** Colaborador designado por rol: el que usa el login simulado por defecto. */
export const USUARIOS_DESIGNADOS: Partial<Record<Rol, { usuario: string; nombre: string; ciudad: Ciudad }>> = {
  ASESOR_COMERCIAL: { usuario: "laura.gomez", nombre: "Laura Gómez", ciudad: "Barranquilla" },
  ANALISTA_CREDITO: { usuario: "carlos.mejia", nombre: "Carlos Mejía", ciudad: "Bogotá" },
  CAJERO: { usuario: "maria.rodriguez", nombre: "María Rodríguez", ciudad: "Barranquilla" },
  GERENTE_OFICINA: { usuario: "jorge.castro", nombre: "Jorge Castro", ciudad: "Barranquilla" },
  DIRECTOR_FINANCIERO: { usuario: "diana.vargas", nombre: "Diana Vargas", ciudad: "Bogotá" },
  OFICIAL_RIESGOS: { usuario: "andres.pineda", nombre: "Andrés Pineda", ciudad: "Bogotá" },
  ANALISTA_CARTERA: { usuario: "paola.suarez", nombre: "Paola Suárez", ciudad: "Medellín" },
  OFICIAL_CUMPLIMIENTO: { usuario: "hernan.rojas", nombre: "Hernán Rojas", ciudad: "Bogotá" },
  OFICIAL_SEGURIDAD: { usuario: "camilo.duarte", nombre: "Camilo Duarte", ciudad: "Bogotá" },
  AUDITOR: { usuario: "sofia.lozano", nombre: "Sofía Lozano", ciudad: "Bogotá" },
  ADMIN_TI: { usuario: "admin.ti", nombre: "Equipo de TI", ciudad: "Bogotá" },
};

const actorDe = (rol: Rol): Actor => ({ usuario: USUARIOS_DESIGNADOS[rol]!.usuario, rol });

/** Usuarios internos ficticios por rol (los mismos del login simulado). */
export const USUARIOS_INTERNOS: Record<string, Actor> = {
  asesor: actorDe("ASESOR_COMERCIAL"),
  analista: actorDe("ANALISTA_CREDITO"),
  cajero: actorDe("CAJERO"),
  gerente: actorDe("GERENTE_OFICINA"),
  director: actorDe("DIRECTOR_FINANCIERO"),
};

/** Distribución de los 500 colaboradores por rol. */
const PLANTA: [Rol, number][] = [
  ["CAJERO", 150], ["ASESOR_COMERCIAL", 140], ["ANALISTA_CREDITO", 45], ["ANALISTA_CARTERA", 30], ["GERENTE_OFICINA", 25], ["OFICIAL_RIESGOS", 20],
  ["AUDITOR", 20], ["ADMIN_TI", 30], ["OFICIAL_CUMPLIMIENTO", 15], ["OFICIAL_SEGURIDAD", 10], ["DIRECTOR_FINANCIERO", 15],
];
const NOMBRES = ["Alejandro", "Beatriz", "Carolina", "David", "Esteban", "Fernanda", "Gustavo", "Helena", "Iván", "Juliana", "Kevin", "Lina", "Manuel", "Natalia", "Óscar", "Patricia", "Ricardo", "Sara", "Tomás", "Valeria", "Wilson", "Ximena", "Yesid", "Zulma"];
const APELLIDOS = ["García", "Martínez", "López", "Hernández", "González", "Ramírez", "Torres", "Díaz", "Vargas", "Moreno", "Jiménez", "Romero", "Castro", "Ortiz", "Rincón", "Mendoza", "Quintero", "Salcedo", "Cárdenas", "Palacio"];
const sinTildes = (t: string) => t.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();

async function sembrarColaboradores(c: Contenedor, fecha: Date, rnd: () => number) {
  const usados = new Set<string>();
  for (const [rol, d] of Object.entries(USUARIOS_DESIGNADOS) as [Rol, { usuario: string; nombre: string; ciudad: Ciudad }][]) {
    await c.d.identidades.guardarUsuario(UsuarioSistema.crear({ ...d, rol, fecha }));
    usados.add(d.usuario);
  }
  for (const [rol, cantidad] of PLANTA) {
    const yaHay = USUARIOS_DESIGNADOS[rol] ? 1 : 0;
    for (let i = yaHay; i < cantidad; i++) {
      const nombre = NOMBRES[Math.floor(rnd() * NOMBRES.length)];
      const apellido = APELLIDOS[Math.floor(rnd() * APELLIDOS.length)];
      let usuario = `${sinTildes(nombre)}.${sinTildes(apellido)}`;
      let n = 2;
      while (usados.has(usuario)) usuario = `${sinTildes(nombre)}.${sinTildes(apellido)}${n++}`;
      usados.add(usuario);
      const u = UsuarioSistema.crear({ usuario, nombre: `${nombre} ${apellido}`, rol, ciudad: CIUDADES[i % CIUDADES.length], fecha, mfa: rnd() > 0.12 });
      if (rnd() < 0.015) u.bloquear();
      await c.d.identidades.guardarUsuario(u);
    }
  }
}

type Semilla = [TipoCliente, string, string, number, string];
// [tipo, nombre, documento, ingresos mensuales, actividad]
const CLIENTES: Semilla[] = [
  ["NATURAL", "Ana María Pérez", "1045678901", 4_500_000, "Docente"],
  ["NATURAL", "Juan Camilo Restrepo", "1017234567", 7_800_000, "Ingeniero de software"],
  ["NATURAL", "Valentina Ríos", "52987654", 45_000_000, "Médica especialista"],
  ["NATURAL", "Andrés Felipe Ospina", "1144098765", 3_200_000, "Contador"],
  ["NATURAL", "Daniela Herrera", "1129876543", 5_600_000, "Abogada"],
  ["NATURAL", "Luis Eduardo Martínez", "73123456", 2_400_000, "Comerciante"],
  ["NATURAL", "Camila Torres", "1020456789", 9_200_000, "Gerente de proyectos"],
  ["NATURAL", "Santiago Gómez", "1036789012", 2_900_000, "Técnico electricista"],
  ["NATURAL", "Isabella Cárdenas", "1107654321", 6_100_000, "Arquitecta"],
  ["NATURAL", "Mateo Jiménez", "1143210987", 1_800_000, "Estudiante de posgrado"],
  ["NATURAL", "Mariana López", "1047890123", 12_500_000, "Odontóloga"],
  ["NATURAL", "Sebastián Moreno", "80234567", 8_300_000, "Piloto comercial"],
  ["NATURAL", "Laura Sofía Castaño", "1039012345", 3_900_000, "Diseñadora gráfica"],
  ["NATURAL", "Nicolás Salazar", "1112345678", 4_700_000, "Economista"],
  ["NATURAL", "Gabriela Peña", "1140123456", 15_000_000, "Empresaria independiente"],
  ["NATURAL", "Felipe Arango", "1001234567", 6_800_000, "Funcionario público"],
  ["NATURAL", "Paula Andrea Vélez", "43567890", 3_500_000, "Enfermera jefe"],
  ["NATURAL", "Ricardo Navarro", "1128765432", 22_000_000, "Joyería y relojería"],
  ["JURIDICA", "Inversiones del Caribe S.A.S.", "900123456-7", 180_000_000, "Inversiones inmobiliarias"],
  ["JURIDICA", "Textiles Antioquia S.A.", "890901234-5", 450_000_000, "Manufactura textil"],
  ["JURIDICA", "Logística Pacífico Ltda.", "805012345-1", 95_000_000, "Transporte de carga"],
  ["JURIDICA", "Café Andino Exportaciones S.A.S.", "901234567-8", 260_000_000, "Exportación de café"],
  ["JURIDICA", "Constructora Bolívar Heroica S.A.", "806001234-2", 520_000_000, "Construcción"],
  ["JURIDICA", "Tecnosoluciones Bogotá S.A.S.", "900987654-3", 140_000_000, "Desarrollo de software"],
  ["JURIDICA", "Agroindustrias del Valle S.A.", "891300123-4", 310_000_000, "Agroindustria"],
  ["JURIDICA", "Farmacias La Esperanza S.A.S.", "900456789-0", 75_000_000, "Comercio farmacéutico"],
  ["JURIDICA", "Hoteles Bahía S.A.S.", "806012345-6", 120_000_000, "Hotelería y turismo"],
  ["JURIDICA", "Muebles Paisa Ltda.", "811034567-9", 60_000_000, "Fabricación de muebles"],
  ["JURIDICA", "Distribuidora Costa Norte S.A.S.", "802045678-1", 85_000_000, "Distribución mayorista"],
  ["JURIDICA", "Clínica Salud Integral S.A.", "800123987-5", 390_000_000, "Servicios de salud"],
];

/** Generador pseudoaleatorio determinista (LCG) para que la semilla sea reproducible. */
function crearAleatorio(semilla = 2026) {
  let s = semilla;
  return () => {
    s = (s * 1664525 + 1013904223) % 4294967296;
    return s / 4294967296;
  };
}

export async function sembrarDatos(c: Contenedor): Promise<void> {
  const { casos, reloj } = c;
  const { asesor, analista, cajero, gerente, director } = USUARIOS_INTERNOS;
  const rnd = crearAleatorio();
  const hoy = new Date();
  hoy.setHours(10, 0, 0, 0);
  const en = (fecha: Date, horas = 0) => reloj.fijar(new Date(fecha.getTime() + horas * 3_600_000));

  // 0. Directorio de 500 colaboradores (IAM) y capital inicial del banco en el Banco de la República.
  const inicioOperacion = sumarMeses(hoy, -12);
  await sembrarColaboradores(c, inicioOperacion, rnd);
  await c.d.contabilidad.contabilizar(Asiento.crear({
    fecha: inicioOperacion, descripcion: "Capital suscrito y pagado (constitución del banco)", referencia: "CAPITAL-INICIAL",
    lineas: [Asiento.debe(PUC.BANCO_REPUBLICA, 3_000_000_000), Asiento.haber(PUC.CAPITAL_SOCIAL, 3_000_000_000)],
  }));

  // 1. Clientes (KYC) y cuentas, registrados hace ~6 meses, 6 por ciudad.
  const inicio = sumarMeses(hoy, -6);
  const clientes: { id: string; tipo: TipoCliente; ingresos: number; cuentaId: string; ciudad: Ciudad }[] = [];
  for (let i = 0; i < CLIENTES.length; i++) {
    const [tipo, nombre, documento, ingresos, actividad] = CLIENTES[i];
    const ciudad = CIUDADES[i % CIUDADES.length];
    en(sumarDias(inicio, i), 1);
    const datos: DatosCliente = {
      tipo, nombre, documento, ciudad, ingresosMensuales: ingresos, actividadEconomica: actividad,
      origenFondos: tipo === "NATURAL" ? "Salario / honorarios" : "Ingresos operacionales",
      email: `${nombre.split(" ")[0].toLowerCase().normalize("NFD").replace(/[^a-z]/g, "")}@correo.co`,
      telefono: `3${String(100000000 + i * 7654321).slice(0, 9)}`,
    };
    const cliente = await casos.registrarCliente.ejecutar(datos, asesor);
    en(sumarDias(inicio, i), 2);
    const montoInicial = tipo === "NATURAL" ? Math.round((ingresos * (0.8 + rnd())) / 1000) * 1000 : Math.round((ingresos * 0.2 * (0.5 + rnd())) / 1000) * 1000;
    const cuenta = await casos.abrirCuenta.ejecutar(
      { clienteId: cliente.id, tipo: tipo === "NATURAL" ? "AHORRO" : "CORRIENTE", montoInicial: Math.min(montoInicial, 9_500_000), cupoSobregiro: tipo === "JURIDICA" ? 20_000_000 : 0 },
      asesor,
    );
    if (tipo === "NATURAL" && ingresos >= 7_000_000) {
      await casos.abrirCuenta.ejecutar({ clienteId: cliente.id, tipo: "CORRIENTE", montoInicial: 1_000_000, cupoSobregiro: 2_000_000 }, asesor);
    }
    clientes.push({ id: cliente.id, tipo, ingresos, cuentaId: cuenta.id, ciudad });
  }

  // 2. Cinco CDT
  const cdts: [number, number, number][] = [[2, 50_000_000, 360], [10, 20_000_000, 180], [14, 30_000_000, 540], [19, 200_000_000, 90], [21, 120_000_000, 360]];
  for (const [idx, monto, plazo] of cdts) {
    en(sumarDias(hoy, -40 + idx), 3);
    await casos.constituirCDT.ejecutar({ clienteId: clientes[idx].id, monto, plazoDias: plazo }, asesor);
  }

  // 3. Diez créditos en distintos estados
  const solicitar = async (idx: number, tipo: TipoCredito, monto: number, plazo: number, diasAtras: number) => {
    en(sumarDias(hoy, -diasAtras), 4);
    return (await casos.solicitarCredito.ejecutar({ clienteId: clientes[idx].id, tipo, monto, plazoMeses: plazo }, asesor)).credito;
  };
  const desembolsar = async (idx: number, tipo: TipoCredito, monto: number, plazo: number, mesesAtras: number, cuotasPagadas: number, aprobador: Actor) => {
    const desde = sumarMeses(hoy, -mesesAtras);
    const cr = await solicitar(idx, tipo, monto, plazo, Math.round((hoy.getTime() - desde.getTime()) / 86_400_000) + 3);
    en(sumarDias(desde, -2), 5);
    await casos.aprobarCredito.ejecutar({ creditoId: cr.id, decision: "APROBAR" }, aprobador);
    en(desde, 6);
    await casos.desembolsarCredito.ejecutar({ creditoId: cr.id, cuentaDestinoId: clientes[idx].cuentaId }, analista);
    for (let n = 1; n <= cuotasPagadas; n++) {
      en(sumarDias(sumarMeses(desde, n), -1), 2);
      await casos.gestionarPago.ejecutar({ tipo: "RECAUDO", cuentaId: clientes[idx].cuentaId, monto: cr.valorCuota }, cajero);
      await casos.gestionarPago.ejecutar({ tipo: "PAGO_CUOTA", creditoId: cr.id, origen: "CUENTA", cuentaId: clientes[idx].cuentaId, canal: "SISTEMA" }, cajero);
    }
  };

  await desembolsar(1, "VEHICULAR", 60_000_000, 60, 5, 5, analista);
  await desembolsar(6, "LIBRE_INVERSION", 25_000_000, 36, 4, 2, analista); // queda con cuotas vencidas
  await desembolsar(19, "LIBRE_INVERSION", 150_000_000, 48, 3, 3, gerente);
  await desembolsar(4, "EDUCATIVO", 18_000_000, 24, 2, 1, analista);
  await desembolsar(15, "VEHICULAR", 40_000_000, 48, 7, 3, analista); // mora ~120 días (calificación D)
  await desembolsar(27, "LIBRE_INVERSION", 80_000_000, 36, 9, 2, analista); // mora > 180 días (calificación E)
  await desembolsar(12, "EDUCATIVO", 3_000_000, 6, 7, 6, analista); // pagado por completo → CANCELADO

  for (const idx of [10, 22]) {
    const cr = await solicitar(idx, idx === 10 ? "HIPOTECARIO" : "VEHICULAR", idx === 10 ? 280_000_000 : 220_000_000, idx === 10 ? 180 : 60, 6);
    en(sumarDias(hoy, -4), 3);
    await casos.aprobarCredito.ejecutar({ creditoId: cr.id, decision: "APROBAR" }, gerente);
  }
  const rechazado = await solicitar(9, "LIBRE_INVERSION", 45_000_000, 24, 8);
  en(sumarDias(hoy, -7), 2);
  await casos.aprobarCredito.ejecutar({ creditoId: rechazado.id, decision: "RECHAZAR", motivo: "Capacidad de pago insuficiente (score bajo)" }, analista);

  await solicitar(13, "LIBRE_INVERSION", 30_000_000, 48, 2); // analista
  const comite = await solicitar(2, "HIPOTECARIO", 650_000_000, 240, 1); // requiere comité
  en(sumarDias(hoy, -1), 6);
  try {
    // El analista intenta aprobar por encima de su atribución: queda auditado como FALLO.
    await casos.aprobarCredito.ejecutar({ creditoId: comite.id, decision: "APROBAR" }, analista);
  } catch { /* esperado */ }
  await solicitar(24, "LIBRE_INVERSION", 120_000_000, 36, 1); // requiere gerente
  void director;

  // 4. Movimientos recientes (últimos 15 días) en caja
  for (let dia = 15; dia >= 1; dia--) {
    for (let k = 0; k < 3; k++) {
      const cl = clientes[Math.floor(rnd() * clientes.length)];
      en(sumarDias(hoy, -dia), 1 + k * 2);
      const base = cl.tipo === "NATURAL" ? cl.ingresos * 0.25 : cl.ingresos * 0.03;
      const monto = Math.max(50_000, Math.round((base * (0.5 + rnd())) / 1000) * 1000);
      const tipo = rnd() < 0.6 ? "RECAUDO" : "RETIRO";
      try {
        await casos.gestionarPago.ejecutar({ tipo, cuentaId: cl.cuentaId, monto: Math.min(monto, 9_000_000) }, cajero);
      } catch {
        // Retiro sin fondos: queda auditado como FALLO, lo cual también es trazabilidad válida.
      }
    }
  }

  // 5. Casos AML para la pantalla de riesgos
  en(sumarDias(hoy, -2), 3);
  await casos.gestionarPago.ejecutar({ tipo: "RECAUDO", cuentaId: clientes[17].cuentaId, monto: 15_000_000 }, cajero); // umbral
  en(sumarDias(hoy, -1), 2);
  await casos.gestionarPago.ejecutar({ tipo: "RECAUDO", cuentaId: clientes[5].cuentaId, monto: 6_000_000 }, cajero);
  en(sumarDias(hoy, -1), 5);
  await casos.gestionarPago.ejecutar({ tipo: "RECAUDO", cuentaId: clientes[5].cuentaId, monto: 5_500_000 }, cajero); // acumulado del día

  // 6. Transferencias por canales digitales y nómina empresarial
  const { riesgos: oficialRiesgos, cartera: analistaCartera, cumplimiento, seguridad, ti } = {
    riesgos: actorDe("OFICIAL_RIESGOS"), cartera: actorDe("ANALISTA_CARTERA"), cumplimiento: actorDe("OFICIAL_CUMPLIMIENTO"), seguridad: actorDe("OFICIAL_SEGURIDAD"), ti: actorDe("ADMIN_TI"),
  };
  void seguridad;
  const cliActor = (idx: number): Actor => ({ usuario: CLIENTES[idx][2], rol: clientes[idx].tipo === "NATURAL" ? "CLIENTE_PERSONAL" : "CLIENTE_CORPORATIVO", clienteId: clientes[idx].id });
  const cuentaNumero = async (idx: number) => (await c.d.core.obtenerCuenta(clientes[idx].cuentaId))!.numero;
  for (const [o, dst, monto, dia, canal] of [[1, 0, 350_000, 9, "WEB"], [6, 3, 1_200_000, 6, "MOVIL"], [10, 16, 800_000, 4, "MOVIL"], [2, 8, 2_500_000, 3, "WEB"], [8, 13, 150_000, 2, "MOVIL"]] as [number, number, number, number, "WEB" | "MOVIL"][]) {
    en(sumarDias(hoy, -dia), 4);
    try { await casos.transferirFondos.ejecutar({ cuentaOrigenId: clientes[o].cuentaId, cuentaDestino: await cuentaNumero(dst), monto, descripcion: "Pago entre amigos", canal }, cliActor(o)); } catch { /* sin fondos */ }
  }
  en(sumarDias(hoy, -5), 3);
  const empleados = [0, 3, 7, 16];
  const archivo = await Promise.all(empleados.map(async (i) => ({ cuentaDestino: await cuentaNumero(i), monto: 1_800_000 + i * 50_000 })));
  await casos.procesarNomina.ejecutar({ cuentaOrigenId: clientes[23].cuentaId, lineas: archivo, concepto: "Nómina quincena" }, cliActor(23));

  try {
    // Retiro mayor al saldo: regla de saldo no negativo → FALLO auditado.
    en(sumarDias(hoy, -2), 7);
    await casos.gestionarPago.ejecutar({ tipo: "RETIRO", cuentaId: clientes[9].cuentaId, monto: 900_000_000 }, cajero);
  } catch { /* esperado */ }

  // 7. Tesorería: compra de TES con excedentes de liquidez
  en(sumarDias(hoy, -20), 2);
  await casos.invertirExcedentes.ejecutar({ titulo: "TES tasa fija 2028", monto: 1_200_000_000 }, director);
  en(sumarDias(hoy, -10), 2);
  await casos.invertirExcedentes.ejecutar({ titulo: "TES corto plazo (TCO) 2027", monto: 500_000_000 }, director);

  // 8. Cartera: gestiones de cobranza y provisiones
  en(sumarDias(hoy, -3), 3);
  const enMora = (await casos.consultarCartera.ejecutar()).items.filter((i) => i.diasMora > 0);
  for (const [k, item] of enMora.entries()) {
    await casos.registrarGestionCobranza.ejecutar({ creditoId: item.credito.id, tipo: k === 0 ? "CARTA" : "LLAMADA", resultado: k === 0 ? "RENUENTE" : "PROMESA_PAGO", observacion: k === 0 ? "No responde llamadas; se envía carta prejurídica" : "Cliente se compromete a pagar la cuota vencida", fechaCompromiso: k === 0 ? undefined : sumarDias(hoy, 5), valorCompromiso: k === 0 ? undefined : item.credito.valorCuota }, analistaCartera);
  }
  en(sumarDias(hoy, -1), 6);
  await casos.constituirProvisiones.ejecutar(director);

  // 9. Riesgos: gestión de alertas e incidentes operacionales (SARO)
  const alertas = await c.d.riesgos.listarAlertas();
  const umbral = alertas.find((a) => a.tipo === "AML_UMBRAL" && a.monto === 15_000_000);
  if (umbral) await casos.gestionarAlerta.ejecutar(umbral.id, "REPORTADA_UIAF", oficialRiesgos);
  const acumulada = alertas.find((a) => a.tipo === "AML_ACUMULADO_DIA");
  if (acumulada) await casos.gestionarAlerta.ejecutar(acumulada.id, "DESCARTADA", oficialRiesgos);
  en(sumarDias(hoy, -12), 5);
  await casos.registrarIncidente.ejecutar({ categoria: "ERROR_PROCESO", descripcion: "Descuadre de caja en oficina Cartagena por billete falso recibido", probabilidad: 2, impacto: 2, perdidaEstimada: 100_000, planTratamiento: "Capacitación en detección de billetes y lector UV" }, oficialRiesgos);
  en(sumarDias(hoy, -6), 5);
  await casos.registrarIncidente.ejecutar({ categoria: "FRAUDE_EXTERNO", descripcion: "Intento de phishing masivo suplantando la app móvil del banco", probabilidad: 4, impacto: 4, perdidaEstimada: 0, planTratamiento: "Takedown del dominio y campaña de alerta a clientes" }, oficialRiesgos);
  en(sumarDias(hoy, -2), 5);
  await casos.registrarIncidente.ejecutar({ categoria: "FALLA_TECNOLOGICA", descripcion: "Latencia alta en el Data Lake durante la carga nocturna", probabilidad: 3, impacto: 2, perdidaEstimada: 0 }, ti);

  // 10. Operación: conciliación, informe regulatorio y respaldo inicial
  en(sumarDias(hoy, -1), 7);
  await casos.ejecutarConciliacion.ejecutar(director);
  await casos.generarInforme.ejecutar("ROE", cumplimiento);
  await c.d.plataforma.crearRespaldo("AUTOMATICO", ti.usuario);

  reloj.fijar(null);
}
