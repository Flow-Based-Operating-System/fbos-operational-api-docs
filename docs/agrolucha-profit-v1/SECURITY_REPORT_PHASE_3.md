# Informe de seguridad — Phase 3 Cloudflare Access

Fecha de validación: 2026-12-01.

## Configuración efectiva

- Worker exclusivo: `fbos-integration-api-staging`.
- Cloudflare Access aplicado a todo el tráfico.
- Política `Service Auth` y Service Token dedicado al consumidor de staging.
- JWT Access validado en el Worker mediante RS256, JWKS del team, issuer, audience, expiración y `nbf`.
- Claim estable verificado: `common_name`.
- Grant explícito, sin fallback entre claims.
- Principal lógico: `agrolucha-profit-readonly`.
- Scope: únicamente `profit.records.read`.
- Tenant: únicamente `agrolucha`.
- Workspace: únicamente `flota`.
- `ACCESS_CLIENT_SCOPES_JSON` almacenado como Worker secret.
- Endpoint diagnóstico temporal deshabilitado en la versión final.

No se publicaron JWT, Client ID, Client Secret, valores de secrets ni datos operativos.

## Resultados

| Control | Resultado |
|---|---|
| Sin credenciales | Denegado por Access, HTTP 403 |
| Credenciales incorrectas | Denegado por Access, HTTP 401 |
| Listado y detalle autenticados | HTTP 200 |
| Otro tenant/workspace | No descubrible, HTTP 404 |
| Acknowledgement con token externo | Denegado, HTTP 403 |
| `profit-import-v1` | Deshabilitado, HTTP 403 |
| Diagnóstico Access temporal | Deshabilitado, HTTP 404 |

## Riesgos pendientes

- La credencial dura un año; debe existir recordatorio de rotación y revocación.
- No se ejecutó un acknowledgement remoto exitoso porque no existe una credencial interna independiente con `profit.ack.write`. La denegación del consumidor externo sí fue verificada.
- La fuente operacional real permanece desconectada; cualquier conexión futura requiere revisión separada.
- `co_alma` continúa sin homologación, por lo que `profit-import-v1` debe permanecer deshabilitado.
