# Quick Start — Agrolucha Profit Plus API (staging)

## 1. Ambiente

Base URL:

```text
https://fbos-integration-api-staging.colinisaunders.workers.dev/v1/tenants/agrolucha/workspaces/flota
```

Este ambiente utiliza el perfil técnico `review-v1` y una proyección de solo lectura de Agrolucha staging. No está habilitado para importación definitiva en Profit.

## 2. Credenciales

Recibirá por un canal seguro un `Client ID` y un `Client Secret` de Cloudflare Access. No los envíe por correo, no los incluya en Git y no los guarde dentro de la colección Postman compartida.

En Postman, cree un environment local y defina:

- `cfAccessClientId`
- `cfAccessClientSecret`

El token tiene permiso exclusivo de lectura para el tenant `agrolucha` y workspace `flota`.

## 3. Primera consulta

```http
GET /integrations/profit/records?limit=100&validation_profile=review-v1
Accept: application/json
CF-Access-Client-Id: <entregado por canal seguro>
CF-Access-Client-Secret: <entregado por canal seguro>
```

Respuesta esperada: HTTP 200 con `items`, `next_cursor` y `watermark`.

## 4. Paginación

1. Procese todos los elementos de `items`.
2. Si `next_cursor` tiene valor, repita la consulta enviándolo como `cursor`.
3. Mantenga iguales los demás filtros durante toda la paginación.
4. Conserve el `watermark` como referencia del corte consistente.
5. Deduplicar por `(record_id, content_version)`.

## 5. Formatos

- JSON: `Accept: application/json`
- CSV: `Accept: text/csv`
- XML: `Accept: application/xml`

Los tres formatos representan los mismos siete campos Profit. En CSV y XML, el cursor y watermark se entregan en `X-FBOS-Next-Cursor`, `X-FBOS-Watermark` y `Link`.

## 6. Restricciones del sandbox

- solo se exponen órdenes de staging que superan la política completa de elegibilidad;
- `co_alma` procede del campo Código de almacén de Canvas, se conserva como string y mantiene ceros iniciales;
- `profit-import-v1` está deshabilitado;
- la homologación del valor de almacén con Profit continúa pendiente;
- la credencial externa no permite acknowledgements ni modificaciones.

Consulte también la [colección Postman](../../postman/FBOS_Agrolucha_Profit_Plus_v1.postman_collection.json) y el [OpenAPI](../../openapi/agrolucha-profit-plus-v1.yaml).
