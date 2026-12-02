import { DatosCliente, TipoCliente } from "@/domain/Cliente";
import { Ciudad, CIUDADES, sumarDias, sumarMeses } from "@/domain/comunes";
import { TipoCredito } from "@/domain/Credito";
import { Actor } from "@/domain/Usuario";
import type { Contenedor } from "../contenedor";

/** Usuarios internos ficticios por rol (los mismos del login simulado). */
export const USUARIOS_INTERNOS: Record<string, Actor> = {
  asesor: { usuario: "laura.gomez", rol: "ASESOR_COMERCIAL" },
  analista: { usuario: "carlos.mejia", rol: "ANALISTA_CREDITO" },
  cajero: { usuario: "maria.rodriguez", rol: "CAJERO" },
  gerente: { usuario: "jorge.castro", rol: "GERENTE_OFICINA" },
  director: { usuario: "diana.vargas", rol: "DIRECTOR_FINANCIERO" },
};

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

  for (const idx of [10, 22]) {
    const cr = await solicitar(idx, idx === 10 ? "HIPOTECARIO" : "VEHICULAR", idx === 10 ? 280_000_000 : 220_000_000, idx === 10 ? 180 : 60, 6);
    en(sumarDias(hoy, -4), 3);
    await casos.aprobarCredito.ejecutar({ creditoId: cr.id, decision: "APROBAR" }, gerente);
  }
  const rechazado = await solicitar(9, "LIBRE_INVERSION", 45_000_000, 24, 8);
  en(sumarDias(hoy, -7), 2);
  await casos.aprobarCredito.ejecutar({ creditoId: rechazado.id, decision: "RECHAZAR", motivo: "Capacidad de pago insuficiente (score bajo)" }, analista);

  await solicitar(13, "LIBRE_INVERSION", 30_000_000, 48, 2); // analista
  await solicitar(2, "HIPOTECARIO", 650_000_000, 240, 1); // requiere comité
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

  reloj.fijar(null);
}
