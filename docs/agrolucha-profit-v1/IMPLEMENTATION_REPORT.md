# Informe de implementación local P0

## Resultado

Se implementó localmente el Worker candidato `fbos-integration-api-staging` sin crear recursos remotos ni conectarlo a datos operativos.

P0 implementado:

- `GET /integrations/profit/records`;
- `GET /integrations/profit/records/{id}`;
- `POST /integrations/profit/records/{id}/acknowledgements`.

P1 permanece documentado, marcado como `P1-not-implemented` en OpenAPI:

- `/schema`;
- `/records/{id}/validation`;
- `/sync-status`.

## Decisiones aplicadas

- `SERVICIOS` exige `total_art=1` en dominio, OpenAPI, JSON Schema y D1.
- Estados de ciclo: `active`, `withdrawn`, `invalidated`.
- Tombstones solo en JSON; CSV/XML exponen registros activos.
- `review-v1` no habilita importación productiva.
- `profit-import-v1` requiere activación explícita del servidor.
- Acknowledgements usan `If-Match`, `Idempotency-Key` y uniqueness por cliente/registro/versión.
- `If-Match` obsoleto devuelve HTTP 412.
- Cursor firmado y watermark estable para evitar omisiones entre páginas.
- Fixtures únicamente sintéticos.

## Seguridad

- Access JWT validado por firma, issuer, audience y expiración.
- Grants deny-by-default por cliente, scope, tenant y workspace.
- Sin tokens administrativos ni bindings operativos.
- Logs/auditoría no incluyen payloads, secretos ni datos de negocio.

## Validación documental registrada

La comprobación independiente reportada confirmó 5 incidencias, 8 renglones y coincidencia exacta Excel/CSV/XML. Todos los renglones son servicios, tienen RIF y cantidad 1; `co_alma` permanece vacío. Los documentos reales no se copiaron al repositorio.

## Pendientes reales

- aprobación de la política de elegibilidad;
- catálogo oficial de `co_alma`;
- homologación del importador Profit;
- definición de cantidades decimales para suministros;
- autorización para crear Access, D1 y Worker de staging;
- diseño del proyector de solo lectura desde la operación.

## Pruebas locales

`npm run verify` ejecuta:

- verificación sintáctica de fuentes;
- aplicación de migración + fixtures en SQLite efímero e `integrity_check`;
- 21 pruebas semánticas y de API;
- comprobación cruzada OpenAPI, JSON Schema y Postman.

Resultado al cierre: **21/21 PASS** y contratos consistentes. No se ejecutaron pruebas remotas ni se creó infraestructura Cloudflare.
