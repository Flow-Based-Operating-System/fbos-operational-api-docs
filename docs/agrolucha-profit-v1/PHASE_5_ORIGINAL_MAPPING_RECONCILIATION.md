# Phase 5 — Conciliación del mapeo histórico

Fecha de corte: 2026-12-02. Este documento publica únicamente resultados agregados y reglas reproducibles; no contiene RIF, proveedores, vehículos ni descripciones operacionales reales.

## Evidencia revisada

- Documento histórico: 5 incidencias, 8 renglones, 7 columnas.
- CSV, XML y hoja de renglones del XLSX coinciden.
- Los 8 renglones son `SERVICIOS`, tienen `total_art=1` y `co_alma` vacío.
- Script local utilizado para construir los entregables históricos.

## Procedencia confirmada

| Campo | Mapeo histórico | Naturaleza |
|---|---|---|
| `descrip` | Asunto de la incidencia | Directo |
| `rif` | Conciliación del proveedor con catálogo | Directo cuando la asignación era estructurada; conciliado en históricos |
| `co_art` | Lista de conceptos declarada por Action ID en el script | Manual, no persistida |
| `art_des` | Lista de conceptos declarada por Action ID en el script | Manual, no persistida |
| `co_alma` | Cadena vacía | Pendiente en la muestra |
| `total_art` | Regla `SERVICIOS=1` aplicada por el script | Transformado |
| `coment_reng` | Action ID + tipo de solicitud + leyenda de revisión | Derivado y reproducible |

## Causa raíz de cero registros elegibles

El CSV no se generó íntegramente desde un modelo estructurado. El script contenía una lista manual de conceptos por Action ID; esos conceptos no se persistían en las incidencias. La proyección de Phase 4 opera de forma fail-closed y no infiere conceptos desde texto libre, por lo cual las 86 acciones evaluadas fueron clasificadas con `structured_lines_missing`.

## Corrección mínima

Se amplía el editor de presupuesto existente para persistir `profit_lines` estructurados y se añade `co_alma` como dato administrativo independiente. No se crea un formulario paralelo ni se interpretan automáticamente descripciones históricas. Las incidencias anteriores continúan compatibles y solo serán elegibles cuando dispongan de datos explícitos y autorización vigente.

