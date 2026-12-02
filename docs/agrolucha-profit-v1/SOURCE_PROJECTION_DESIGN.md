# Diseño de proyección operacional de solo lectura

## Alternativas evaluadas

| Alternativa | Ventaja | Riesgo / costo | Decisión |
|---|---|---|---|
| Binding directo a KV | Implementación corta | Un binding KV no impone solo lectura y acopla al formato interno | Descartada |
| Snapshot manual | No modifica Worker | No es incremental y requiere credenciales operativas | Solo contingencia/UAT |
| Endpoint HTTP público restringido | Contrato explícito | Amplía superficie de red y autenticación | No preferida |
| Service Binding + RPC interno | Sin exposición pública; contrato mínimo y paginado | Requiere un cambio pequeño al Worker operacional | Implementada en staging |

## Diseño recomendado

El Worker staging expone un RPC interno `ProfitProjection.listPage`, accesible únicamente mediante Service Binding, que entrega snapshots paginados con:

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

La proyección y el Service Binding están activos exclusivamente en staging. La primera conciliación evaluó 86 acciones y clasificó las 86 para revisión manual; no publicó ningún renglón. El bloqueo común es la ausencia de `profit_lines` estructurados en el modelo operacional actual. Los fixtures continúan en D1 con `source_environment=fixture`, separados de `agrolucha-staging` y ocultos para el deployment conectado.

No existe transacción distribuida entre KV y D1. El RPC es de solo lectura y el sincronizador conserva checkpoints, watermark y upserts idempotentes en la D1 independiente.
