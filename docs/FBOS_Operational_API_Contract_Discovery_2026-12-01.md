# FBOS — Operational API Contract Discovery

**Fecha de corte:** 1 de diciembre de 2026

**Modalidad:** auditoría de solo lectura

**Estado:** borrador de normalización; no desplegado

## 1. Resumen ejecutivo

La auditoría confirma que FBOS ya posee un patrón operativo común, aunque todavía no existe un contrato universal formal:

```text
Action
 ├─ tipo / vertical
 ├─ estado y workflow
 ├─ payload operativo
 ├─ asignaciones
 ├─ información financiera
 ├─ comentarios y evidencias
 ├─ historial/eventos
 └─ metadatos de creación, actualización e idempotencia
```

Los contratos más maduros son:

- **Agrolucha:** documento Action en KV, índice e idempotencia en D1 y evidencias en R2.
- **Surf Synergy V1:** Coaches y Drivers sobre el mismo modelo Action; Drivers valida y recalcula finanzas en backend.
- **Ding Repairs:** modelo relacional D1 con jobs, customers, boards, events, comments, idempotency y email outbox.
- **Landing Internal API:** colecciones administrativas genéricas en KV; todavía no representa un modelo operacional multi-tenant normalizado.

Las principales brechas son tenant/workspace implícitos, estados guardados como etiquetas visibles, permisos no normalizados, eventos heterogéneos, ausencia de paginación común y contratos diferentes para idempotencia, concurrencia, comentarios y adjuntos.

La recomendación es introducir `api.fbos.org/v1` como fachada y capa de normalización, no como reemplazo inmediato de los Workers existentes.

## 2. Clasificación de evidencia

| Marca | Significado |
|---|---|
| Verificado | Confirmado directamente en código, migraciones o pruebas |
| Inferido | Deducido de consumidores o combinaciones de código |
| Propuesto | Parte del estándar objetivo; no existe actualmente |
| No verificable | No había código o configuración suficiente |

Fuentes prioritarias revisadas:

- `fbos-agrolucha/worker/src/index.js`
- `fbos-agrolucha/worker/src/authoritative-index.js`
- `surf-synergy-drivers-integration/workers/surf-synergy-api.js`
- `surf-synergy-drivers-integration/drivers-domain.js`
- `surf-synergy-drivers-integration/app.js`
- `tthe_board_repair_centre/worker/src/domain.js`
- `tthe_board_repair_centre/worker/src/worker.js`
- `tthe_board_repair_centre/worker/migrations/0001_initial.sql`
- `fbos-landing/internal-api/src/worker.js`

Los Workers `fbos-core-api` y `fbos-core-engine` fueron identificados como recursos activos, pero su código fuente no estaba disponible para recuperar contratos verificables.

## 3. FBOS Universal Data Dictionary

| Campo | Tipo | Control | Clasificación | Observación |
|---|---|---|---|---|
| `action_id` / `id` | string | Backend | Universal | Identificador operativo; formato distinto por vertical |
| `reference` | string/null | Backend | Universal | Ding separa UUID interno y referencia `TBRC-*` |
| `demo` | string | Backend | Legacy | Discriminador histórico |
| `report_type` | string | Backend | Module-specific | Drivers usa `DRIVER_REPORT` |
| `schema_version` | integer | Backend | Universal propuesto | Drivers usa versión `1` |
| `state` / `status` | string | Backend | Universal | Mezcla ID técnico y etiqueta visible |
| `urgency` | enum | Backend | Module-specific | `standard` o `urgent` |
| `payload` | object | Mixto | Universal | Datos variables del módulo |
| `created_at` | ISO 8601 | Backend | Universal | UTC |
| `updated_at` | ISO 8601 | Backend | Universal | UTC |
| `closed_at` | ISO 8601/null | Backend | Universal | Fecha terminal |
| `version` | integer | Backend | Universal | Concurrencia optimista |
| `history` | Event[] | Backend | Universal | Incrustado en Actions KV |
| `client_submission_id` | string | Cliente + backend | Universal | Idempotencia lógica |
| `captured_at` | ISO/string | Cliente | Universal | Captura en dispositivo |
| `received_at` | ISO 8601 | Backend | Universal | Recepción del servidor |
| `source` | string | Backend/validado | Universal | Origen de la Action |
| `origin_label` | string | Backend | Universal propuesto | Etiqueta legible del origen |

Clasificación objetivo: **Universal**, **Module-specific**, **Tenant-specific** y **Legacy**.

## 4. Matriz de campos por vertical

### 4.1 Agrolucha — Flota

Campos requeridos en creación: `customer_name`, `customer_phone`, `category`, `description`.

Campos operativos recuperados:

| Grupo | Campos |
|---|---|
| Idempotencia/tiempo | `client_submission_id`, `captured_at`, `received_at` |
| Reportante | `customer_name`, `customer_phone`, `telefono` |
| Solicitud | `tipo_solicitud`, `asunto`, `category`, `description`, `urgency` |
| Vehículo | `vehiculo_id`, `placa`, `marca`, `modelo`, `color`, `anio`, `vin_serial` |
| Centro de costo | `centro_costo_id`, `centro_costo_nombre` |
| Ubicación | `location`, `ubicacion_accidentado`, `google_maps_url`, `waze_url` |
| Taller/proveedor | `taller_asignado`, `assigned_workshop`, `taller`, `taller_proveedor_codigo_profit`, `taller_proveedor_nombre`, `taller_proveedor_rif` |
| Evidencias | `evidence_files`, `evidence_key`, `evidence_url`, `evidence_name`, `evidence_type`, `evidence_size` |
| Presupuesto | `budget_title`, `budget_description`, `budget_comments`, `budget_total`, `budget_currency`, `budget_attachment_*`, `budget_evidence_files`, `budget_revisions` |

Evidencias: máximo 3 archivos, 10 MiB por archivo y 25 MiB total. MIME permitidos: JPEG, PNG, WEBP, HEIC/HEIF, MP4, QuickTime y WEBM. Los documentos presupuestarios aceptan PDF, JPEG, PNG, DOC y DOCX.

### 4.2 Surf Synergy V1 — Coaches

Cabecera recuperada:

- `client_submission_id`
- `coach_name`, `coach_id`, `coach_email`
- `coach_bank`, `coach_usd_account`
- `coach_aplica_iva`, `coach_vat_applies`, `coach_vat_rate`
- snapshot `coach`
- `report_period`, `report_period_range`
- `weekly_report`
- `weekly_total_usd`, `class_amount_usd`
- `surf_transfer`, `surf_transfer_amount`, `surf_transfer_note`
- `vat_rate`, `vat_amount_usd`, `total_payable_usd`
- `student_name`, `class_value_usd`
- `comments`, `declaration_accepted`

Cada día puede contener `day`, `report_date`, `selected`, `class_selected`, `sup`, `location`, `type`, `extra_hours`, importes base, no-show, long session, extra session, video analysis, contrast therapy, pool training, Host, Surf Transfer y `day_total`.

**Brecha:** Drivers recalcula importes en servidor; el contrato histórico de Coaches confía en mayor medida en valores originados en frontend. Coaches no debe convertirse en contrato financiero universal hasta normalizar esta autoridad.

Regla Host verificada: el servicio Host debe reportarse por separado y no mezclarse con otros servicios. Existen restricciones particulares para el usuario Host autorizado.

### 4.3 Surf Synergy V1 — Drivers

| Campo | Tipo | Regla |
|---|---|---|
| `report_type` | const | `DRIVER_REPORT` |
| `schema_version` | integer | `1` |
| `client_submission_id` | string | Idempotencia |
| `driver_name` | string | Requerido, máximo 80 |
| `week_start` | date | `YYYY-MM-DD` |
| `week_end` | date | `week_start + 6 días` |
| `days` | array | 1–7 días únicos |
| `declaration_accepted` | boolean | Debe ser `true` |
| `driver_financial` | object | Recalculado por backend |

Cada día contiene `date` y 1–10 `trips`. Cada traslado contiene:

- `trip_type`: `arr`, `arr-dep`, `dep`, `local`.
- `distance_band`: `none`, `d5to60`, `d61to120`.
- `waiting_hours`: entero 0–12.
- `route`: máximo 120 caracteres.

Tarifas verificadas:

| Concepto | USD |
|---|---:|
| ARR | 45 |
| ARR/DEP | 70 |
| DEP | 45 |
| Local hasta 2 horas | 25 |
| 5–60 km adicionales | 15 |
| 61–120 km adicionales | 30 |
| Espera después de 3 horas | 15/hora |

El backend calcula importes base, distancia, espera reportada y facturable, totales por traslado, día y semana.

### 4.4 Ding Repairs — Landing enquiry

`intent=landing_enquiry`, `source=landing_quote_request`, `customer_name`, `customer_email`, `customer_phone`, `category`, `description`, `urgency` y opcionalmente `boards`.

Validaciones: nombre máximo 120; email obligatorio y normalizado, máximo 254; teléfono máximo 40; categoría máximo 120; descripción 3–4000.

### 4.5 Ding Repairs — Internal Job Intake

`intent=repair_job`, `source=internal_job_intake` y 1–6 boards. Cada board contiene posición, label, brand, material, damage types, damage other, description y quoted price. El precio se persiste en centavos y el total del job se recalcula mediante trigger D1.

## 5. Workflows

### Agrolucha

```text
Nuevas → Validadas → Revisión de presupuesto → Aprobación
→ En ejecución → En revisión → Cerradas
```

`Descartado` es terminal y requiere motivo. Retornos especiales verificados:

- `Aprobación → Revisión de presupuesto` por rechazo.
- `En ejecución → Revisión de presupuesto` mediante revisión controlada.

### Surf Synergy

```text
Nuevas → Validadas → Asignadas → En ejecución → En revisión → Cerradas
```

Etiquetas operativas del Canvas: Nueva clase reportada, Pendiente de pago, En planilla y Pagada. Coaches y Drivers reutilizan el mismo workflow persistido.

### Ding Repairs

```text
Nuevas → Validadas → Asignadas → En ejecución → En revisión → Cerradas
```

La notificación de Ready for Pickup se activa técnicamente en `En ejecución → En revisión`. La etiqueta de negocio no es un estado persistido independiente.

## 6. Fechas

Campos identificados: `created_at`, `updated_at`, `closed_at`, `captured_at`, `received_at`, `discarded_at`, `report_date`, `week_start`, `week_end`, `paidAt`, `dueDate`, `nextChargeDate`, `expenseDate`, `expires_at` y `next_attempt_at`.

La mayoría usa UTC ISO 8601. No existe una zona horaria universal persistida. El estándar debe separar `occurred_at`, `captured_at`, `received_at`, `created_at` y `occurred_timezone`.

## 7. Identidad y autorización

### Agrolucha

| Capacidad | Admin | Validator | Approver | Auditor |
|---|---:|---:|---:|---:|
| Ver History/detalle/presupuesto/evidencia | Sí | Sí | Sí | Sí |
| Editar Action | Sí | Sí | No | No |
| Gestionar presupuesto | Sí | Sí | No | No |
| Aprobar/rechazar | Sí | No | Sí | No |
| Cerrar | Sí | No | No | No |
| Añadir evidencia | Sí | No | No | No |
| Comentar | Sí | Sí | Sí | Sí |

Sesiones KV de 8 horas. Roles: `admin`, `validator`, `approver`, `auditor`.

### Surf Synergy

Roles observados: `intake`, `payments`, `auditor`, `host_viewer` y administración de Pages. Pages autentica al usuario y consume el Worker mediante token interno. La autorización está distribuida entre ambas capas.

### Ding Repairs

Landing submission es público; Internal Intake, Canvas, pricing, comments y transitions requieren operador autenticado. Las sesiones se almacenan en D1. No se verificó una matriz RBAC suficientemente formal para inventar permisos adicionales.

### Landing Internal

Bearer administrativo único, sin RBAC granular verificado.

## 8. Attachments y Comments

Contrato Attachment propuesto:

```json
{
  "id": "att_demo_001",
  "action_id": "act_demo_001",
  "category": "evidence",
  "name": "evidencia.jpg",
  "media_type": "image/jpeg",
  "size_bytes": 483920,
  "storage_provider": "r2",
  "sha256": "digest-ficticio",
  "created_at": "2026-12-01T14:05:00Z",
  "created_by": {"type": "user", "id": "usr_demo"},
  "visibility": "workspace"
}
```

Contrato Comment propuesto:

```json
{
  "id": "com_demo_001",
  "action_id": "act_demo_001",
  "body": "Comentario ficticio",
  "author": {"id": "usr_demo", "display_name": "Usuario Demo", "role": "validator"},
  "created_at": "2026-12-01T14:10:00Z",
  "edited_at": null
}
```

## 9. Operational Memory y eventos

Eventos recuperados incluyen:

- Agrolucha: `action.created`, cambio de estado, `incident_discarded`, `urgency.changed`, `request_type.changed`, `workshop.assigned`, adjuntos/evidencias de presupuesto, `evidence.added`, `comment.created`, `auth.login`, `auth.logout`.
- Ding: `enquiry.created`, `job.created`, cambios de estado/precio, comentarios, `notification.skipped`, `job.created.customer`, `job.created.workshop`, `job.ready_for_collection`.
- Surf: creación, cambios de estado, comentarios, actualización de payload, operaciones Host y auditoría D1.

Evento universal propuesto:

```json
{
  "id": "evt_demo_001",
  "tenant_id": "tenant_demo",
  "workspace_id": "workspace_demo",
  "action_id": "act_demo_001",
  "type": "action.state_changed",
  "occurred_at": "2026-12-01T14:12:00Z",
  "actor": {"type": "user", "id": "usr_demo"},
  "data": {"from_state_id": "new", "to_state_id": "validated"},
  "correlation_id": "corr_demo_001",
  "resource_version": 4
}
```

## 10. Inventario resumido de endpoints

### Agrolucha

- `GET /health`
- `POST /api/demos/flota/auth/login|logout|bootstrap|users`
- `GET /api/demos/flota/auth/me`
- `POST /api/demos/flota/submit`
- `POST /actions` (alias legacy)
- `GET /api/demos/flota/actions`
- `GET /api/demos/flota/actions/closed`
- `GET|PATCH|PUT|POST /api/demos/flota/actions/{id}`
- `PATCH /api/demos/flota/actions/{id}/state`
- `GET|POST /api/demos/flota/actions/{id}/comments`
- `POST|PATCH /api/demos/flota/actions/{id}/evidence`
- `GET /api/demos/flota/files/{key}`

### Surf Synergy

- `GET /health`
- `POST /api/demos/surf-synergy-client/submit`
- `POST /api/demos/surf-synergy-client/drivers/submit`
- `GET /actions`, `/actions/closed`, `/actions/{id}` bajo la base anterior
- `PATCH|PUT|POST /actions/{id}`
- `PATCH /actions/{id}/state`
- `GET|POST /actions/{id}/comments`

### Ding Repairs

- `GET /health`
- `POST /api/v1/auth/login|logout`
- `GET /api/v1/auth/session`
- `POST /api/v1/public/submissions`
- `POST /api/v1/internal/submissions`
- `GET /api/v1/jobs`
- `GET /api/v1/jobs/{id}`
- `PATCH|POST /api/v1/jobs/{id}/state`
- `PATCH|POST /api/v1/jobs/{id}/pricing`
- `GET|POST /api/v1/jobs/{id}/comments`
- aliases `/api/demos/ding/*`

### Landing Internal

Colecciones: `actions`, `clients`, `subscriptions`, `projects`, `invoices`, `payments`, `expenses`, `issues`, `infrastructure`, además de búsqueda, analytics, dashboard, knowledge y funciones de facturación.

## 11. Gap Analysis

| Área | Actual | Objetivo | Brecha |
|---|---|---|---|
| Tenant | Hardcoded por Worker/demo | `tenant_id` obligatorio | Alta |
| Workspace | Implícito | Recurso formal | Alta |
| Workflow | Constantes en código | Workflow versionado | Alta |
| State | Etiqueta visible | ID estable + label | Alta |
| Action type | `demo`, `intent`, `report_type` | `action_type` uniforme | Media |
| Campos | Payload libre | JSON Schema versionado | Alta |
| Identidad/RBAC | Distinto por vertical | Claims y permisos comunes | Alta |
| Idempotencia | D1 nuevo, irregular legacy | Header universal | Media |
| Concurrencia | D1 optimista nuevo | ETag/If-Match | Media |
| Paginación | Límites ad hoc | Cursor estable | Alta |
| Errores | Estructuras distintas | RFC 9457 | Media |
| Eventos | Vocabulario heterogéneo | Catálogo versionado | Alta |
| Adjuntos/comments | Diferentes contratos | Recursos universales | Media |
| Finanzas | Drivers backend; Coaches parcial | Backend autoritativo | Alta |
| Fechas | ISO, zona implícita | UTC + timezone | Media |
| Webhooks | No universal | Outbox firmado/idempotente | Alta |

## 12. Arquitectura objetivo

```text
                    api.fbos.org/v1
                          │
              Authentication / tenant context
                          │
           Authorization + schema validation
                          │
     ┌────────────────────┼────────────────────┐
 Action service     Workflow service     Event service
     │                    │                    │
 Attachments        Transitions          Webhooks/outbox
 Comments           Approvals            Integrations
     │
 Legacy adapter layer
     ├─ Agrolucha adapter → KV + D1 + R2
     ├─ Surf adapter      → KV + D1
     ├─ Ding adapter      → D1 + outbox
     └─ Landing adapter   → KV collections
```

Ruta recomendada:

```text
/v1/tenants/{tenant_id}/workspaces/{workspace_id}/actions
```

## 13. Borrador OpenAPI 3.1

```yaml
openapi: 3.1.0
info:
  title: FBOS Operational API
  version: 1.0.0-draft
  description: Borrador no desplegado.
servers:
  - url: https://api.fbos.org/v1
security:
  - bearerAuth: []
paths:
  /tenants/{tenant_id}/workspaces/{workspace_id}/actions:
    get:
      operationId: listActions
      parameters:
        - {name: tenant_id, in: path, required: true, schema: {type: string}}
        - {name: workspace_id, in: path, required: true, schema: {type: string}}
        - {name: state_id, in: query, schema: {type: string}}
        - {name: action_type, in: query, schema: {type: string}}
        - {name: cursor, in: query, schema: {type: string}}
        - {name: limit, in: query, schema: {type: integer, minimum: 1, maximum: 100, default: 50}}
      responses:
        '200': {description: Página de Actions autorizadas}
    post:
      operationId: createAction
      parameters:
        - {name: tenant_id, in: path, required: true, schema: {type: string}}
        - {name: workspace_id, in: path, required: true, schema: {type: string}}
        - {name: Idempotency-Key, in: header, required: true, schema: {type: string, minLength: 16, maxLength: 128}}
      responses:
        '201': {description: Action creada}
        '409': {description: Conflicto de idempotencia o versión}
        '422': {description: Validación de contrato}
  /tenants/{tenant_id}/workspaces/{workspace_id}/actions/{action_id}:
    get:
      operationId: getAction
      responses:
        '200': {description: Action}
        '404': {description: Recurso inexistente o no visible}
    patch:
      operationId: updateAction
      parameters:
        - {name: If-Match, in: header, required: true, schema: {type: string}}
      responses:
        '200': {description: Action actualizada}
        '409': {description: Conflicto de versión}
  /tenants/{tenant_id}/workspaces/{workspace_id}/actions/{action_id}/transitions:
    post:
      operationId: transitionAction
      responses:
        '200': {description: Transición aplicada}
        '409': {description: Transición o versión inválida}
        '422': {description: Precondiciones incompletas}
components:
  securitySchemes:
    bearerAuth:
      type: http
      scheme: bearer
      bearerFormat: JWT
```

## 14. JSON Schema universal propuesto

```json
{
  "$schema": "https://json-schema.org/draft/2020-12/schema",
  "$id": "https://schemas.fbos.org/v1/action.schema.json",
  "title": "FBOS Action",
  "type": "object",
  "required": [
    "id", "tenant_id", "workspace_id", "action_type", "workflow_id",
    "state_id", "schema_version", "data", "version", "created_at", "updated_at"
  ],
  "properties": {
    "id": {"type": "string", "minLength": 1},
    "reference": {"type": ["string", "null"]},
    "tenant_id": {"type": "string", "minLength": 1},
    "workspace_id": {"type": "string", "minLength": 1},
    "action_type": {"type": "string", "minLength": 1},
    "workflow_id": {"type": "string", "minLength": 1},
    "workflow_version": {"type": "integer", "minimum": 1},
    "state_id": {"type": "string", "minLength": 1},
    "schema_version": {"type": "integer", "minimum": 1},
    "source": {"type": ["string", "null"]},
    "data": {"type": "object"},
    "version": {"type": "integer", "minimum": 1},
    "created_at": {"type": "string", "format": "date-time"},
    "updated_at": {"type": "string", "format": "date-time"},
    "closed_at": {"type": ["string", "null"], "format": "date-time"}
  },
  "additionalProperties": false
}
```

## 15. Adaptadores legacy

| Legacy | Normalización propuesta |
|---|---|
| `demo=flota` | tenant Agrolucha + `action_type=FLEET_INCIDENT` |
| Surf sin `report_type` | `action_type=COACH_REPORT` |
| `report_type=DRIVER_REPORT` | Mantener como Driver |
| Ding `intent=landing_enquiry` | `action_type=LANDING_ENQUIRY` |
| Ding `intent=repair_job` | `action_type=REPAIR_JOB` |
| `state=Nuevas` | Resolver `state_id=new` conservando label legacy |
| `history[]` incrustado | Proyectar como Event sin reescribir histórico |

No se recomienda una migración masiva inicial. La normalización puede ejecutarse al leer y al crear registros nuevos.

## 16. Backlog priorizado

### P0 — Fundamentos

1. Definir IDs canónicos de tenants, workspaces, workflows y states.
2. Aprobar Universal Action Schema.
3. Aprobar errores RFC 9457.
4. Estandarizar `Idempotency-Key`.
5. Estandarizar `version`, `ETag` e `If-Match`.
6. Implementar aislamiento tenant/workspace.
7. Recalcular finanzas de Coaches en backend.
8. Definir catálogo común de eventos.
9. Formalizar identidad servicio-a-servicio.
10. Obtener y auditar `fbos-core-api` y `fbos-core-engine`.

### P1 — Fachada y adaptadores

1. Crear fachada `api.fbos.org/v1`.
2. Implementar adaptadores Agrolucha, Surf, Ding y Landing.
3. Añadir cursor pagination.
4. Normalizar comments y attachments.
5. Crear registry de JSON Schemas por tipo y versión.
6. Versionar workflows y transition guards.
7. Añadir outbox/webhooks idempotentes.

### P2 — Consolidación

1. Separar módulos del Landing Internal Worker.
2. Normalizar approvals y assignments.
3. Introducir reporting común.
4. Definir notificaciones estándar.
5. Añadir formularios declarativos.
6. Retirar aliases legacy cuando no tengan consumidores.
7. Estandarizar retención de adjuntos.
8. Añadir `correlation_id` y trazas distribuidas.

## 17. Decisiones pendientes

1. Formato canónico de IDs.
2. Obligatoriedad de `workspace_id`.
3. Estados canónicos versus workflows completamente configurables.
4. Autoridad central de identidad.
5. D1 como índice estándar y KV como documento completo.
6. Política de monedas y finanzas.
7. Retención y acceso a adjuntos.
8. Tratamiento de PII y datos bancarios.
9. Garantías de webhooks.
10. Timezone por tenant/workspace.
11. Política de deprecación legacy.
12. Propiedad y alcance de Core API/Core Engine.

## Conclusión

Es viable construir FBOS Operational API v1.0 sin reemplazar inmediatamente las implementaciones actuales. El enfoque seguro es formalizar los contratos universales, mantener payloads específicos mediante JSON Schemas versionados, introducir una fachada multi-tenant, implementar adaptadores y normalizar primero identidad, estados, eventos, idempotencia y concurrencia.

Esta auditoría no modificó código, configuración, infraestructura ni información operativa.
