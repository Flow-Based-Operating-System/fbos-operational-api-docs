# Plan de despliegue controlado en staging

Estado: ejecutado parcialmente. Worker y D1 están creados; Cloudflare Access y las pruebas autenticadas permanecen bloqueados por permisos administrativos.

1. Confirmar cuenta, zone y hostname exclusivos de staging.
2. Crear D1 `fbos-integration-api-staging-db` y registrar su ID en configuración de staging.
3. Crear la aplicación Cloudflare Access y una política que acepte únicamente service tokens autorizados.
4. Configurar secretos `CURSOR_SIGNING_KEY` y `ACCESS_CLIENT_SCOPES_JSON`; nunca imprimir sus valores.
5. Configurar `ACCESS_TEAM_DOMAIN` y `ACCESS_AUD` no secretos.
6. Aplicar únicamente `0001_integration_records.sql` a la D1 nueva.
7. Desplegar el Worker sin bindings a KV/D1/R2 de Agrolucha.
8. Ejecutar `/health`, autenticación negativa, aislamiento y rate limit.
9. Cargar fixtures sintéticos únicamente si staging está formalmente autorizado para ello.
10. Ejecutar contrato P0, paginación, 412 e idempotencia concurrente.
11. Verificar auditoría sin payloads o secretos.
12. Mantener `ENABLE_PRODUCTION_IMPORT_PROFILE` ausente o distinto de `true`.

## Condiciones de parada

- binding apunta a una base existente/operativa;
- Access permite identidades fuera del listado aprobado;
- el Worker recibe un binding a datos productivos;
- falla la migración o la integridad D1;
- OpenAPI, Schema, Postman y comportamiento divergen;
- aparece información real en fixtures o logs.
