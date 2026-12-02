# Developer Integration Kit — Agrolucha Profit Plus API v1.0

## Ambiente

- URL staging: `https://fbos-integration-api-staging.colinisaunders.workers.dev`
- Contrato: `1.0.1-draft`
- Fuente: proyección de solo lectura de Agrolucha staging
- Perfil habilitado: `review-v1`
- `profit-import-v1`: deshabilitado

## Autenticación

El ambiente utiliza Cloudflare Access Service Tokens:

```text
CF-Access-Client-Id: <entregado por canal seguro>
CF-Access-Client-Secret: <entregado por canal seguro>
```

Las credenciales se entregan mediante un canal seguro y nunca se distribuyen en GitHub ni se guardan en la colección Postman compartida. El token externo tiene alcance exclusivo de lectura para `agrolucha/flota`.

## Endpoints P0

| Método | Ruta | Uso |
|---|---|---|
| GET | `/v1/tenants/agrolucha/workspaces/flota/integrations/profit/records` | Listado incremental |
| GET | `/v1/tenants/agrolucha/workspaces/flota/integrations/profit/records/{id}` | Detalle estable de un renglón |
| POST | `/v1/tenants/agrolucha/workspaces/flota/integrations/profit/records/{id}/acknowledgements` | Disponible en el API, pero denegado al consumidor externo de solo lectura |

El consumo de registros no requiere enviar acknowledgements.

## Listado y paginación

```http
GET /v1/tenants/agrolucha/workspaces/flota/integrations/profit/records?limit=100&validation_profile=review-v1
Accept: application/json
```

Procesar `items`, continuar con `next_cursor` y conservar `watermark`. En CSV/XML los valores equivalentes llegan mediante `X-FBOS-Next-Cursor`, `X-FBOS-Watermark` y `Link`.

La deduplicación se realiza por `(record_id, content_version)`. Un mismo `record_id` con versión superior representa una actualización que debe aplicarse o enviarse a revisión manual.

## Siete campos Profit

| Campo | Descripción |
|---|---|
| `descrip` | Descripción validada de cabecera |
| `rif` | RIF homologado del proveedor |
| `co_art` | `SERVICIOS` o `SUMINISTROS` |
| `art_des` | Descripción del renglón |
| `co_alma` | Código alfanumérico registrado en Canvas; conserva ceros iniciales |
| `total_art` | Servicios=`1`; suministros=cantidad real positiva |
| `coment_reng` | Referencia trazable a FBOS |

## Acknowledgement opcional y restringido

```http
POST /v1/tenants/agrolucha/workspaces/flota/integrations/profit/records/{id}/acknowledgements
Idempotency-Key: <valor único de 16 a 128 caracteres>
If-Match: "<record_id>:<content_version>"
Content-Type: application/json
```

Un reintento idéntico devuelve el mismo resultado. HTTP 412 indica que `If-Match` está obsoleto; se debe releer el registro. Esta operación requiere una credencial separada con `profit.ack.write`; el Service Token externo de Agrolucha recibe HTTP 403.

## Errores principales

| HTTP | Significado |
|---:|---|
| 400 | Filtro, cursor o clave inválida |
| 401 | Credencial ausente o inválida |
| 403 | Scope/tenant/workspace no permitido |
| 404 | Registro no visible o inexistente |
| 409 | Conflicto de idempotencia/versión ya procesada |
| 412 | Precondición `If-Match` incumplida |
| 422 | Acknowledgement semánticamente inválido |
| 429 | Rate limit; respetar `Retry-After` |

## Limitaciones de staging

- la fuente operacional está conectada, pero solo se publican renglones que superan toda la política de elegibilidad;
- las órdenes sin conceptos estructurados, código de almacén o autorización vigente quedan excluidas;
- los fixtures sintéticos permanecen aislados y no son visibles en este deployment;
- la homologación definitiva de los valores de `co_alma` con Profit permanece pendiente;
- no homologado para importación definitiva;
- endpoints P1 `/schema`, `/validation` y `/sync-status` no están habilitados;
- Access y la lectura M2M están activos y verificados;
- acknowledgements no están autorizados para la credencial externa de solo lectura.

Artefactos: [OpenAPI](../../openapi/agrolucha-profit-plus-v1.yaml) y [Postman](../../postman/FBOS_Agrolucha_Profit_Plus_v1.postman_collection.json).
