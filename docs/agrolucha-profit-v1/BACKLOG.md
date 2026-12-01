# Backlog de implementación

## P0 — Contrato y seguridad

| Item | Resultado | Dependencia | Criterio de aceptación |
|---|---|---|---|
| Preservar evidencia de validación documental | Contrato trazable al paquete aprobado | Custodia privada de los cuatro archivos | Resultado 5 incidencias/8 renglones documentado sin publicar datos |
| Aprobar política de elegibilidad | Regla explícita de cuándo exportar | Product Owner/Agrolucha | Estado/condición documentada y probada |
| Implementar autenticación M2M | Cloudflare Access Service Tokens en staging | Completado en Phase 3 | Aserción validada, grant explícito, scope de lectura y aislamiento remoto verificados |
| Crear modelo de renglón | IDs y versiones estables | D1 migration aditiva | Sin duplicados y con concurrencia segura |
| Implementar adaptador Profit | Transformación de siete campos | Modelo de renglón | No inferencias ni valores inventados |
| Implementar `/records` y `/{id}` | Lectura JSON paginada | Core API + adaptador | Implementado localmente; cursor estable e incremental |
| Implementar acknowledgements | Aceptación/rechazo idempotente | D1 + scopes | Implementado localmente; reintentos seguros, `If-Match` y versiones |
| Auditoría de consumo | Trazabilidad de M2M | Core API | Sin secretos ni payloads sensibles |

## P1 — Operabilidad y formatos

| Item | Resultado | Dependencia | Criterio de aceptación |
|---|---|---|---|
| `/schema` | Contrato consultable | Registry de schemas | Versión y perfiles claros |
| `/validation` | Motivos de exclusión | Motor de validación | Códigos estables y accionables |
| `/sync-status` | Watermark y salud | Auditoría/acuses | Estado por consumidor sin PII |
| CSV serializer | Siete columnas | Adaptador | UTF-8 BOM y RFC 4180 |
| XML serializer | Siete nodos | Adaptador | Well-formed y orden aprobado |
| Métricas/alertas | Monitoreo | Observabilidad | Errores, latencia, rechazos y lag |
| UAT Profit | Homologación práctica | Sistemas Agrolucha | Importación controlada documentada |

## P2 — Evolución

| Item | Resultado | Dependencia |
|---|---|---|
| Homologar `co_alma` | Código real por vehículo | Catálogo Contabilidad |
| Activar `profit-import-v1` | Perfil definitivo | Aprobación Agrolucha |
| Webhooks opcionales | Aviso de nuevos renglones | Endpoint receptor seguro |
| Reconciliación automática | Comparación FBOS↔Profit | API/archivo de resultado Profit |
| Dashboard de integración | Operación y soporte | Métricas/auditoría |

## Cambios técnicos previstos

La implementación futura probablemente requiere:

- fachada/Core API;
- adaptador Agrolucha Profit;
- migración D1 aditiva para records, versions, acknowledgements y audit;
- pruebas de contrato y serializers;
- configuración de identidad y secretos M2M;
- ningún cambio destructivo sobre KV ni documentos históricos.

## Condiciones de parada

- Diferencias no resueltas con los documentos oficiales.
- Ausencia de una regla aprobada de elegibilidad.
- Imposibilidad de garantizar IDs/versiones estables.
- Falta de aislamiento por tenant/workspace.
- Transformaciones que requieran inventar `co_alma`, RIF o cantidades.
- CSV/XML divergentes para el mismo corte.
