# ERP Bancario Integral Cloud — Prototipo

Prototipo funcional de un **ERP bancario integral basado en cloud computing**, diseñado con **Clean Architecture**, para un banco con 250.000 clientes personales, 10.000 corporativos, 5 ciudades (Bogotá, Medellín, Cali, Barranquilla y Cartagena) y 500 colaboradores. Es la entrega del taller final de Diseño de Software.

Cada operación queda **registrada** (Core Banking + ERP), **validada** (reglas de dominio + Riesgos/AML), **contabilizada** (asiento de partida doble), **auditada** (registro con hash SHA-256 encadenado) y además **publica un evento** en el bus. En la interfaz, cada acción muestra un **comprobante de operación** con esas cinco etapas y los identificadores reales.

> La página **`/arquitectura`** es pública y contiene el mapa de la solución: diagrama interactivo de capas, flujo de una operación, la cobertura UC-001 a UC-020, los 9 dominios funcionales, actores → roles, componentes de infraestructura y un guion de demostración.

## Cobertura del enunciado

| Elemento del enunciado | Cobertura |
|---|---|
| Catálogo de casos de uso UC-001 a UC-020 | **20/20** implementados, con pantalla, caso de uso y pruebas |
| Arquitectura funcional (9 dominios) | **9/9** con pantallas agrupadas por dominio en el menú |
| Actores (11 + analista de cartera y cumplimiento) | **13 roles** con login simulado y autorización por rol |
| Core Banking transaccional | Núcleo de captación y colocación (`ICoreBanking` → `CoreBankingRepository`) |
| Resultado: registrada, validada, contabilizada y auditada | Plantilla `CasoDeUsoBase` y comprobante visible en cada operación |
| Componentes cloud esperados (12 capas) | Simulados en `/infraestructura` (ver la tabla en `/arquitectura`) |
| Canales: oficinas, portal web, app móvil y canales corporativos | Backoffice/caja, portal personas, portal empresarial y app móvil (`/movil`) |

## Funcionalidades por dominio

| Dominio | Qué se puede hacer |
|---|---|
| **Captación** | Abrir cuentas de ahorro (3 % EA) y corrientes (sobregiro, GMF 4x1000); constituir CDT con tasa por plazo; redimir CDT al vencimiento o cancelarlo anticipadamente con penalidad |
| **Colocación** | Solicitar crédito con simulador de cuota (sistema francés) y score; aprobar o rechazar según atribuciones; desembolsar con tabla de amortización; administrar cuotas y mora |
| **Clientes (CRM)** | Vincular clientes con KYC (PEP y actividades sensibles), actualizar datos con re-evaluación de riesgo, expediente digital con carga y descarga de documentos |
| **Riesgos** | AML (umbral y acumulado diario) y fraude (monto atípico) con reporte ROS a UIAF; riesgo crediticio (PD, pérdida esperada); riesgo operacional (SARO) con matriz probabilidad × impacto |
| **Gestión financiera** | Libro diario, balance de comprobación, balance general y estado de resultados, asientos manuales de ajuste, tesorería (encaje legal, inversiones TES) y presupuesto con semáforo |
| **Operaciones** | Caja (pagos, recaudos, retiros, traslados), transferencias, nómina masiva empresarial, monitor transaccional en vivo, conciliación Core vs Contabilidad vs ERP vs Data Lake y **cierre diario** |
| **Canales digitales** | Portal personas, portal empresarial, app móvil con límites propios y administración de canales (habilitar, mantenimiento, límites) |
| **BI y analítica** | Dashboard en vivo desde el Data Lake, catálogo bronce/plata/oro, linaje, reglas de calidad y modelos predictivos (PD explicable, pronóstico lineal) |
| **Gobierno, seguridad y TI** | IAM con 500 colaboradores (bloqueo, MFA, segregación de funciones), SIEM de accesos, matriz de permisos, auditoría con integridad verificable, infraestructura con escalamiento y caídas, respaldo/restauración y failover |

### Lo que hace que el prototipo sea "vivo"

- **Comprobante de operación**: después de cada comando aparece una tarjeta con las 5 etapas (registrada, validada, contabilizada, auditada y evento publicado), con el comprobante ERP, el asiento, el hash de auditoría y el offset del tópico.
- **Refresco automático**: cualquier operación refresca los paneles abiertos. BI, riesgos, SIEM, bus de eventos, infraestructura y operaciones además se actualizan solos (polling).
- **Cierre diario**: desde *Operaciones → Cierre diario*, el director financiero o TI adelanta la fecha de negocio 1, 7, 30 o 90 días. El proceso liquida intereses de ahorro, vence CDT, marca la mora, valora los TES, ajusta las provisiones y crea un respaldo. Después se ven los cambios en cartera, portal del cliente, estados financieros y BI.
- **Fallas simuladas**: si TI "tumba" `ms-pagos`, el API Gateway responde 503 (circuit breaker) y Riesgos registra automáticamente el incidente operacional.
- **Integración transversal**: un bloqueo en IAM impide el login y las llamadas al API; los límites de canal se aplican en los casos de uso; un respaldo restaurado devuelve saldos y créditos, pero conserva la auditoría.

## Cómo correrlo

Requisitos: Node.js 20 o superior y npm.

```bash
npm install
npm run dev        # http://localhost:3000
npm test           # 68 pruebas Vitest (dominio + casos de uso + semilla)
npm run lint       # ESLint, incluida la regla de dependencias entre capas
npm run build      # build de producción
```

Al entrar se muestra el **login simulado**: elija un rol y un cliente o colaborador del directorio. En el menú lateral, el selector **"Cambio rápido de rol"** permite recorrer todos los roles sin salir. Los datos semilla se cargan solos en el primer request.

### Guion sugerido para la demo (≈ 10 minutos)

1. **Cliente personal**: transferir a otra cuenta y mostrar el comprobante de 5 etapas. Abrir la app móvil (`/movil`) y pagar una cuota.
2. **Cliente corporativo**: pestaña *Nómina* → "Cargar ejemplo" → procesar el lote (una línea falla a propósito).
3. **Analista de crédito**: intentar aprobar el hipotecario de $650M (lo bloquean las atribuciones y queda auditado). Luego, como **director financiero** (comité), aprobarlo y desembolsarlo.
4. **Director financiero**: *Operaciones → Cierre diario* de 30 días. Revisar *Contabilidad → Estados financieros* y *Tesorería*.
5. **Analista de cartera**: ver cómo cambiaron mora y calificaciones (A–E), registrar una promesa de pago y ajustar provisiones.
6. **Administrador de TI**: simular la caída de `ms-pagos`, intentar pagar como cliente (503), recuperar el servicio, crear y restaurar un respaldo, deshabilitar la app móvil en *Canales*.
7. **Oficial de seguridad**: bloquear a `maria.rodriguez` e intentar entrar como cajero. Revisar el SIEM.
8. **Auditor**: verificar la cadena de hash, hacer la prueba de manipulación sobre un registro y ver cómo se detecta.
9. **Oficial de cumplimiento**: generar el ROE, el ROS y la cartera por calificación, y descargar el CSV con su radicado.

## Despliegue en Vercel

1. Suba el repositorio a GitHub.
2. En [vercel.com/new](https://vercel.com/new) importe el repositorio. Next.js se detecta solo y no requiere variables de entorno.
3. Seleccione la rama `prototipo` como rama de producción, o despliegue un preview de esa rama.

```bash
npm i -g vercel
vercel          # preview
vercel --prod   # producción
```

**Enlace público:** _(agregar aquí después del despliegue)_

## Arquitectura

Hay cuatro capas, y las dependencias **siempre apuntan hacia adentro**. ESLint (`no-restricted-imports` en `eslint.config.mjs`) impide que `domain` o `application` importen `adapters`, `infrastructure`, Next.js o React, y que `adapters` importe `infrastructure`.

```
            ┌───────────────────────────────────────────────┐
            │ CAPA 4  infrastructure/ + app/  (Next.js, UI,  │
            │   API Gateway, bus Kafka, plataforma cloud)    │
            │   ┌───────────────────────────────────────┐    │
            │   │ CAPA 3  adapters/ (controllers,        │    │
            │   │   presenters, gateways de salida)      │    │
            │   │   ┌───────────────────────────────┐    │    │
            │   │   │ CAPA 2  application/ (casos    │    │    │
            │   │   │   de uso UC-001..020 + puertos)│    │    │
            │   │   │   ┌───────────────────────┐    │    │    │
            │   │   │   │ CAPA 1  domain/       │    │    │    │
            │   │   │   │ (entidades y reglas)  │    │    │    │
            │   │   │   └───────────────────────┘    │    │    │
            │   │   └───────────────────────────────┘    │    │
            │   └───────────────────────────────────────┘    │
            └───────────────────────────────────────────────┘
```

### Flujo de una operación (ej. transferencia desde la app móvil)

```
UI (/movil) → fetch /api/transferencias
  → proxy.ts (API Gateway de borde: autenticación por sesión, autorización de pantallas)
  → app/api/[...ruta] → enrutador → manejador:
        política de rol + identidad activa en IAM (registrado en el SIEM) → circuit breaker del microservicio
  → PagoController → TransferirFondos (UC-010)
      1. valida                          (domain: Cuenta, CanalDigital, GMF)
      2. ejecuta en Core Banking         (ICoreBanking → CoreBankingRepository)
      3. evalúa Riesgos/AML (ambos lados)(IRiesgos → RiesgosAmlGateway)
      4. genera Asiento (partida doble)  (domain: Asiento)
      5. registra en ERP                 (IErp → ErpGateway, centro de costo por ciudad)
      6. publica transferencia.realizada (IBusEventos → BusEventosEnMemoria)
           ├─ ContabilidadPublisher → contabiliza el asiento
           ├─ DataLakePublisher     → guarda el evento crudo (BI)
           └─ CloudAdapter          → notifica al cliente
      7. registra Auditoría con hash     (IRegistroAuditoria → AuditoriaRepository SHA-256)
  ← Presenter → ViewModel en COP (es-CO) + traza (comprobante) + traceId para observabilidad
```

### Carpetas → capas de Clean Architecture

| Carpeta | Capa | Contenido |
|---|---|---|
| `src/domain/` | **1 — Entidades** | `Cliente` (KYC), `Cuenta`, `CDT`, `Credito`, `Cuota`, `Transaccion`, `Asiento`, `AlertaAML`, `Auditoria`, `GestionCobranza`, `IncidenteOperacional`, `UsuarioSistema`, `Conciliacion`; reglas en `ReglasRiesgo`, `Atribuciones`, `Cartera`, `EstadosFinancieros`, `Presupuesto`, `CanalDigital`, `Analitica`, `PlanDeCuentas`, `Evento`. TypeScript puro |
| `src/application/casos-de-uso/` | **2 — Casos de uso** | UC-001 a UC-010 en la raíz; subcarpetas `clientes/`, `cartera/`, `finanzas/`, `operaciones/`, `riesgos/`, `gobierno/` y `consultas/` |
| `src/application/puertos/` | **2 — Puertos** | `ICoreBanking`, `IErp`, `IRiesgos`, `IContabilidad`, `ICloud`, `IDataLake`, `IBusEventos`, `IRegistroAuditoria`, `IIdentidades`, `ICanales`, `IPlataforma`, `IReloj` |
| `src/application/comunes/` | **2** | `CasoDeUsoBase`: plantilla validar → core → riesgos → asiento → ERP → evento → auditoría, más la validación de canal |
| `src/adapters/controllers/` | **3 — Entrada** | `ClienteController`, `CreditoController`, `PagoController`, `CarteraController`, `FinanzasController`, `OperacionesController`, `RiesgosController`, `GobiernoController`, `ReportesController` |
| `src/adapters/presenters/` | **3 — Presenters** | Entidades → ViewModels con formato COP es-CO |
| `src/adapters/gateways/` | **3 — Salida** | `CoreBankingRepository`, `ErpGateway`, `RiesgosAmlGateway`, `ContabilidadPublisher`, `CloudAdapter`, `DataLakePublisher`, `AuditoriaRepository`, `IdentidadesRepository`, `CanalesRepository` |
| `src/infrastructure/eventos/` | **4** | `BusEventosEnMemoria`: simula Kafka con tópicos, offsets, suscriptores y registro de entregas |
| `src/infrastructure/servicios/` | **4** | `PlataformaCloudSimulada` (35 componentes, métricas, trazas, respaldos, DR) y `RelojAjustable` (fecha de negocio) |
| `src/infrastructure/gateway/` | **4** | Políticas del API Gateway por rol, sesión simulada |
| `src/infrastructure/api/` | **4** | Enrutador del API, control de acceso registrado, circuit breaker, comprobante de operación |
| `src/infrastructure/ui/` | **4** | Pantallas React, componentes shadcn/ui, gráficas SVG, hooks con polling |
| `src/infrastructure/semilla/` | **4** | Datos semilla, cargados ejecutando los propios casos de uso |
| `src/infrastructure/contenedor.ts` | **4** | Raíz de composición: conecta puertos con implementaciones |
| `src/proxy.ts` | **4** | API Gateway de borde (proxy de Next.js 16) |
| `src/app/` | **4 — Rutas** | Páginas y un route handler catch-all; solo delegan |
| `tests/` | — | Pruebas Vitest de dominio y casos de uso |

### Casos de uso → archivo

| Caso de uso | Archivo (`src/application/casos-de-uso/…`) | Pantalla |
|---|---|---|
| UC-001 Registrar y administrar clientes | `RegistrarCliente.ts`, `clientes/AdministrarCliente.ts` | `/backoffice` |
| UC-002 Abrir cuenta de ahorro | `AbrirCuenta.ts` | `/backoffice` |
| UC-003 Abrir cuenta corriente | `AbrirCuenta.ts` | `/backoffice` |
| UC-004 Constituir y administrar CDT | `ConstituirCDT.ts`, `RedimirCDT.ts` | `/cliente`, `/backoffice` |
| UC-005 Consultar saldos y movimientos | `ConsultarSaldosYMovimientos.ts` | `/cliente`, `/movil` |
| UC-006 Solicitar crédito | `SolicitarCredito.ts` | `/cliente`, `/creditos` |
| UC-007 Evaluar y aprobar crédito | `AprobarCredito.ts` | `/creditos` |
| UC-008 Desembolsar crédito | `DesembolsarCredito.ts` | `/creditos` |
| UC-009 Administrar cuotas y amortizaciones | `AdministrarCuotas.ts`, `operaciones/Operaciones.ts` (mora en el cierre) | `/creditos`, `/operaciones` |
| UC-010 Gestionar pagos y recaudos | `GestionarPago.ts`, `TransferirFondos.ts` (incluye `ProcesarNomina`) | `/caja`, `/cliente`, `/movil` |
| UC-011 Gestionar cartera y cobranza | `cartera/GestionarCartera.ts` | `/cartera` |
| UC-012 Gestionar contabilidad bancaria | `finanzas/GestionFinanciera.ts`, `consultas/ConsultasBackoffice.ts` | `/contabilidad`, `/tesoreria`, `/presupuesto` |
| UC-013 Administrar riesgos financieros | `riesgos/RiesgoOperacional.ts`, `consultas/ConsultasBackoffice.ts` | `/riesgos` |
| UC-014 Generar informes regulatorios | `gobierno/InformesRegulatorios.ts` | `/cumplimiento` |
| UC-015 Gestionar identidades y accesos | `gobierno/Identidades.ts` | `/seguridad` |
| UC-016 Administrar infraestructura Cloud | `gobierno/PlataformaTI.ts` (`ConsultarInfraestructura`, `OperarComponente`) | `/infraestructura`, `/admin` |
| UC-017 Gestionar respaldo y recuperación | `gobierno/PlataformaTI.ts` (`GestionarRespaldo`) | `/respaldo` |
| UC-018 Gestionar Data Lake y BI | `gobierno/DataLake.ts`, `consultas/ConsultarIndicadoresBI.ts` | `/bi`, `/datos` |
| UC-019 Gestionar auditoría y trazabilidad | `gobierno/PlataformaTI.ts` (`VerificarIntegridadAuditoria`), `consultas/ConsultasBackoffice.ts` | `/auditoria` |
| UC-020 Administrar canales digitales | `gobierno/PlataformaTI.ts` (`AdministrarCanales`) + `domain/CanalDigital.ts` | `/canales` |
| Operaciones: conciliación y cierre diario | `operaciones/Operaciones.ts` | `/operaciones` |

### Puertos → adaptadores

| Puerto (capa 2) | Implementación | Comportamiento simulado |
|---|---|---|
| `ICoreBanking` | `CoreBankingRepository` | Clientes, cuentas, CDT, créditos, transacciones y gestiones de cobranza |
| `IErp` | `ErpGateway` | Comprobantes por centro de costo, presupuesto, inversiones, conciliaciones e informes |
| `IRiesgos` | `RiesgosAmlGateway` | Reglas de `ReglasRiesgo`, alertas AML e incidentes operacionales |
| `IContabilidad` | `ContabilidadPublisher` | Suscriptor del bus: libro diario idempotente y balance |
| `ICloud` | `CloudAdapter` | Suscriptor del bus: notificaciones y almacenamiento de documentos (`s3://…`) |
| `IDataLake` | `DataLakePublisher` | Suscriptor `*`: zona raw de eventos |
| `IBusEventos` | `BusEventosEnMemoria` | Publicar/suscribir por tópico, offsets y entregas |
| `IRegistroAuditoria` | `AuditoriaRepository` | Append-only con hash SHA-256 encadenado y verificación |
| `IIdentidades` | `IdentidadesRepository` | Directorio de colaboradores y registro de accesos (SIEM) |
| `ICanales` | `CanalesRepository` | Configuración y límites por canal |
| `IPlataforma` | `PlataformaCloudSimulada` | Componentes cloud, métricas, trazas, respaldos y DR |
| `IReloj` | `RelojAjustable` | Fecha de negocio que avanza con el cierre diario |

Para cambiar a un RDBMS basta con escribir, por ejemplo, un `CoreBankingPostgresRepository` que implemente `ICoreBanking` y conectarlo en `contenedor.ts`. El dominio y los casos de uso no se tocan.

## Reglas de negocio implementadas

| Regla | Dónde |
|---|---|
| La cuenta de ahorro nunca queda con saldo negativo; la corriente, solo hasta su sobregiro | `domain/Cuenta.ts` |
| Intereses de ahorro 3 % EA (en el cierre); GMF 4x1000 sobre débitos de cuenta corriente | `domain/Cuenta.ts` |
| Cuota fija con sistema francés `C = P·i / (1 − (1+i)^−n)`, tasa mensual equivalente a la EA | `domain/Credito.ts` |
| Interés de CDT a plazo `monto·((1+EA)^(días/365) − 1)`; cancelación anticipada paga el 50 % del interés causado | `domain/CDT.ts` |
| El asiento siempre cuadra (débitos = créditos) | `domain/Asiento.ts` |
| Activo = Pasivo + Patrimonio + Utilidad del ejercicio | `domain/EstadosFinancieros.ts` |
| KYC: sin origen de fondos queda PENDIENTE; ser PEP o tener una actividad sensible sube el riesgo a ALTO | `domain/Cliente.ts` |
| Score determinístico 150–950 según cuota/ingreso y riesgo KYC | `domain/ReglasRiesgo.ts` |
| AML: transacción > $10.000.000 o acumulado diario > $10.000.000; fraude: > 5 veces el promedio del cliente | `domain/ReglasRiesgo.ts` |
| Atribuciones: analista ≤ $100M, gerente ≤ $500M, comité sin límite; score < 500 no se aprueba | `domain/Atribuciones.ts` |
| Calificación de cartera A–E por días de mora y provisión 1 %/5 %/20 %/50 %/100 % | `domain/Cartera.ts` |
| Riesgo operacional = probabilidad × impacto (bajo, moderado, alto, crítico); no se cierra sin plan | `domain/IncidenteOperacional.ts` |
| Canal habilitado y límites por transacción y diarios | `domain/CanalDigital.ts` |
| MFA obligatorio para roles privilegiados; nadie se bloquea ni cambia el rol a sí mismo | `domain/UsuarioSistema.ts`, `gobierno/Identidades.ts` |
| Encaje legal 8 % vista / 3,5 % CDT; no se invierte si queda en defecto | `finanzas/GestionFinanciera.ts` |
| Probabilidad de incumplimiento con regresión logística explicable; pronóstico por mínimos cuadrados | `domain/Analitica.ts` |

### Asientos contables (PUC simplificado)

| Operación | Débito | Crédito |
|---|---|---|
| Capital inicial del banco | 1110 Banco de la República | 3105 Capital |
| Apertura / recaudo | 1105 Caja | 2120 Ahorro / 2105 Corriente |
| Retiro | 2120 / 2105 | 1105 Caja |
| Transferencia | 2120/2105 origen (+GMF) | 2120/2105 destino + 2442 GMF |
| Constitución de CDT | 2120/2105 o 1105 | 2107 CDT |
| Redención de CDT | 2107 CDT + 5102 Intereses | 2120/2105 |
| Aprobación de crédito | 6205 Contingente | 6305 Contra |
| Desembolso | 1411 Cartera + reversión contingente | 2120/2105 |
| Pago de cuota | 2120/2105 o 1105 | 1411 Cartera + 4102 Intereses |
| Intereses de ahorro (cierre) | 5102 Gasto intereses | 2120 |
| Provisión de cartera | 5190 Gasto provisión | 1498 Provisión |
| Compra / valoración de TES | 1302 Inversiones | 1110 BanRep / 4108 Valoración |

## Eventos

Tópicos: `cliente.registrado`, `cliente.actualizado`, `cuenta.abierta`, `cdt.constituido`, `cdt.redimido`, `credito.solicitado`, `credito.aprobado`, `credito.rechazado`, `credito.desembolsado`, `pago.registrado`, `transferencia.realizada`, `nomina.procesada`, `cobranza.gestionada`, `provision.constituida`, `contabilidad.ajuste`, `tesoreria.inversion`, `intereses.liquidados`, `cierre.ejecutado`, `incidente.registrado`, `informe.generado`, `alerta.aml`.

| Suscriptor | Tópicos | Acción |
|---|---|---|
| `ContabilidadPublisher` | todos | Contabiliza el asiento que trae el evento (idempotente) |
| `DataLakePublisher` | `*` | Guarda el evento crudo; de aquí salen el BI y los modelos |
| `CloudAdapter` | captación, crédito, pagos, transferencias, cobranza | Notifica al cliente (campana del portal y de la app) |

## Roles

| Rol | Pantallas principales |
|---|---|
| Cliente personal / corporativo | Portal (transferencias, CDT, créditos, nómina para empresas, datos y documentos), app móvil |
| Asesor comercial | Vinculación y KYC, expediente digital, cuentas, CDT, radicación de créditos |
| Analista de crédito | Bandeja de créditos (hasta $100M), cartera |
| Analista de cartera | Cartera y cobranza, provisiones |
| Cajero | Caja (pagos, recaudos, retiros, traslados) |
| Gerente de oficina | Créditos hasta $500M, caja, cartera, operaciones, contabilidad, presupuesto, BI |
| Director financiero | Comité de crédito, contabilidad, tesorería, presupuesto, cierre diario, riesgos, BI, datos |
| Oficial de riesgos | AML/fraude, riesgo crediticio y operacional, informes, modelos |
| Oficial de cumplimiento | Informes regulatorios |
| Oficial de seguridad | Identidades y accesos, auditoría |
| Auditor | Auditoría (integridad y evidencias) y consulta transversal |
| Administrador de TI | Infraestructura, respaldo y DR, canales, bus de eventos, Data Lake, operaciones |

Las políticas están en `src/infrastructure/gateway/politicas.ts`. `src/proxy.ts` las aplica a las pantallas y el enrutador del API al resto: 401 sin sesión, 403 si el rol no tiene permiso o la identidad está bloqueada, y todo queda registrado en el SIEM.

## Datos semilla

- **Clientes**: 30 (18 naturales y 12 empresas) en las 5 ciudades, con cuentas de ahorro y corriente.
- **CDT**: 5.
- **Créditos**: 13, en todos los estados, incluidos mora con calificaciones B, D y E y un crédito pagado por completo.
- **Colaboradores**: 500 en el directorio IAM.
- **Tesorería**: capital del banco en el Banco de la República y 2 inversiones en TES.
- **Movimientos**: transferencias por web y móvil, una nómina empresarial, movimientos de caja de los últimos 15 días y casos AML (uno reportado a UIAF).
- **Gestión**: gestiones de cobranza, 3 incidentes operacionales, una conciliación, un informe ROE, un respaldo inicial e intentos fallidos auditados.

Todo se carga **ejecutando los mismos casos de uso**, así que contabilidad, Data Lake, auditoría y ERP quedan consistentes y conciliados desde el inicio.

## Limitaciones del prototipo

- **Persistencia en memoria.** El estado se pierde al reiniciar. En Vercel, cada arranque en frío vuelve a cargar la semilla. Todo el API pasa por un único route handler (`app/api/[...ruta]`) para compartir la misma instancia en memoria.
- **Login simulado.** La sesión es una cookie sin firmar con el rol elegido; el MFA es simulado.
- **Servicios externos simulados.** ERP, Riesgos, cloud, Data Lake, Kafka, Kubernetes y DR son simulaciones que respetan el contrato de sus puertos. Las métricas de observabilidad sí son reales: salen de las solicitudes al API.

## Stack

Next.js 16 (App Router), TypeScript estricto, Tailwind CSS 4, shadcn/ui, Vitest y Vercel.
