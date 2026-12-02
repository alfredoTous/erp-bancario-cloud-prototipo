import type { ComponenteCloud, EstadoComponente, EstadoDR, IPlataforma, Respaldo, TrazaSolicitud } from "@/application/puertos";
import { ErrorDominio } from "@/domain/comunes";

/** Copia profunda que conserva prototipos (entidades de dominio), Map, Date y referencias cíclicas. */
export function clonarProfundo<T>(valor: T, vistos = new Map<unknown, unknown>()): T {
  if (valor === null || typeof valor !== "object") return valor;
  if (valor instanceof Date) return new Date(valor.getTime()) as T;
  if (valor instanceof Promise) return valor;
  if (vistos.has(valor)) return vistos.get(valor) as T;
  if (valor instanceof Map) {
    const m = new Map();
    vistos.set(valor, m);
    for (const [k, v] of valor) m.set(clonarProfundo(k, vistos), clonarProfundo(v, vistos));
    return m as T;
  }
  if (Array.isArray(valor)) {
    const a: unknown[] = [];
    vistos.set(valor, a);
    for (const v of valor) a.push(clonarProfundo(v, vistos));
    return a as T;
  }
  const o = Object.create(Object.getPrototypeOf(valor)) as Record<string, unknown>;
  vistos.set(valor, o);
  for (const k of Object.keys(valor as object)) o[k] = clonarProfundo((valor as Record<string, unknown>)[k], vistos);
  return o as T;
}

/** Objeto con estado respaldable: se copian sus campos propios salvo los excluidos. */
export interface FuenteRespaldo {
  nombre: string;
  objeto: object;
  excluir?: string[];
}

const REGION_A = "us-east-1 (N. Virginia)";
const REGION_B = "us-east-2 (Ohio)";

type Def = Omit<ComponenteCloud, "estado" | "cpu" | "memoria" | "latenciaMs" | "region">;

const COMPONENTES: Def[] = [
  { id: "vpc", capa: "Cloud Network", nombre: "VPC banco-prod 10.0.0.0/16", tipo: "VPC", descripcion: "Subredes privadas por ambiente (prod/qa/dev) y por dominio (core, canales, datos)", replicas: 1, replicasMin: 1, replicasMax: 1 },
  { id: "vpn", capa: "Cloud Network", nombre: "VPN site-to-site oficinas", tipo: "VPN", descripcion: "Túneles IPSec redundantes desde las oficinas de las 5 ciudades", replicas: 5, replicasMin: 5, replicasMax: 10 },
  { id: "dx", capa: "Cloud Network", nombre: "Conectividad privada (Direct Connect)", tipo: "Enlace dedicado", descripcion: "Enlace privado con ACH, Banco de la República y redes de pago", replicas: 2, replicasMin: 2, replicasMax: 2 },
  { id: "waf", capa: "Seguridad perimetral", nombre: "WAF", tipo: "Web Application Firewall", descripcion: "Reglas OWASP Top 10, rate limiting y bloqueo geográfico", replicas: 2, replicasMin: 2, replicasMax: 4 },
  { id: "firewall", capa: "Seguridad perimetral", nombre: "Network Firewall", tipo: "Firewall", descripcion: "Inspección de tráfico este-oeste entre subredes", replicas: 2, replicasMin: 2, replicasMax: 4 },
  { id: "ddos", capa: "Seguridad perimetral", nombre: "DDoS Protection (Shield Advanced)", tipo: "Anti-DDoS", descripcion: "Mitigación de ataques volumétricos L3/L4/L7", replicas: 1, replicasMin: 1, replicasMax: 1 },
  { id: "alb", capa: "Balanceo", nombre: "Application Load Balancer", tipo: "Load Balancer", descripcion: "Distribuye el tráfico entre zonas de disponibilidad", replicas: 3, replicasMin: 2, replicasMax: 6 },
  { id: "apigw", capa: "Balanceo", nombre: "API Gateway", tipo: "API Gateway", descripcion: "Autenticación, autorización por rol, throttling y enrutamiento a microservicios", replicas: 3, replicasMin: 2, replicasMax: 10 },
  { id: "ms-clientes", capa: "Aplicaciones", nombre: "ms-clientes (CRM / KYC)", tipo: "Microservicio · Kubernetes", descripcion: "Vinculación, KYC y expedientes digitales", replicas: 3, replicasMin: 2, replicasMax: 12 },
  { id: "ms-captacion", capa: "Aplicaciones", nombre: "ms-captacion", tipo: "Microservicio · Kubernetes", descripcion: "Cuentas de ahorro, corrientes y CDT", replicas: 4, replicasMin: 2, replicasMax: 16 },
  { id: "ms-colocacion", capa: "Aplicaciones", nombre: "ms-colocacion", tipo: "Microservicio · Kubernetes", descripcion: "Créditos, amortizaciones y cartera", replicas: 4, replicasMin: 2, replicasMax: 16 },
  { id: "ms-pagos", capa: "Aplicaciones", nombre: "ms-pagos", tipo: "Microservicio · Kubernetes", descripcion: "Pagos, recaudos, transferencias y nómina", replicas: 5, replicasMin: 3, replicasMax: 20 },
  { id: "ms-riesgos", capa: "Aplicaciones", nombre: "ms-riesgos", tipo: "Microservicio · Kubernetes", descripcion: "Scoring, AML, fraude, SARO y cumplimiento", replicas: 3, replicasMin: 2, replicasMax: 10 },
  { id: "ms-contabilidad", capa: "Aplicaciones", nombre: "ms-contabilidad", tipo: "Microservicio · Kubernetes", descripcion: "Libro, estados financieros, tesorería y presupuesto", replicas: 2, replicasMin: 2, replicasMax: 8 },
  { id: "ms-iam", capa: "Aplicaciones", nombre: "ms-iam", tipo: "Microservicio · Kubernetes", descripcion: "Identidades, MFA y registro de accesos", replicas: 2, replicasMin: 2, replicasMax: 6 },
  { id: "ms-bi", capa: "Aplicaciones", nombre: "ms-bi", tipo: "Microservicio · Kubernetes", descripcion: "KPIs, Data Lake y modelos predictivos", replicas: 2, replicasMin: 1, replicasMax: 8 },
  { id: "ms-plataforma", capa: "Aplicaciones", nombre: "ms-plataforma", tipo: "Microservicio · Kubernetes", descripcion: "Operación TI: infraestructura, respaldos, canales y bus", replicas: 2, replicasMin: 1, replicasMax: 4 },
  { id: "eks", capa: "Servidores", nombre: "Clúster Kubernetes (EKS) — nodos", tipo: "Máquinas virtuales administradas", descripcion: "Nodos m6i.xlarge en 3 zonas de disponibilidad", replicas: 9, replicasMin: 6, replicasMax: 30 },
  { id: "bastion", capa: "Servidores", nombre: "Bastión de administración", tipo: "Máquina virtual", descripcion: "Acceso privilegiado con MFA y grabación de sesión", replicas: 1, replicasMin: 1, replicasMax: 1 },
  { id: "rds", capa: "Bases de datos", nombre: "Aurora PostgreSQL (Core Banking)", tipo: "RDBMS", descripcion: "Multi-AZ, cifrado KMS y réplica de lectura cross-region", replicas: 3, replicasMin: 2, replicasMax: 5 },
  { id: "nosql", capa: "Bases de datos", nombre: "DynamoDB (sesiones y canales)", tipo: "NoSQL", descripcion: "Tablas globales con cifrado en reposo", replicas: 2, replicasMin: 2, replicasMax: 2 },
  { id: "cache", capa: "Bases de datos", nombre: "ElastiCache Redis", tipo: "Caché", descripcion: "Caché de saldos y catálogos, replicación primaria/réplica", replicas: 2, replicasMin: 2, replicasMax: 6 },
  { id: "apim", capa: "Integración", nombre: "API Management", tipo: "API Management", descripcion: "Catálogo de APIs, cuotas y versiones para terceros (open banking)", replicas: 2, replicasMin: 2, replicasMax: 4 },
  { id: "kafka", capa: "Integración", nombre: "Event Streaming (Kafka / MSK)", tipo: "Event Streaming", descripcion: "Tópicos de negocio con 3 brokers y replicación x3", replicas: 3, replicasMin: 3, replicasMax: 9 },
  { id: "s3", capa: "Data Lake", nombre: "Object Storage (S3) — zona raw/curated", tipo: "Object Storage", descripcion: "Eventos crudos, documentos y expedientes digitales", replicas: 1, replicasMin: 1, replicasMax: 1 },
  { id: "lakehouse", capa: "Data Lake", nombre: "Data Lakehouse", tipo: "Lakehouse", descripcion: "Tablas curadas para analítica (Iceberg)", replicas: 2, replicasMin: 1, replicasMax: 6 },
  { id: "dwh", capa: "BI", nombre: "Data Warehouse (Redshift)", tipo: "Data Warehouse", descripcion: "Modelo dimensional para tableros y reportes regulatorios", replicas: 2, replicasMin: 1, replicasMax: 8 },
  { id: "dashboards", capa: "BI", nombre: "Dashboards ejecutivos", tipo: "BI", descripcion: "Tableros de captación, colocación, riesgo y operación", replicas: 1, replicasMin: 1, replicasMax: 2 },
  { id: "cdn", capa: "Canales", nombre: "CDN portal web / portal empresarial", tipo: "CDN", descripcion: "Distribución del frontend con TLS 1.3", replicas: 1, replicasMin: 1, replicasMax: 1 },
  { id: "bff-movil", capa: "Canales", nombre: "Backend for Frontend app móvil", tipo: "BFF", descripcion: "API optimizada para iOS/Android con push notifications", replicas: 3, replicasMin: 2, replicasMax: 12 },
  { id: "logs", capa: "Observabilidad", nombre: "Logs y métricas (CloudWatch)", tipo: "Observabilidad", descripcion: "Logs centralizados, métricas y alarmas", replicas: 1, replicasMin: 1, replicasMax: 1 },
  { id: "trazas", capa: "Observabilidad", nombre: "Trazas distribuidas (X-Ray)", tipo: "Tracing", descripcion: "Trace ID por solicitud a través de los microservicios", replicas: 1, replicasMin: 1, replicasMax: 1 },
  { id: "siem", capa: "Observabilidad", nombre: "SIEM", tipo: "SIEM", descripcion: "Correlación de eventos de seguridad y accesos", replicas: 1, replicasMin: 1, replicasMax: 2 },
  { id: "backup", capa: "Respaldo", nombre: "Backup y snapshots", tipo: "Respaldo", descripcion: "Snapshots automáticos en cada cierre y bajo demanda", replicas: 1, replicasMin: 1, replicasMax: 1 },
  { id: "replica", capa: "Respaldo", nombre: "Replicación cross-region", tipo: "DR", descripcion: "Réplica en región secundaria con RPO de 5 minutos", replicas: 1, replicasMin: 1, replicasMax: 1 },
];

/** Prefijo de ruta del API -> microservicio que la atiende (para métricas y fallas simuladas). */
export function servicioDeRuta(ruta: string): string {
  const r = ruta.replace(/^\/?api\//, "");
  if (/^(clientes|expedientes)/.test(r)) return "ms-clientes";
  if (/^(cuentas|cdts)/.test(r)) return "ms-captacion";
  if (/^(creditos|cartera)/.test(r)) return "ms-colocacion";
  if (/^(pagos|transferencias|nomina|notificaciones|transacciones)/.test(r)) return "ms-pagos";
  if (/^(riesgos|cumplimiento)/.test(r)) return "ms-riesgos";
  if (/^(contabilidad|tesoreria|presupuesto|conciliaciones|operaciones)/.test(r)) return "ms-contabilidad";
  if (/^(seguridad|sesion)/.test(r)) return "ms-iam";
  if (/^(bi|datalake)/.test(r)) return "ms-bi";
  return "ms-plataforma";
}

/** Implementación simulada de la plataforma cloud (UC-016, UC-017 y observabilidad). */
export class PlataformaCloudSimulada implements IPlataforma {
  private componentes = new Map<string, ComponenteCloud>();
  private trazas: TrazaSolicitud[] = [];
  private respaldos: { meta: Respaldo; datos: Record<string, Record<string, unknown>> }[] = [];
  private dr: EstadoDR = { regionPrimaria: REGION_A, regionSecundaria: REGION_B, regionActiva: REGION_A, replicacion: "SINCRONIZADA", rpoMinutos: 5, rtoMinutos: 30 };

  constructor(
    private readonly fuentes: FuenteRespaldo[],
    private readonly reloj: { ahora(): Date },
  ) {
    for (const c of COMPONENTES) {
      this.componentes.set(c.id, { ...c, estado: "OPERATIVO", region: REGION_A, cpu: 0, memoria: 0, latenciaMs: 0 });
    }
  }

  private conMetricas(c: ComponenteCloud): ComponenteCloud {
    const desde = Date.now() - 5 * 60_000;
    const propias = this.trazas.filter((t) => t.servicio === c.id && t.fecha.getTime() >= desde);
    const base = c.id.length * 7 + c.replicas * 3;
    const ruido = (Math.floor(Date.now() / 5000) * 13 + base) % 9;
    const carga = c.estado === "CAIDO" ? 0 : Math.min(97, 8 + ruido + (propias.length * 12) / Math.max(1, c.replicas));
    const latencia = propias.length ? Math.round(propias.reduce((s, t) => s + t.duracionMs, 0) / propias.length) : 3 + (base % 20);
    return {
      ...c,
      cpu: Math.round(carga),
      memoria: c.estado === "CAIDO" ? 0 : Math.min(95, Math.round(30 + carga * 0.5)),
      latenciaMs: c.estado === "DEGRADADO" ? latencia * 6 + 300 : latencia,
    };
  }

  async listarComponentes() {
    return [...this.componentes.values()].map((c) => this.conMetricas(c));
  }

  private componente(id: string): ComponenteCloud {
    const c = this.componentes.get(id);
    if (!c) throw new ErrorDominio(`Componente ${id} no existe`, "NO_ENCONTRADO");
    return c;
  }

  async escalar(id: string, replicas: number) {
    const c = this.componente(id);
    if (!Number.isInteger(replicas) || replicas < c.replicasMin || replicas > c.replicasMax) {
      throw new ErrorDominio(`Réplicas fuera de rango para ${c.nombre} (${c.replicasMin}-${c.replicasMax})`, "DATO_INVALIDO");
    }
    c.replicas = replicas;
    return this.conMetricas(c);
  }

  async cambiarEstado(id: string, estado: EstadoComponente) {
    const c = this.componente(id);
    c.estado = estado;
    return this.conMetricas(c);
  }

  /** El API Gateway consulta esto: un microservicio caído responde 503 (circuit breaker). */
  servicioDisponible(servicio: string): { disponible: boolean; estado: EstadoComponente } {
    const c = this.componentes.get(servicio);
    return { disponible: !c || c.estado !== "CAIDO", estado: c?.estado ?? "OPERATIVO" };
  }

  registrarSolicitud(t: TrazaSolicitud) {
    this.trazas.push(t);
    if (this.trazas.length > 3000) this.trazas.splice(0, this.trazas.length - 3000);
  }

  async listarTrazas(limite = 200) {
    return this.trazas.slice(-limite).reverse();
  }

  async crearRespaldo(tipo: Respaldo["tipo"], usuario: string): Promise<Respaldo> {
    const datos: Record<string, Record<string, unknown>> = {};
    const resumen: Record<string, number> = {};
    for (const f of this.fuentes) {
      const campos: Record<string, unknown> = {};
      for (const k of Object.keys(f.objeto)) {
        if (f.excluir?.includes(k)) continue;
        const v = (f.objeto as Record<string, unknown>)[k];
        if (typeof v === "function") continue;
        campos[k] = clonarProfundo(v);
        const n = v instanceof Map ? v.size : Array.isArray(v) ? v.length : 0;
        if (n) resumen[`${f.nombre}.${k}`] = n;
      }
      datos[f.nombre] = campos;
    }
    const total = Object.values(resumen).reduce((s, n) => s + n, 0);
    const meta: Respaldo = { id: `BKP-${String(this.respaldos.length + 1).padStart(4, "0")}`, fecha: this.reloj.ahora(), tipo, usuario, tamanoBytes: total * 640, region: this.dr.regionActiva, resumen };
    this.respaldos.push({ meta, datos });
    return meta;
  }

  async listarRespaldos() {
    return this.respaldos.map((r) => r.meta).reverse();
  }

  async restaurarRespaldo(id: string): Promise<Respaldo> {
    const r = this.respaldos.find((x) => x.meta.id === id);
    if (!r) throw new ErrorDominio(`Respaldo ${id} no existe`, "NO_ENCONTRADO");
    for (const f of this.fuentes) {
      const campos = r.datos[f.nombre];
      if (!campos) continue;
      for (const [k, v] of Object.entries(campos)) (f.objeto as Record<string, unknown>)[k] = clonarProfundo(v);
    }
    return r.meta;
  }

  async estadoDR() {
    return { ...this.dr };
  }

  async conmutarRegion() {
    const nueva = this.dr.regionActiva === REGION_A ? REGION_B : REGION_A;
    this.dr = { ...this.dr, regionActiva: nueva, ultimaConmutacion: this.reloj.ahora(), replicacion: nueva === REGION_B ? "DEGRADADA" : "SINCRONIZADA" };
    for (const c of this.componentes.values()) c.region = nueva;
    return { ...this.dr };
  }
}
