# Reporte de deployment staging — 2026-12-01

## Recursos creados

| Recurso | Identificador |
|---|---|
| Worker | `fbos-integration-api-staging` |
| URL | `https://fbos-integration-api-staging.colinisaunders.workers.dev` |
| Versión inicial | `dea6bb5b-4ddf-4175-a0de-047f2715af98` |
| Versión efectiva tras secret | `079efbe6-8800-4efa-b22d-2af39e7904a8` |
| Versión Phase 3 final | `1334fe38-cda8-4907-bd56-54392d0a980b` |
| D1 | `fbos-integration-api-staging-db` |
| D1 ID | `eab762e3-c813-4f66-9857-e9382a6a43e2` |

No se crearon rutas compartidas, DNS, bindings operativos ni conexiones con Agrolucha real.

## Datos

La nueva D1 contiene exclusivamente fixtures sintéticos:

- 4 registros `active`;
- 1 registro `withdrawn`;
- 1 registro `invalidated`.

## Pruebas remotas ejecutadas

| Prueba | Resultado |
|---|---|
| `GET /health` | 200, servicio y ambiente correctos |
| Endpoint P0 sin credenciales | Denegado por Access, HTTP 403 |
| Credenciales incorrectas | Denegado por Access, HTTP 401 |
| Listado autenticado | HTTP 200 |
| Detalle autenticado | HTTP 200 |
| Paginación, fechas y siete campos | Correctos |
| JSON, CSV y XML | HTTP 200; contrato consistente |
| Otro tenant/workspace | HTTP 404 |
| Acknowledgement con token externo | HTTP 403 |
| `profit-import-v1` | HTTP 403, deshabilitado |
| Migración D1 | Exitosa; 4 tablas de integración |
| Conteo sintético | 6 registros, estados esperados |

La matriz autenticada se ejecutó con el Service Token creado manualmente por el administrador. Las credenciales se conservaron en macOS Keychain y no se imprimieron ni almacenaron en Git.

## Estado de seguridad

- `CURSOR_SIGNING_KEY` existe como Worker secret; su valor no fue mostrado ni persistido en Git.
- `profit-import-v1` permanece deshabilitado.
- `ACCESS_TEAM_DOMAIN` y `ACCESS_AUD` están configurados como variables no secretas.
- `ACCESS_CLIENT_SCOPES_JSON` está configurado como Worker secret.
- El claim estable verificado es `common_name`.
- El consumidor externo tiene exclusivamente `profit.records.read` sobre `agrolucha/flota`.
- El diagnóstico temporal de claims está deshabilitado.

## Costo

No se agregó dominio ni producto de tarifa fija. Worker y D1 consumen las cuotas del plan Cloudflare existente; podrían generar consumo facturable si superan los límites incluidos. Referencias oficiales: [Workers pricing](https://developers.cloudflare.com/workers/platform/pricing/) y [D1 pricing](https://developers.cloudflare.com/d1/platform/pricing/). El nivel de facturación de la cuenta no se inspeccionó.

## Pendientes

1. Entregar el Client ID y Client Secret a Sistemas de Agrolucha mediante un canal seguro.
2. Crear únicamente si se necesita una credencial interna separada con `profit.ack.write` para probar acknowledgements exitosos en remoto.
3. Mantener desconectada la fuente operacional hasta aprobar el diseño de proyección de solo lectura.
4. Mantener `profit-import-v1` deshabilitado hasta homologar almacenes y completar validación Profit.

## Rollback

El destino de rollback funcional es la versión `079efbe6-8800-4efa-b22d-2af39e7904a8`; después del rollback debe conservarse Cloudflare Access para evitar exposición. La D1 independiente se conserva para auditoría. El rollback no toca Agrolucha.
