# ADR-001 — Worker dedicado para la integración Profit Plus

- **Estado:** aceptado para implementación local; despliegue pendiente de autorización
- **Fecha:** 2026-12-01

## Contexto

Agrolucha necesita exponer renglones normalizados sin modificar los Workers históricos ni dar al consumidor acceso administrativo u operacional. El perfil `review-v1` todavía no constituye homologación para una importación definitiva.

## Decisión

Crear `fbos-integration-api-staging`, un Worker dedicado con:

- Cloudflare Access Service Tokens como autenticación M2M inicial;
- grants de scope, tenant y workspace aplicados dentro del servicio;
- D1 independiente para snapshots, versiones, acknowledgements, rate limits y auditoría;
- adaptador Profit Plus separado de los controles reutilizables de autenticación, cursor y persistencia;
- JSON como representación principal;
- CSV/XML únicamente para registros activos, con cursor y watermark en headers;
- ningún binding a KV/D1/R2 operativos durante la fase local ni hasta aprobar una conexión de solo lectura.

## Corte consistente

Cada primera página fija un `watermark`. Las páginas posteriores reutilizan ese valor dentro de un cursor firmado y ordenan por `(updated_at, record_id)`. Así, los registros modificados después del corte quedan para la siguiente sincronización y no desplazan páginas ya iniciadas.

## Fallos parciales

No existe transacción distribuida con la operación de Agrolucha. La futura proyección hacia `integration_records` debe ser idempotente por `(tenant_id, workspace_id, action_id, line_id)` y aumentar `content_version` solo cuando cambia contenido o elegibilidad. Un registro retirado/inválido se conserva como tombstone.

## Consecuencias

Ventajas:

- aislamiento de blast radius;
- rollback del Worker sin tocar Agrolucha;
- acknowledgements concurrentes protegidos por constraints D1;
- posibilidad de reemplazar Access por OAuth sin cambiar recursos.

Costos:

- un Worker y una base D1 adicionales;
- necesidad de un proceso explícito y auditable de proyección;
- Access Service Tokens no reemplaza una plataforma OAuth general.

## Alternativas descartadas

- Extender Workers legacy: acopla la integración a rutas y secretos operativos.
- Leer KV operativo directamente en cada request: impide un corte consistente y aumenta exposición.
- API key estática sin Access: carece de verificación perimetral y gestión granular adecuada.
