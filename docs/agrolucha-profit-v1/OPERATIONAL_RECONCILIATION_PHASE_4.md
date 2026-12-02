# Conciliación operacional — Phase 4

Fecha de corte: 1 de diciembre de 2026. Ambiente: Agrolucha staging.

## Resultado agregado

| Métrica | Resultado |
|---|---:|
| Acciones evaluadas | 86 |
| Acciones elegibles | 0 |
| Acciones en revisión manual | 86 |
| Renglones proyectados | 0 |
| Fixtures visibles en el deployment conectado | 0 |

La ejecución finalizó correctamente y guardó un watermark. No se publicaron datos incompletos ni inferidos.

## Razones de revisión

| Código | Acciones afectadas |
|---|---:|
| `structured_lines_missing` | 86 |
| `authorization_not_proven` | 76 |
| `provider_rif_invalid` | 73 |
| `budget_not_structured` | 58 |
| `budget_evidence_missing` | 51 |
| `discarded` | 5 |

Una acción puede tener varias razones. Estos conteos no contienen identificadores ni datos personales.

## Diagnóstico

El modelo operacional desplegado no ofrece un campo estructurado y autorizado para los renglones Profit. Por lo tanto, la regla de elegibilidad no puede construir de forma segura `co_art`, `art_des` y `total_art` para ninguna incidencia. La proyección aplica una política *fail closed*: conserva la clasificación para revisión y excluye la acción del API externo.

No se infieren conceptos desde texto libre, no se utiliza el presupuesto como cantidad y `co_alma` no se inventa.

## Requisito para habilitar datos reales

Agrolucha debe persistir renglones aprobados y estructurados con un identificador estable, tipo `SERVICIOS` o `SUMINISTROS`, descripción y cantidad verificable. Esta ampliación requiere una fase separada de diseño, aprobación e implementación; no forma parte de esta conexión de solo lectura.
