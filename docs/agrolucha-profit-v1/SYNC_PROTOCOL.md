# Protocolo de sincronización incremental

## Garantía

La API ofrece entrega **at-least-once**. El consumidor evita duplicados con:

```text
(record_id, content_version)
```

`record_id` es estable por renglón. `content_version` aumenta cuando cambia alguno de los siete campos o la elegibilidad.

## Primera sincronización

1. Obtener token M2M.
2. Consultar `/schema` y verificar `contract_version`.
3. Fijar `updated_before` con la hora del servidor o el watermark de `/sync-status`.
4. Solicitar `/records?updated_before=...&limit=100`.
5. Procesar todos los renglones de la página.
6. Guardar cada `(record_id, content_version)`.
7. Enviar acknowledgement por renglón.
8. Continuar con `next_cursor` hasta `null`.
9. Guardar el watermark completado.

## Sincronizaciones posteriores

Usar el último watermark confirmado como `updated_since`. El servidor ordena por:

```text
updated_at ASC, record_id ASC
```

El cursor es opaco e incluye el corte. El consumidor no debe construirlo ni modificarlo.

## Cambios después de un acuse

- El `record_id` permanece igual.
- `content_version` aumenta.
- El registro reaparece en la sincronización incremental.
- El acuse anterior permanece vinculado a la versión anterior.
- Profit decide si la nueva versión actualiza, reemplaza o requiere revisión manual.

## Registros activos, retirados e invalidados

- `active`: renglón vigente; `profit` contiene los siete campos si supera validación.
- `withdrawn`: perdió elegibilidad por una decisión operativa posterior.
- `invalidated`: el contenido previo no debe utilizarse por una corrección o inconsistencia.

Los tombstones `withdrawn` e `invalidated` se entregan únicamente en JSON con `profit=null`. CSV/XML contienen solo registros `active`; cursor y watermark viajan en `X-FBOS-Next-Cursor`, `X-FBOS-Watermark` y `Link`.

`review-v1` es un perfil preliminar y no se utiliza como autorización de importación productiva.

## Acknowledgements

```json
{
  "content_version": 2,
  "status": "accepted",
  "external_reference": "PROFIT-DEMO-001",
  "processed_at": "2026-12-01T18:30:00Z",
  "message": "Registro ficticio aceptado"
}
```

Headers:

```text
Idempotency-Key: ack-demo-unique-key-0001
If-Match: "record-version-2"
```

Repetir el mismo acknowledgement con el mismo payload devuelve el mismo resultado. Reutilizar la clave con otro payload devuelve `409 idempotency_conflict`.

## Fallos y reintentos

| Situación | Conducta |
|---|---|
| Timeout antes de respuesta | Reintentar con la misma clave de idempotencia |
| `429` | Respetar `Retry-After` y aplicar backoff con jitter |
| `500/502/503/504` | Reintento limitado con backoff |
| `401` | Renovar token una vez; detener si persiste |
| `403` | Detener y revisar scopes |
| `409` | Releer registro/versión; no sobrescribir |
| `412` | El `If-Match` está obsoleto; releer el registro y decidir sobre la nueva versión |
| `422` | No reintentar sin corregir el request |

## Auditoría de consumo

Cada solicitud registra:

- request/correlation ID;
- client ID no secreto;
- tenant/workspace;
- endpoint y filtros normalizados;
- watermark/cursor hash, no cursor completo si contiene información sensible;
- conteo retornado;
- resultado HTTP y latencia;
- IDs de acknowledgements;
- timestamp UTC.

No se registran tokens, RIF completos en logs generales, descripciones operativas ni archivos exportados.
