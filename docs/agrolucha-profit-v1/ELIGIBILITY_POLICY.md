# Política de elegibilidad — propuesta para staging

## Alcance

Esta política traduce la confirmación de negocio —órdenes de trabajo con presupuesto autorizado— a evidencia técnica verificable. No está activada sobre datos reales.

## Evidencia encontrada en Agrolucha

En el Worker operacional:

- la secuencia nominal es `Revisión de presupuesto → Aprobación → En ejecución`;
- para entrar a `Aprobación` se exige al menos una evidencia de presupuesto;
- solo `admin` o `approver` puede autorizar `Aprobación → En ejecución`;
- cada transición agrega un evento `state.changed` con actor y timestamp;
- cambios de presupuesto agregan `budget.updated`, `budget.deleted`, `budget.attachment_added` o `budget.evidence.added`;
- `Descartado` es terminal y registra `incident_discarded`.

Referencias: `fbos-agrolucha/worker/src/index.js` (`STATES`, `NEXT_STATE`, `handleSetState`, `handleUpdateAction`, `canTransition`) y `fbos-agrolucha/canvas.js` (revisión de presupuesto en ejecución).

## Regla propuesta

Una incidencia puede proyectarse únicamente cuando se cumplen todas las condiciones:

1. existe un evento autenticado `state.changed` desde `Aprobación` hacia `En ejecución`;
2. el actor del evento tenía rol `approver` o `admin`;
3. no existe una mutación de presupuesto posterior a ese evento;
4. no existe una transición posterior hacia `Revisión de presupuesto` ni descarte;
5. el presupuesto y su evidencia siguen presentes;
6. existen renglones estructurados, no inferidos desde texto libre;
7. cada renglón supera el perfil de validación solicitado;
8. proveedor/RIF están homologados y la incidencia no está descartada.
9. existe un `co_alma` alfanumérico no vacío registrado explícitamente en Canvas.

La proyección no infiere conceptos desde texto libre y nunca sustituye `co_alma` con placa o centro de costo.

Estados posteriores como `En revisión` o `Cerradas` no invalidan por sí solos una autorización anterior, siempre que no exista una revisión posterior del presupuesto.

## Revisión posterior

Si cambia cualquier campo, evidencia o revisión del presupuesto después de la autorización:

- la versión proyectada activa debe pasar a `withdrawn` o `invalidated` según la causa;
- la nueva versión queda fuera de `/records` hasta una nueva autorización;
- después de autorizar nuevamente, el mismo `record_id` incrementa `content_version`.

`profit_lines` forma parte del contenido presupuestario y sus cambios aplican esta regla. `co_alma` es un dato administrativo independiente: crearlo o actualizarlo no invalida la aprobación, pero actualiza `updated_at` y la versión del contenido proyectado.

## Ambigüedades confirmadas

El modelo actual no persiste un `budget_version` ni un `approval_id` explícito. La vigencia debe reconstruirse ordenando eventos. Registros históricos sin eventos suficientes deben clasificarse `needs_manual_review` y excluirse.

Además, el frontend envía `by: "canvas-budget-revision"` al solicitar una reversión, pero el backend obtiene `by` del usuario autenticado y compara ese username con el marcador. Esta diferencia puede impedir la reversión automática esperada. No se modificó el Worker operacional.

Por estas razones, el estado visible `En ejecución` por sí solo no es evidencia suficiente.
