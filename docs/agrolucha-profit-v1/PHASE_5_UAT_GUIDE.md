# Phase 5 — Guía de UAT conjunta

No ejecutar esta guía con códigos o datos inventados. La incidencia de homologación debe crearse de forma controlada cuando Agrolucha proporcione el código de almacén.

1. Crear una incidencia nueva desde Inbox.
2. Validar y asignar la incidencia conforme al flujo vigente.
3. Asignar un proveedor homologado y verificar su RIF.
4. Registrar presupuesto y evidencia.
5. En el editor del presupuesto, registrar cada concepto como `SERVICIOS` o `SUMINISTROS`; verificar descripciones y cantidades.
6. En Aprobación o En ejecución, registrar el Código de almacén entregado por Agrolucha.
7. Autorizar el presupuesto con un usuario habilitado.
8. Confirmar en Activity/History la aprobación, los conceptos y el código.
9. Esperar la sincronización de staging y consultar el listado mediante Postman con `review-v1`.
10. Verificar los siete campos y conservar `record_id`, `content_version` y `watermark`.
11. Consumir el registro desde el ambiente de pruebas de Profit Plus.
12. Comparar origen y destino y documentar aceptación o diferencias.

## Controles

- No usar placa o centro de costo como `co_alma`.
- No convertir montos en cantidades.
- No habilitar `profit-import-v1` durante esta prueba.
- Una modificación de conceptos después de aprobar exige una nueva autorización.
- Una modificación únicamente de `co_alma` conserva el `record_id`, genera una versión nueva y no invalida el presupuesto.

La conclusión satisfactoria de esta guía valida el E2E de staging. La homologación definitiva solo existe cuando IT de Agrolucha confirma el resultado en Profit Plus.

