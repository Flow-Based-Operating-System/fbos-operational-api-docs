# Phase 5 — Matriz de trazabilidad de los siete campos

| Campo Profit | Fuente operacional | Momento de captura | Validación | Proyección API |
|---|---|---|---|---|
| `descrip` | `payload.asunto` | Inbox | Texto no vacío | Directa |
| `rif` | `payload.taller_proveedor_rif` | Asignación/proveedor | Proveedor asignado y RIF no vacío | Directa |
| `co_art` | `payload.profit_lines[].co_art` | Presupuesto | `SERVICIOS` o `SUMINISTROS` | Un registro por renglón |
| `art_des` | `payload.profit_lines[].art_des` | Presupuesto | Texto no vacío | Directa |
| `co_alma` | `payload.co_alma` | Aprobación o En ejecución | Alfanumérico, trim, conserva ceros | Directa |
| `total_art` | `payload.profit_lines[].total_art` | Presupuesto | Servicio=1; suministro>0 | Directa |
| `coment_reng` | Action ID + tipo de solicitud + perfil de revisión | Proyección | Regla determinista | Derivada |

## Persistencia y autorización

- `profit_lines` forma parte del contenido presupuestario. Una modificación posterior a la aprobación invalida la autorización vigente.
- `co_alma` es administrativo. Su creación o actualización no modifica el presupuesto aprobado.
- Toda modificación de `co_alma` registra valor anterior, valor nuevo, actor, fecha y estado.
- El contrato externo solo devuelve órdenes con autorización vigente y los siete campos completos.
- `content_version` aumenta cuando cambia el contenido proyectado, incluyendo `co_alma`, sin cambiar `record_id`.

## Compatibilidad histórica

La ausencia de `profit_lines` o `co_alma` en acciones anteriores no rompe Canvas ni History. Esas acciones se excluyen de resultados elegibles y quedan clasificadas para revisión; no se completan retroactivamente.

