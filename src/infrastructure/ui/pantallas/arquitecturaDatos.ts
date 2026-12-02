/** Contenido del mapa de la solución: trazabilidad enunciado → prototipo. */

export const CAPAS_CLEAN = [
  {
    id: 1, nombre: "Entidades", carpeta: "src/domain", color: "oklch(0.55 0.17 300)",
    descripcion: "Objetos del negocio y reglas que no dependen de nada externo (TypeScript puro).",
    elementos: ["Cliente (KYC)", "Cuenta", "CDT", "Credito", "Cuota", "Transaccion", "Asiento", "AlertaAML", "Auditoria", "GestionCobranza", "IncidenteOperacional", "UsuarioSistema", "Conciliacion", "ReglasRiesgo", "Atribuciones", "Cartera (A–E)", "EstadosFinancieros", "Presupuesto", "CanalDigital", "Analitica (PD, pronóstico)"],
  },
  {
    id: 2, nombre: "Casos de uso", carpeta: "src/application", color: "oklch(0.6 0.15 330)",
    descripcion: "Orquestan cada operación: validar → Core Banking → Riesgos/AML → asiento → ERP → evento → auditoría. Definen los puertos que necesitan.",
    elementos: ["UC-001 a UC-020", "CasoDeUsoBase (plantilla)", "Puertos: ICoreBanking, IErp, IRiesgos, IContabilidad, ICloud, IDataLake", "IBusEventos, IRegistroAuditoria, IIdentidades, ICanales, IPlataforma, IReloj"],
  },
  {
    id: 3, nombre: "Adaptadores", carpeta: "src/adapters", color: "oklch(0.55 0.15 258)",
    descripcion: "Traducen entre el mundo exterior y los casos de uso: controllers y presenters (entrada) y gateways/repositorios (salida).",
    elementos: ["ClienteController, CreditoController, PagoController", "CarteraController, FinanzasController, OperacionesController", "RiesgosController, GobiernoController, ReportesController", "Presenters → ViewModels (COP es-CO)", "CoreBankingRepository, ErpGateway, RiesgosAmlGateway", "ContabilidadPublisher, CloudAdapter, DataLakePublisher", "AuditoriaRepository (SHA-256), IdentidadesRepository, CanalesRepository"],
  },
  {
    id: 4, nombre: "Frameworks y drivers", carpeta: "src/infrastructure + src/app", color: "oklch(0.62 0.13 160)",
    descripcion: "Next.js, UI React/shadcn, API Gateway (proxy + enrutador), bus de eventos tipo Kafka, plataforma cloud simulada y datos semilla.",
    elementos: ["Next.js 16 App Router + Vercel", "proxy.ts (API Gateway de borde)", "Enrutador del API + control de acceso (SIEM)", "BusEventosEnMemoria (Kafka)", "PlataformaCloudSimulada (K8s, DR, respaldos)", "RelojAjustable (fecha de negocio)", "UI: 22 pantallas por rol"],
  },
];

export const COBERTURA_UC = [
  { id: "UC-001", nombre: "Registrar y administrar clientes", actor: "Asesor comercial", pantalla: "/backoffice", archivo: "RegistrarCliente.ts · clientes/AdministrarCliente.ts", detalle: "Vinculación con KYC, actualización con re-evaluación de riesgo, expediente digital con carga/descarga de documentos" },
  { id: "UC-002", nombre: "Abrir cuenta de ahorro", actor: "Cliente / Asesor", pantalla: "/backoffice", archivo: "AbrirCuenta.ts", detalle: "Depósito mínimo, asiento 1105/2120, evento cuenta.abierta, notificación" },
  { id: "UC-003", nombre: "Abrir cuenta corriente", actor: "Cliente / Asesor", pantalla: "/backoffice", archivo: "AbrirCuenta.ts", detalle: "Política de ingresos para personas, cupo de sobregiro, GMF 4x1000" },
  { id: "UC-004", nombre: "Constituir y administrar CDT", actor: "Cliente / Asesor", pantalla: "/cliente · /backoffice", archivo: "ConstituirCDT.ts · RedimirCDT.ts", detalle: "Tasa por plazo, interés a plazo, vencimiento en el cierre, redención y cancelación anticipada con penalidad" },
  { id: "UC-005", nombre: "Consultar saldos y movimientos", actor: "Cliente", pantalla: "/cliente · /movil", archivo: "ConsultarSaldosYMovimientos.ts", detalle: "Posición consolidada, composición, evolución del saldo y movimientos" },
  { id: "UC-006", nombre: "Solicitar crédito", actor: "Cliente", pantalla: "/cliente · /creditos", archivo: "SolicitarCredito.ts", detalle: "Simulador de cuota (sistema francés) y score determinístico de Riesgos" },
  { id: "UC-007", nombre: "Evaluar y aprobar crédito", actor: "Analista / Comité", pantalla: "/creditos", archivo: "AprobarCredito.ts", detalle: "Atribuciones: analista ≤ $100M, gerente ≤ $500M, comité sin límite; asiento contingente" },
  { id: "UC-008", nombre: "Desembolsar crédito", actor: "Operaciones", pantalla: "/creditos", archivo: "DesembolsarCredito.ts", detalle: "Abono en cuenta, tabla de amortización, pagaré en almacenamiento cloud" },
  { id: "UC-009", nombre: "Administrar cuotas y amortizaciones", actor: "Operaciones", pantalla: "/creditos · /operaciones", archivo: "AdministrarCuotas.ts · operaciones/Operaciones.ts", detalle: "Tabla de amortización, mora automática en el cierre diario" },
  { id: "UC-010", nombre: "Gestionar pagos y recaudos", actor: "Cliente / Cajero", pantalla: "/caja · /cliente · /movil", archivo: "GestionarPago.ts · TransferirFondos.ts", detalle: "Pago de cuotas, recaudos, retiros, transferencias, nómina masiva y límites por canal" },
  { id: "UC-011", nombre: "Gestionar cartera y cobranza", actor: "Analista de cartera", pantalla: "/cartera", archivo: "cartera/GestionarCartera.ts", detalle: "Aging, calificación A–E, provisiones contables, estrategia y gestiones de cobro" },
  { id: "UC-012", nombre: "Gestionar contabilidad bancaria", actor: "Director financiero", pantalla: "/contabilidad · /tesoreria · /presupuesto", archivo: "finanzas/GestionFinanciera.ts", detalle: "Libro diario, balance de comprobación, estados financieros, ajustes, tesorería y presupuesto" },
  { id: "UC-013", nombre: "Administrar riesgos financieros", actor: "Oficial de riesgos", pantalla: "/riesgos", archivo: "riesgos/RiesgoOperacional.ts · ReglasRiesgo.ts", detalle: "AML/fraude con ROS, riesgo crediticio (PD, pérdida esperada) y operacional con matriz 5×5" },
  { id: "UC-014", nombre: "Generar informes regulatorios", actor: "Cumplimiento", pantalla: "/cumplimiento", archivo: "gobierno/InformesRegulatorios.ts", detalle: "ROE y ROS (UIAF), cartera y captaciones (SFC), encaje (BanRep), con radicado y CSV" },
  { id: "UC-015", nombre: "Gestionar identidades y accesos", actor: "Seguridad TI", pantalla: "/seguridad", archivo: "gobierno/Identidades.ts", detalle: "500 colaboradores, bloqueo, MFA obligatorio por rol, segregación de funciones, SIEM y matriz de permisos" },
  { id: "UC-016", nombre: "Administrar infraestructura Cloud", actor: "Administrador TI", pantalla: "/infraestructura · /admin", archivo: "gobierno/PlataformaTI.ts", detalle: "Componentes por capa, escalamiento, caídas con circuit breaker, métricas y trazas reales" },
  { id: "UC-017", nombre: "Gestionar respaldo y recuperación", actor: "Continuidad / TI", pantalla: "/respaldo", archivo: "gobierno/PlataformaTI.ts", detalle: "Snapshots manuales y automáticos, restauración real del estado, failover de región" },
  { id: "UC-018", nombre: "Gestionar Data Lake y BI", actor: "Gobierno de datos", pantalla: "/bi · /datos", archivo: "gobierno/DataLake.ts · ConsultarIndicadoresBI.ts", detalle: "KPIs desde eventos, zonas raw/curated/gold, linaje, calidad y modelos predictivos" },
  { id: "UC-019", nombre: "Gestionar auditoría y trazabilidad", actor: "Auditor", pantalla: "/auditoria", archivo: "gobierno/PlataformaTI.ts · AuditoriaRepository.ts", detalle: "Línea de tiempo filtrable, hash SHA-256 encadenado, prueba de manipulación y evidencias CSV" },
  { id: "UC-020", nombre: "Administrar canales digitales", actor: "Administrador de canales", pantalla: "/canales · /movil", archivo: "gobierno/PlataformaTI.ts · CanalDigital.ts", detalle: "Habilitar/deshabilitar canales, mantenimiento y límites que aplican los casos de uso" },
];

export const DOMINIOS = [
  { n: 1, nombre: "Captación", items: "Cuentas de ahorro y corrientes, CDT, intereses y saldos", pantallas: ["/backoffice", "/cliente", "/operaciones"] },
  { n: 2, nombre: "Colocación", items: "Hipotecario, vehicular, educativo y libre inversión", pantallas: ["/creditos", "/cartera"] },
  { n: 3, nombre: "Clientes (CRM)", items: "Personas y empresas, KYC/vinculación, expedientes digitales", pantallas: ["/backoffice"] },
  { n: 4, nombre: "Riesgos", items: "Riesgo crediticio, riesgo operacional, fraude y AML", pantallas: ["/riesgos", "/cumplimiento"] },
  { n: 5, nombre: "Gestión financiera", items: "Contabilidad, tesorería y presupuesto", pantallas: ["/contabilidad", "/tesoreria", "/presupuesto"] },
  { n: 6, nombre: "Operaciones", items: "Transacciones, conciliaciones, pagos y recaudos", pantallas: ["/caja", "/operaciones"] },
  { n: 7, nombre: "Canales digitales", items: "Web corporativa, app móvil, portal empresarial", pantallas: ["/cliente", "/movil", "/canales"] },
  { n: 8, nombre: "BI y analítica", items: "Data Lake/Warehouse, dashboards, modelos predictivos", pantallas: ["/bi", "/datos"] },
  { n: 9, nombre: "Gobierno, seguridad, auditoría e integración", items: "IAM, auditoría, bus de eventos, infraestructura y respaldo", pantallas: ["/seguridad", "/auditoria", "/admin", "/infraestructura", "/respaldo"] },
];

export const INFRA_PDF = [
  { capa: "Cloud Network", esperado: "VPC/VNet, subredes, VPN, conectividad privada", prototipo: "Componentes VPC, VPN de las 5 ciudades y enlace dedicado en /infraestructura" },
  { capa: "Seguridad perimetral", esperado: "WAF, Firewall, DDoS Protection", prototipo: "WAF, Network Firewall y Shield simulados; autorización por rol en el API Gateway" },
  { capa: "Balanceo", esperado: "Load Balancer, API Gateway", prototipo: "proxy.ts + enrutador del API (real), ALB simulado" },
  { capa: "Aplicaciones", esperado: "Microservicios, contenedores, Kubernetes", prototipo: "9 microservicios con réplicas escalables; caída → 503 (circuit breaker)" },
  { capa: "Servidores", esperado: "VMs y servicios administrados", prototipo: "Nodos EKS y bastión; despliegue serverless real en Vercel" },
  { capa: "Bases de datos", esperado: "RDBMS, NoSQL, caché", prototipo: "Repositorios en memoria detrás de puertos (intercambiables por Aurora/DynamoDB/Redis)" },
  { capa: "Integración", esperado: "API Management, Event Streaming", prototipo: "BusEventosEnMemoria con tópicos, offsets y suscriptores (Kafka)" },
  { capa: "Data Lake", esperado: "Object Storage, Lakehouse", prototipo: "DataLakePublisher (zona raw) + catálogo bronce/plata/oro en /datos" },
  { capa: "BI", esperado: "Data Warehouse, dashboards", prototipo: "Dashboard BI y modelos predictivos calculados desde eventos" },
  { capa: "Canales", esperado: "Apps móviles, web, portales", prototipo: "Portal personas, portal empresarial, app móvil (/movil) y backoffice" },
  { capa: "Observabilidad", esperado: "Logs, métricas, trazas, SIEM", prototipo: "Trace ID por solicitud, métricas por microservicio, SIEM de accesos" },
  { capa: "Respaldo", esperado: "Backup, snapshots, replicación", prototipo: "Snapshots en cada cierre, restauración real y failover de región" },
];

export const ACTORES = [
  ["Cliente personal", "CLIENTE_PERSONAL", "/cliente, /movil"],
  ["Cliente corporativo", "CLIENTE_CORPORATIVO", "/cliente (portal empresarial + nómina), /movil"],
  ["Asesor comercial", "ASESOR_COMERCIAL", "/backoffice, /creditos"],
  ["Analista de crédito", "ANALISTA_CREDITO", "/creditos, /cartera"],
  ["Cajero / Operador", "CAJERO", "/caja"],
  ["Gerente de oficina", "GERENTE_OFICINA", "Supervisión: créditos hasta $500M, caja, cartera, contabilidad, BI"],
  ["Director financiero", "DIRECTOR_FINANCIERO", "Comité de crédito, contabilidad, tesorería, presupuesto, cierre"],
  ["Oficial de riesgos", "OFICIAL_RIESGOS", "/riesgos, /cumplimiento, /datos"],
  ["Oficial de seguridad", "OFICIAL_SEGURIDAD", "/seguridad, /auditoria"],
  ["Auditor interno", "AUDITOR", "/auditoria y consulta transversal"],
  ["Administrador de TI", "ADMIN_TI", "/infraestructura, /respaldo, /canales, /admin, /datos"],
  ["Analista de cartera (UC-011)", "ANALISTA_CARTERA", "/cartera"],
  ["Cumplimiento (UC-014)", "OFICIAL_CUMPLIMIENTO", "/cumplimiento"],
] as const;

export const GUION_DEMO = [
  "Cliente personal → transfiere dinero y observa el comprobante con las 5 etapas (registrada, validada, contabilizada, auditada, evento).",
  "Analista de crédito → intenta aprobar $650M (falla por atribución, queda auditado); el director financiero lo aprueba como comité.",
  "Director financiero → Operaciones → ejecuta un cierre de 30 días: intereses, mora, provisiones y respaldo automático.",
  "Analista de cartera → ve los créditos que pasaron a B/C/D/E y registra una promesa de pago.",
  "Administrador de TI → simula la caída de ms-pagos; el cliente recibe 503 y Riesgos registra el incidente. Luego recupera y restaura un respaldo.",
  "Oficial de seguridad → bloquea a la cajera maria.rodriguez; el login como cajero falla y aparece en el SIEM.",
  "Auditor → verifica la cadena de hash, hace la prueba de manipulación y detecta el registro alterado.",
  "Oficial de cumplimiento → genera el ROE y el ROS con radicado UIAF y descarga el CSV.",
];
