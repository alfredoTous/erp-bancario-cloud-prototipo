# ERP Bancario Integral Cloud — Prototipo

Prototipo funcional de un ERP bancario para un banco con 250.000 clientes personales, 10.000 corporativos, 5 ciudades (Bogotá, Medellín, Cali, Barranquilla y Cartagena) y 500 colaboradores. Está construido con **Clean Architecture** y es la entrega del taller final de Diseño de Software.

Cada operación queda **registrada** (Core Banking), **validada** (reglas de dominio + Riesgos/AML), **contabilizada** (asiento de partida doble) y **auditada** (registro de trazabilidad), y además publica un **evento** en el bus.

> Es un prototipo académico: la persistencia es en memoria y el login es simulado. Ver [Limitaciones](#limitaciones-del-prototipo).

## Productos y funcionalidades

| Área | Funcionalidad |
|---|---|
| Captación | Cuenta de ahorro, cuenta corriente (con sobregiro), CDT con interés a plazo |
| Colocación | Crédito hipotecario, vehicular, educativo y libre inversión (sistema francés) |
| Canales | Portal cliente, portal empresarial y backoffice (layout responsive = app móvil) |
| Riesgos | Score crediticio determinístico, reglas AML (umbral y acumulado diario) y fraude (monto atípico) |
| Contabilidad | Libro diario de partida doble y balance de comprobación (PUC simplificado) |
| Auditoría | Línea de tiempo filtrable por usuario, operación y fecha (incluye intentos fallidos) |
| BI | KPIs calculados desde los eventos crudos del Data Lake |
| TI | Estado de servicios cloud simulados, visor del bus de eventos e integración ERP |

## Cómo correrlo

Requisitos: Node.js 20 o superior y npm.

```bash
npm install
npm run dev        # http://localhost:3000
npm test           # pruebas Vitest (dominio + casos de uso)
npm run lint       # ESLint, incluida la regla de dependencias entre capas
npm run build      # build de producción
```

Al entrar se muestra un **login simulado**: elija un rol (y un cliente, si el rol es de cliente). Los datos semilla se cargan solos en el primer request.

### Recorrido sugerido para la demo

1. **Cliente personal** → *Mis productos*: ver saldos y movimientos, solicitar un crédito (con simulador de cuota), constituir un CDT, pagar una cuota.
2. **Analista de crédito** → *Bandeja*: aprobar un crédito de hasta $100 millones; intentar uno de $650 millones (se rechaza por atribuciones); desembolsar un crédito aprobado; ver la tabla de amortización.
3. **Gerente de oficina** → aprobar el crédito de $120 millones que el analista no puede aprobar.
4. **Cajero** → *Caja*: recaudo mayor a $10.000.000 (genera alerta AML), retiro sin fondos (falla y queda auditado), pago de cuota en efectivo.
5. **Oficial de riesgos** → revisar y cerrar alertas.
6. **Director financiero** → *Contabilidad* (balance cuadrado) y *BI*.
7. **Auditor** → *Auditoría*: filtrar por `UC-007` o por usuario.
8. **Administrador de TI** → *Admin TI*: servicios y visor del bus (tópico, offset, entregas por suscriptor).

## Despliegue en Vercel

1. Suba el repositorio a GitHub.
2. En [vercel.com/new](https://vercel.com/new) importe el repositorio. Next.js se detecta solo y no hace falta configurar variables de entorno.
3. Elija la rama `prototipo` como rama de producción, o despliegue un preview de esa rama.

Con la CLI:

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
            │   API Gateway, bus de eventos, servicios cloud)│
            │   ┌───────────────────────────────────────┐    │
            │   │ CAPA 3  adapters/ (controllers,        │    │
            │   │   presenters, gateways de salida)      │    │
            │   │   ┌───────────────────────────────┐    │    │
            │   │   │ CAPA 2  application/ (casos    │    │    │
            │   │   │   de uso + puertos)            │    │    │
            │   │   │   ┌───────────────────────┐    │    │    │
            │   │   │   │ CAPA 1  domain/       │    │    │    │
            │   │   │   │ (entidades y reglas)  │    │    │    │
            │   │   │   └───────────────────────┘    │    │    │
            │   │   └───────────────────────────────┘    │    │
            │   └───────────────────────────────────────┘    │
            └───────────────────────────────────────────────┘
```

### Flujo de una operación (ej. pago de cuota)

```
UI (Caja) → fetch /api/pagos → proxy.ts (API Gateway: sesión + rol)
  → app/api/[...ruta] → enrutador → PagoController → GestionarPago (UC-010)
      1. valida                          (domain: Cuenta, Credito)
      2. ejecuta en Core Banking         (ICoreBanking → CoreBankingRepository)
      3. evalúa Riesgos/AML              (IRiesgos → RiesgosAmlGateway)
      4. genera Asiento (partida doble)  (domain: Asiento)
      5. registra en ERP                 (IErp → ErpGateway)
      6. publica evento pago.registrado  (IBusEventos → BusEventosEnMemoria)
           ├─ ContabilidadPublisher → contabiliza el asiento en el libro
           ├─ DataLakePublisher     → guarda el evento crudo (BI)
           └─ CloudAdapter          → notifica al cliente
      7. registra Auditoría              (IRegistroAuditoria → AuditoriaRepository)
  ← PagoPresenter → ViewModel con montos en COP (es-CO)
```

### Carpetas → capas de Clean Architecture

| Carpeta | Capa | Contenido |
|---|---|---|
| `src/domain/` | **1 — Entidades** | `Cliente` (KYC), `Cuenta`, `CDT`, `Credito`, `Cuota`, `Transaccion`, `Asiento`, `AlertaAML`, `Auditoria`, `ReglasRiesgo`, `Atribuciones`, `PlanDeCuentas`, `Evento`. TypeScript puro |
| `src/application/casos-de-uso/` | **2 — Casos de uso** | UC-001 a UC-010 y consultas de backoffice |
| `src/application/puertos/` | **2 — Puertos** | `ICoreBanking`, `IErp`, `IRiesgos`, `IContabilidad`, `ICloud`, `IDataLake`, `IBusEventos`, `IRegistroAuditoria`, `IReloj` |
| `src/application/comunes/` | **2** | `CasoDeUsoBase`: la plantilla validar → core → riesgos → asiento → ERP → evento → auditoría |
| `src/adapters/controllers/` | **3 — Adaptadores de entrada** | `ClienteController`, `CreditoController`, `PagoController`, `ReportesController` |
| `src/adapters/presenters/` | **3 — Presenters** | Transforman entidades en ViewModels (formato COP es-CO) |
| `src/adapters/gateways/` | **3 — Adaptadores de salida** | `CoreBankingRepository`, `ErpGateway`, `RiesgosAmlGateway`, `ContabilidadPublisher`, `CloudAdapter`, `DataLakePublisher`, `AuditoriaRepository` (en memoria, con el contrato del puerto) |
| `src/infrastructure/eventos/` | **4 — Frameworks y drivers** | `BusEventosEnMemoria`, que simula Kafka (tópicos, offsets, suscriptores) |
| `src/infrastructure/gateway/` | **4** | Políticas del API Gateway por rol y sesión simulada |
| `src/infrastructure/api/` | **4** | Enrutador HTTP y traducción de errores de dominio a códigos HTTP |
| `src/infrastructure/ui/` | **4** | Pantallas React, componentes shadcn/ui y hooks |
| `src/infrastructure/semilla/` | **4** | Datos semilla, cargados ejecutando los propios casos de uso |
| `src/infrastructure/contenedor.ts` | **4** | Raíz de composición: conecta puertos con implementaciones |
| `src/proxy.ts` | **4** | API Gateway simulado (proxy/middleware de Next.js 16): autenticación y autorización por rol |
| `src/app/` | **4 — Rutas Next.js** | Páginas y un route handler catch-all; solo delegan a infraestructura/adaptadores |
| `tests/` | — | Pruebas Vitest de dominio y de casos de uso |

### Casos de uso → archivo

| Caso de uso | Archivo |
|---|---|
| UC-001 RegistrarCliente (KYC) | `src/application/casos-de-uso/RegistrarCliente.ts` |
| UC-002 / UC-003 AbrirCuenta (ahorro / corriente) | `src/application/casos-de-uso/AbrirCuenta.ts` |
| UC-004 ConstituirCDT | `src/application/casos-de-uso/ConstituirCDT.ts` |
| UC-005 ConsultarSaldosYMovimientos | `src/application/casos-de-uso/ConsultarSaldosYMovimientos.ts` |
| UC-006 SolicitarCredito | `src/application/casos-de-uso/SolicitarCredito.ts` |
| UC-007 AprobarCredito (atribuciones) | `src/application/casos-de-uso/AprobarCredito.ts` |
| UC-008 DesembolsarCredito | `src/application/casos-de-uso/DesembolsarCredito.ts` |
| UC-009 AdministrarCuotas | `src/application/casos-de-uso/AdministrarCuotas.ts` |
| UC-010 GestionarPago (pagos, recaudos y retiros) | `src/application/casos-de-uso/GestionarPago.ts` |
| Consultas (bandeja, libro, alertas, auditoría, plataforma) | `src/application/casos-de-uso/consultas/ConsultasBackoffice.ts` |
| Indicadores BI desde el Data Lake | `src/application/casos-de-uso/consultas/ConsultarIndicadoresBI.ts` |

### Puertos → adaptadores

| Puerto (capa 2) | Implementación (capa 3/4) | Comportamiento simulado |
|---|---|---|
| `ICoreBanking` | `CoreBankingRepository` | Maps en memoria: clientes, cuentas, CDT, créditos y transacciones |
| `IErp` | `ErpGateway` | Asigna centro de costo por ciudad y comprobante consecutivo |
| `IRiesgos` | `RiesgosAmlGateway` | Aplica `ReglasRiesgo` del dominio y guarda las alertas |
| `IContabilidad` | `ContabilidadPublisher` | Suscriptor del bus; libro diario y balance |
| `ICloud` | `CloudAdapter` | Suscriptor del bus; notificaciones email/SMS/push y documentos (`s3://…`) |
| `IDataLake` | `DataLakePublisher` | Suscriptor `*` del bus; zona raw de eventos |
| `IBusEventos` | `BusEventosEnMemoria` | Publicar/suscribir por tópico, offsets por tópico, registro de entregas |
| `IRegistroAuditoria` | `AuditoriaRepository` | Registro append-only |

Para pasar a un RDBMS basta con escribir, por ejemplo, un `CoreBankingPostgresRepository` que implemente `ICoreBanking` y cambiarlo en `contenedor.ts`. El dominio y los casos de uso no se tocan.

## Reglas de negocio implementadas

| Regla | Dónde |
|---|---|
| La cuenta de ahorro nunca queda con saldo negativo; la corriente, solo hasta su cupo de sobregiro | `domain/Cuenta.ts` |
| Cuota fija con sistema francés `C = P·i / (1 − (1+i)^−n)`, con tasa mensual equivalente a la EA; la última cuota absorbe el redondeo | `domain/Credito.ts` |
| Interés de CDT a plazo: `monto · ((1+EA)^(días/365) − 1)`; plazos de 90/180/360/540 días | `domain/CDT.ts` |
| El asiento siempre cuadra (débitos = créditos), con al menos dos líneas y sin valores negativos | `domain/Asiento.ts` |
| KYC: sin origen de fondos queda PENDIENTE; ser PEP o tener una actividad sensible sube el riesgo a ALTO | `domain/Cliente.ts` |
| Score determinístico 150–950 según la relación cuota/ingreso y el riesgo KYC | `domain/ReglasRiesgo.ts` |
| AML: transacción > $10.000.000, o varias en el día que suman > $10.000.000 | `domain/ReglasRiesgo.ts` |
| Fraude: monto > 5 veces el promedio histórico del cliente | `domain/ReglasRiesgo.ts` |
| Atribuciones: analista ≤ $100M, gerente ≤ $500M, más arriba comité (director financiero); score < 500 no se aprueba | `domain/Atribuciones.ts`, `AprobarCredito.ts` |
| Un cliente solo opera sus propios productos; el efectivo solo se mueve en caja | `CasoDeUsoBase.ts`, `GestionarPago.ts` |

### Asientos contables por operación (PUC simplificado)

| Operación | Débito | Crédito |
|---|---|---|
| Apertura / recaudo | 1105 Caja | 2120 Depósitos de ahorro / 2105 Cuenta corriente |
| Retiro | 2120 / 2105 | 1105 Caja |
| CDT | 2120 / 2105 (o 1105 Caja) | 2107 CDT |
| Aprobación de crédito | 6205 Créditos aprobados no desembolsados | 6305 Contingentes (contra) |
| Desembolso | 1411 Cartera + reversión de la contingencia | 2120 / 2105 Depósitos |
| Pago de cuota | 2120 / 2105 o 1105 Caja | 1411 Cartera (capital) + 4102 Ingresos por intereses |

La solicitud de crédito (UC-006), la consulta de saldos (UC-005) y la administración de cuotas (UC-009) no mueven dinero. Por eso no generan asiento, pero sí se validan, se publican o se auditan según el caso.

## Eventos

Tópicos: `cliente.registrado`, `cuenta.abierta`, `cdt.constituido`, `credito.solicitado`, `credito.aprobado`, `credito.rechazado`, `credito.desembolsado`, `pago.registrado`, `alerta.aml`.

| Suscriptor | Tópicos | Acción |
|---|---|---|
| `ContabilidadPublisher` | todos | Contabiliza el asiento que trae el evento (idempotente) |
| `DataLakePublisher` | `*` | Guarda el evento crudo; de aquí salen los KPIs del BI |
| `CloudAdapter` | cuenta, cdt, crédito y pago | Notifica al cliente |

## Roles y pantallas

| Rol | Pantallas |
|---|---|
| Cliente personal / corporativo | Mis productos (saldos, movimientos, solicitar crédito, CDT, pagar cuota) |
| Asesor comercial | Backoffice (KYC, cuentas, CDT), radicar créditos |
| Analista de crédito | Bandeja de créditos (aprueba hasta $100M y desembolsa) |
| Cajero | Caja (pagos de cuota, recaudos, retiros) |
| Gerente de oficina | Backoffice, bandeja (hasta $500M), caja, contabilidad, BI |
| Director financiero | Bandeja (comité, sin límite), contabilidad, riesgos, BI |
| Oficial de riesgos | Riesgos y AML (gestiona alertas) |
| Auditor | Auditoría, contabilidad, riesgos y BI (solo lectura) |
| Administrador de TI | Admin TI, auditoría |

Las políticas están en `src/infrastructure/gateway/politicas.ts` y las aplica `src/proxy.ts` tanto en las páginas como en el API (401 si no hay sesión, 403 si el rol no tiene permiso).

## Datos semilla

Son 30 clientes (18 personas naturales y 12 empresas) repartidos en las 5 ciudades, con cuentas de ahorro y corrientes, 5 CDT, 10 créditos (4 desembolsados con cuotas pagadas y uno en mora, 2 aprobados, 1 rechazado y 3 solicitados que requieren analista, gerente y comité) y movimientos de caja de los últimos 15 días, incluidos casos AML. La semilla se carga **ejecutando los mismos casos de uso**, así que el libro contable, el Data Lake y la auditoría quedan consistentes desde el inicio.

## Limitaciones del prototipo

- **Persistencia en memoria.** El estado se pierde al reiniciar el servidor. En Vercel, cada arranque en frío de la función vuelve a cargar los datos semilla. Por eso todo el API pasa por un único route handler (`app/api/[...ruta]`): así comparte la misma instancia en memoria.
- **Login simulado.** La sesión es una cookie sin firmar con el rol elegido. Sirve para demostrar la autorización por rol, no para producción.
- Los servicios externos (ERP, Riesgos, cloud, Data Lake, Kafka) son simulaciones que respetan el contrato de sus puertos.

## Stack

Next.js 16 (App Router), TypeScript estricto, Tailwind CSS 4, shadcn/ui, Vitest y Vercel.
