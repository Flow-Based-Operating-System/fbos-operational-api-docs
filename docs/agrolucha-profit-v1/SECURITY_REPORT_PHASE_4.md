# Informe de seguridad — Phase 4

## Controles verificados

- El frontend Agrolucha staging consume un Worker, KV, D1 y R2 distintos de producción.
- El Worker de integración accede a la fuente mediante Service Binding y RPC; no dispone de bindings de escritura sobre KV, D1 o R2 operacionales.
- El RPC devuelve un contrato mínimo y no expone comentarios, URLs de evidencias, adjuntos, sesiones ni datos de autenticación.
- La D1 de integración es independiente y la migración aplicada es aditiva.
- Los registros operacionales y fixtures se separan mediante `source_environment`.
- Cloudflare Access continúa bloqueando solicitudes sin credenciales.
- El consumidor externo conserva exclusivamente `profit.records.read`; el POST de acknowledgements devuelve HTTP 403.
- `profit-import-v1` permanece deshabilitado.
- No se incluyeron secretos ni datos operativos en Git.

## Pruebas remotas

| Caso | Resultado |
|---|---|
| Sin credenciales | HTTP 403 |
| Listado JSON autenticado | HTTP 200, cero renglones elegibles |
| CSV autenticado | HTTP 200 |
| XML autenticado | HTTP 200 |
| Tenant no autorizado | denegado/no enrutable |
| Escritura con credencial de lectura | HTTP 403 |
| Perfil de importación | HTTP 403 |

## Riesgos pendientes

1. No hay renglones operacionales estructurados; el sandbox conectado devuelve una lista vacía por diseño.
2. El Developer Portal preview es público hasta configurar una aplicación Cloudflare Access humana separada.
3. El dominio `developers.fbos.org` no se ha conectado y requiere aprobación posterior.
4. La validación visual física del portal en Safari/Chrome sigue pendiente.

## Separación de responsabilidades

El portal no recopila credenciales M2M. La documentación humana y el Service Token del API usan políticas diferentes. Las credenciales se introducen únicamente en Postman o clientes locales mediante un canal seguro.
