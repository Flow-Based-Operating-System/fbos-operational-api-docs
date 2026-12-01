# Reporte de deployment staging — 2026-12-01

## Recursos creados

| Recurso | Identificador |
|---|---|
| Worker | `fbos-integration-api-staging` |
| URL | `https://fbos-integration-api-staging.colinisaunders.workers.dev` |
| Versión inicial | `dea6bb5b-4ddf-4175-a0de-047f2715af98` |
| Versión efectiva tras secret | `079efbe6-8800-4efa-b22d-2af39e7904a8` |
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
| Endpoint P0 sin credenciales | 401 `invalid_access_assertion` |
| Migración D1 | Exitosa; 4 tablas de integración |
| Conteo sintético | 6 registros, estados esperados |

Las pruebas remotas autenticadas no pudieron ejecutarse porque la sesión OAuth de Wrangler carece de permiso para crear Access Service Tokens (`auth.forbidden`). No se debilitó la autenticación como alternativa.

## Estado de seguridad

- `CURSOR_SIGNING_KEY` existe como Worker secret; su valor no fue mostrado ni persistido en Git.
- `profit-import-v1` permanece deshabilitado.
- `ACCESS_TEAM_DOMAIN` y `ACCESS_AUD` siguen sin configurar.
- No existe service token ni grant de consumidor.
- Por diseño, todos los endpoints de datos permanecen cerrados hasta completar Access.

## Costo

No se agregó dominio ni producto de tarifa fija. Worker y D1 consumen las cuotas del plan Cloudflare existente; podrían generar consumo facturable si superan los límites incluidos. Referencias oficiales: [Workers pricing](https://developers.cloudflare.com/workers/platform/pricing/) y [D1 pricing](https://developers.cloudflare.com/d1/platform/pricing/). El nivel de facturación de la cuenta no se inspeccionó.

## Bloqueo para completar staging

Un administrador Zero Trust debe:

1. crear una aplicación Access para el hostname del Worker;
2. crear un Service Token exclusivo y con expiración limitada;
3. crear una policy `Service Auth` que permita solo ese token;
4. proporcionar `ACCESS_TEAM_DOMAIN`, `ACCESS_AUD` y el identificador no secreto del cliente;
5. configurar `ACCESS_CLIENT_SCOPES_JSON` como Worker secret;
6. entregar client ID/secret al consumidor mediante un canal seguro.

Después se ejecutará la matriz remota P0 completa.

## Rollback

El destino de rollback es la versión `dea6bb5b-4ddf-4175-a0de-047f2715af98` o, si se desea retirar totalmente el servicio, eliminar su trigger `workers.dev`. La D1 independiente se conserva para auditoría. El rollback no toca Agrolucha.
