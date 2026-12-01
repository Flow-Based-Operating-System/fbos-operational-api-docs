# Diseño de proyección operacional de solo lectura

## Alternativas evaluadas

| Alternativa | Ventaja | Riesgo / costo | Decisión |
|---|---|---|---|
| Binding directo a KV | Implementación corta | Un binding KV no impone solo lectura y acopla al formato interno | Descartada |
| Snapshot manual | No modifica Worker | No es incremental y requiere credenciales operativas | Solo contingencia/UAT |
| Endpoint HTTP público restringido | Contrato explícito | Amplía superficie de red y autenticación | No preferida |
| Service Binding + endpoint interno | Sin exposición pública; contrato mínimo y paginado | Requiere un cambio pequeño al Worker operacional | Recomendada, pendiente de autorización |

## Diseño recomendado

Agregar en una fase posterior un endpoint interno, accesible únicamente por Service Binding, que entregue snapshots paginados con:

- Action ID, estado técnico, `updated_at` y revisión D1;
- campos de presupuesto y proveedor necesarios;
- historial mínimo para demostrar autorización vigente;
- renglones estructurados ya validados;
- cursor incremental `(updated_at, action_id)`.

El proyector del Worker de integración:

1. fija un watermark;
2. lee páginas hasta completar el corte;
3. evalúa la política de elegibilidad;
4. hace upsert idempotente en `integration_records`;
5. genera tombstones para retiros/invalidados;
6. guarda checkpoint solo después de completar la página.

No existe transacción distribuida. La recuperación depende de upserts idempotentes, versiones monotónicas y relectura solapada del último checkpoint.

## Estado actual

No se creó Service Binding, endpoint interno ni conexión con datos operativos. Staging contiene únicamente fixtures sintéticos.
