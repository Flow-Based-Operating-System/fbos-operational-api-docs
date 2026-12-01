# FBOS Agrolucha — Profit Plus REST API v1.0

**Estado:** contrato corregido e implementación P0 local; no desplegado

**Base URL objetivo:** `https://api.fbos.org/v1/tenants/agrolucha/workspaces/flota`

**Fecha:** 1 de diciembre de 2026

## 1. Alcance definitivo

La API expone renglones de integración generados desde incidencias de FBOS Flota para que un sistema externo pueda transferirlos a Profit Plus.

El contrato de negocio conserva exactamente estos siete campos, en este orden:

1. `descrip`
2. `rif`
3. `co_art`
4. `art_des`
5. `co_alma`
6. `total_art`
7. `coment_reng`

La API soporta:

- cero, uno o varios renglones por incidencia;
- IDs estables para incidencia y renglón;
- formatos JSON, CSV y XML;
- paginación por cursor;
- extracción incremental por fecha de actualización;
- validación previa;
- acuses idempotentes de aceptación o rechazo;
- auditoría de consumo sin exponer datos sensibles;
- autenticación machine-to-machine y scopes específicos.

Fuera de alcance v1:

- escritura o modificación de incidencias desde Profit;
- inferencia automática de conceptos desde texto libre;
- invención de códigos de almacén;
- modificación de los siete campos;
- uso de montos presupuestarios como cantidades;
- despliegue o migración de datos en esta etapa;
- publicación de documentos de conciliación con datos reales.

## 2. Autoridad documental

Los documentos oficiales indicados por Agrolucha son:

- `01_FBOS_Profit_5_Incidencias_Con_RIF_Conciliacion.xlsx`
- `02_FBOS_Profit_5_Incidencias_Con_RIF_Revision.csv`
- `03_FBOS_Profit_5_Incidencias_Con_RIF_Revision.xml`
- `04_FBOS_Profit_5_Incidencias_Con_RIF_Nota_Validacion.txt`

La validación documental independiente informada el 1 de diciembre de 2026 confirmó, sin publicar contenido operativo:

- 5 incidencias y 8 renglones;
- coincidencia exacta CSV ↔ XML y Excel (hoja `Renglones Profit`) ↔ CSV;
- exactamente 7 campos, con nombres y orden confirmados;
- RIF presente en los 8 renglones;
- los 8 renglones son `SERVICIOS` y tienen `total_art=1`;
- `co_alma` está vacío deliberadamente en los 8 renglones;
- la muestra no contiene suministros con cantidades verificables.

Los archivos originales no se incorporan al repositorio público. La homologación definitiva de valores y la aceptación de importación por Profit continúan pendientes.

El diseño toma como autoridad las reglas confirmadas en la solicitud y conserva las convenciones técnicas verificables del generador existente:

- CSV UTF-8 con BOM, delimitador coma y filas compatibles con RFC 4180;
- XML con raíz `requisiciones`, elementos `requisicion` y siete nodos en el orden aprobado;
- `co_alma` vacío hasta recibir la homologación oficial;
- `total_art=1` para cada servicio individual;
- cantidades reales para suministros;
- ningún monto de presupuesto se convierte en cantidad.

## 3. Data Contract Profit

| Posición | Campo | Tipo API | Requerido para registro elegible | Regla v1 |
|---:|---|---|---:|---|
| 1 | `descrip` | string | Sí | Descripción de cabecera validada para la incidencia |
| 2 | `rif` | string | Sí | RIF del proveedor homologado asociado al registro |
| 3 | `co_art` | enum string | Sí | Solo `SERVICIOS` o `SUMINISTROS` |
| 4 | `art_des` | string | Sí | Descripción individual validada del servicio o suministro |
| 5 | `co_alma` | string | No temporalmente | Vacío hasta homologación; placa y centro de costo están prohibidos como sustituto |
| 6 | `total_art` | number | Sí | Servicio: exactamente `1`; suministro: cantidad real positiva |
| 7 | `coment_reng` | string | Sí | Trazabilidad del renglón hacia FBOS, sin datos inventados |

### Reglas de serialización

- JSON: los siete campos viven dentro de `profit`; el sobre contiene metadatos técnicos.
- CSV: exactamente siete columnas, sin IDs técnicos adicionales.
- XML: exactamente siete nodos por `requisicion`, en el orden aprobado.
- Los strings vacíos se representan como `""` en JSON/CSV y como elemento vacío en XML.
- `total_art` se serializa como número JSON y texto decimal canónico en CSV/XML.
- No se exponen presupuestos, datos personales ni payloads completos de incidencias.

## 4. Mapeo desde FBOS

| Profit | Fuente FBOS / transformación | Autoridad | Condición de exclusión |
|---|---|---|---|
| `descrip` | Campo de descripción de cabecera aprobado en el snapshot de exportación; la lógica histórica utilizó `payload.asunto` | Adaptador Profit | Vacío o no validado |
| `rif` | `payload.taller_proveedor_rif` o catálogo homologado resuelto por ID de proveedor | Catálogo/proveedor persistido | Proveedor ambiguo o RIF vacío |
| `co_art` | Tipo normalizado del renglón | Adaptador + regla aprobada | Valor distinto de `SERVICIOS`/`SUMINISTROS` |
| `art_des` | Descripción estructurada y validada del renglón | Snapshot de exportación | Texto genérico, ambiguo o vacío |
| `co_alma` | Catálogo oficial vehículo→almacén, pendiente | Adaptador futuro | No bloquea perfil de revisión; sí podrá bloquear perfil definitivo cuando Agrolucha lo autorice |
| `total_art` | Servicio=`1`; suministro=cantidad estructurada real | Backend | Cero, negativo, ausente; servicio distinto de 1 |
| `coment_reng` | Plantilla trazable con Action ID y contexto aprobado | Adaptador | Vacío |

### Regla de seguridad de transformación

La API no debe clasificar dinámicamente texto libre en cada lectura. El adaptador debe leer un renglón normalizado y validado o producir una validación fallida. Esto evita que un mismo registro cambie silenciosamente por cambios en heurísticas.

### Snapshot recomendado

La futura implementación debe persistir un snapshot mínimo por renglón:

```json
{
  "record_id": "prf_demo_record_001",
  "action_id": "FBOS-DEMO-001",
  "line_id": "line-001",
  "content_version": 1,
  "validation_profile": "review-v1",
  "profit": {
    "descrip": "Mantenimiento preventivo",
    "rif": "J000000000",
    "co_art": "SERVICIOS",
    "art_des": "Servicio ficticio de mantenimiento",
    "co_alma": "",
    "total_art": 1,
    "coment_reng": "FBOS-DEMO-001 | renglón ficticio"
  }
}
```

`record_id` permanece estable. Una corrección incrementa `content_version`; no crea un ID nuevo para ocultar una modificación.

## 5. Elegibilidad y validación

Un renglón aparece en `/records` únicamente cuando:

1. existe una incidencia recuperable e indexada;
2. el estado de negocio cumple la política de exportación aprobada;
3. existe un snapshot de renglón validado;
4. los seis campos actualmente exigibles son válidos;
5. el proveedor y RIF están homologados;
6. `co_art` y `total_art` son coherentes;
7. no está retirado ni invalidado;
8. el consumidor tiene permiso `profit.records.read`.

La selección exacta del estado operativo que habilita exportación sigue siendo una decisión de producto/Agrolucha. La API no debe asumirlo a partir del nombre de un estado.

### Perfiles de validación

- `review-v1`: permite `co_alma=""`, exclusivamente para revisión técnica. No autoriza importación productiva.
- `profit-import-v1`: reservado para cuando Contabilidad confirme el catálogo; su activación requiere aprobación explícita.

## 6. Arquitectura Core y adaptador

```text
External Profit connector
        │ Cloudflare Access Service Token (staging inicial)
        ▼
FBOS Operational API Core
  - tenant/workspace isolation
  - autenticación M2M y grants de scopes
  - cursor pagination
  - audit log
  - idempotency/acknowledgements
        │
        ▼
Agrolucha Profit Adapter
  - eligibility policy
  - provider/RIF resolution
  - service/supply row projection
  - seven-field validation
  - CSV/XML serialization
        │
        ├─ D1 authoritative action index / future integration rows
        └─ KV action documents (read only for source enrichment)
```

Core reutilizable:

- autenticación M2M;
- autorización por scope;
- aislamiento tenant/workspace;
- paginación, watermark y filtros;
- auditoría de llamadas;
- acuses idempotentes;
- formato común de errores.

Adaptador Profit Plus:

- siete campos;
- reglas `SERVICIOS`/`SUMINISTROS`;
- reglas de cantidades;
- resolución de RIF;
- política temporal de `co_alma`;
- serializadores CSV/XML;
- validación específica.

## 7. Catálogo de endpoints

| Método | Ruta | Scope | Valor | Prioridad |
|---|---|---|---|---|
| GET | `/integrations/profit/records` | `profit.records.read` | Listado incremental y exportación JSON/CSV/XML | P0 |
| GET | `/integrations/profit/records/{id}` | `profit.records.read` | Recuperación estable de un renglón | P0 |
| GET | `/integrations/profit/schema` | `profit.schema.read` | Contrato, orden y reglas vigentes | P1, bajo costo/alto valor |
| GET | `/integrations/profit/records/{id}/validation` | `profit.validation.read` | Motivos de exclusión o advertencias | P1, alto valor operativo |
| POST | `/integrations/profit/records/{id}/acknowledgements` | `profit.ack.write` | Aceptación/rechazo idempotente | P0 para operación confiable |
| GET | `/integrations/profit/sync-status` | `profit.status.read` | Watermark, salud y último acuse del consumidor | P1 |

### Filtros de listado

- `updated_since`: fecha/hora ISO 8601 inclusiva.
- `updated_before`: límite superior exclusivo para un corte estable.
- `lifecycle_status`: `active`, `withdrawn`, `invalidated` o `all`.
- `action_id`: filtro exacto para soporte.
- `cursor`: cursor opaco emitido por el servidor.
- `limit`: 1–200; default 100.
- `validation_profile`: default `review-v1`.

La negociación de formato usa `Accept`:

- `application/json`
- `text/csv`
- `application/xml`

## 8. Documentación relacionada

- [Autenticación](AUTHENTICATION.md)
- [Protocolo de sincronización](SYNC_PROTOCOL.md)
- [Ejemplos ficticios](EXAMPLES.md)
- [Plan de pruebas](TEST_PLAN.md)
- [Backlog](BACKLOG.md)
- [ADR del Worker dedicado](ADR-001-dedicated-integration-worker.md)
- [Informe de implementación local](IMPLEMENTATION_REPORT.md)
- [Plan de staging](STAGING_DEPLOYMENT_PLAN.md)
- [Plan de rollback](ROLLBACK_PLAN.md)
- [Política de elegibilidad propuesta](ELIGIBILITY_POLICY.md)
- [Diseño de proyección operacional](SOURCE_PROJECTION_DESIGN.md)
- [Developer Integration Kit](DEVELOPER_INTEGRATION_KIT.md)
- [Quick Start para Jonathan](QUICK_START_JONATHAN.md)
- [Informe de seguridad Phase 3](SECURITY_REPORT_PHASE_3.md)
- [Reporte de deployment staging](STAGING_DEPLOYMENT_REPORT.md)
- [OpenAPI 3.1](../../openapi/agrolucha-profit-plus-v1.yaml)
- [JSON Schema](../../schemas/agrolucha-profit-record-v1.schema.json)
- [Postman Collection](../../postman/FBOS_Agrolucha_Profit_Plus_v1.postman_collection.json)

## 9. Bloqueos reales

1. Incorporar o verificar de forma segura los cuatro documentos oficiales de cinco incidencias sin publicar datos reales.
2. Confirmar el campo exacto aprobado para `descrip` si los documentos difieren de `payload.asunto`.
3. Confirmar el estado o condición operativa que habilita exportación.
4. Recibir el catálogo oficial vehículo→`co_alma` y decidir cuándo se vuelve obligatorio.
5. Confirmar convenciones finales de XML con el importador Profit, no solo well-formedness.
6. Confirmar si suministros aceptan cantidades decimales o solo enteras.
7. Definir responsable y calendario de rotación del Service Token de staging.

Los puntos 2–6 son pendientes de homologación de datos o negocio. No bloquean el diseño técnico de autenticación, paginación, auditoría, acuses o serialización.
