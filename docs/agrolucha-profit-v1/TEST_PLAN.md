# Plan de pruebas

## 1. Contrato

- Verificar orden y nombres exactos de los siete campos.
- Rechazar propiedades Profit adicionales en modo estricto.
- Validar `co_art` únicamente como `SERVICIOS` o `SUMINISTROS`.
- Validar `total_art=1` para servicios.
- Validar cantidad positiva real para suministros.
- Confirmar que presupuesto y monto nunca alimentan `total_art`.
- Confirmar que placa y centro de costo nunca alimentan `co_alma`.
- Permitir `co_alma=""` bajo `review-v1`.
- Probar caracteres UTF-8, comas, comillas, saltos de línea y XML escaping.

## 2. Proyección

- Incidencia sin conceptos: cero renglones.
- Incidencia con un servicio: un renglón.
- Incidencia con varios servicios: un renglón por servicio.
- Incidencia con servicios y suministros: renglones independientes.
- Proveedor sin RIF: excluido y visible en validation.
- Proveedor ambiguo: excluido; no coincidencia aproximada automática.
- Concepto ambiguo: excluido; no inferencia silenciosa.
- Acción no elegible por estado: excluida según política configurada.

## 3. IDs y versiones

- Mismo Action/renglón produce el mismo `record_id`.
- Dos renglones del mismo Action tienen IDs diferentes.
- Cambio de contenido conserva ID e incrementa `content_version`.
- Reprocesamiento sin cambios no incrementa versión.
- Registro retirado conserva ID y se expone como `withdrawn` en JSON.

## 4. Paginación e incrementalidad

- 0, 1, 100, 200 y más de 200 registros.
- Cursor conserva orden `updated_at, record_id`.
- No hay omisiones ni duplicados entre páginas.
- Registros con mismo `updated_at` se ordenan establemente.
- `updated_since` inclusivo y `updated_before` exclusivo.
- Nuevas escrituras durante una extracción no contaminan el corte fijo.
- Cursor inválido, expirado o de otro tenant devuelve error seguro.

## 5. Acknowledgements

- Aceptación y rechazo válidos.
- Mismo Idempotency-Key y payload devuelve resultado original.
- Misma clave con payload distinto devuelve `409`.
- `If-Match` obsoleto devuelve conflicto.
- Acuse de una versión no altera otra versión.
- Reintento tras timeout no duplica auditoría lógica.

## 6. Autenticación y aislamiento

- Token ausente, vencido, firma inválida o audiencia incorrecta: `401`.
- Scope insuficiente: `403`.
- Cliente Agrolucha no accede a otro tenant/workspace.
- Token preview no funciona en producción.
- Logs no contienen tokens, payload completo ni secretos.

## 7. Formatos

- JSON valida contra JSON Schema.
- CSV tiene BOM UTF-8, siete columnas y escaping RFC 4180.
- XML es well-formed, usa los siete nodos en orden y escapa caracteres.
- JSON, CSV y XML representan exactamente los mismos renglones y cantidades.
- CSV/XML nunca contienen metadatos técnicos adicionales.

## 8. Rendimiento y resiliencia

- Página de 100 y 200 registros dentro del SLO acordado.
- Rate limiting por cliente.
- Reintentos bajo 429 y 5xx.
- Fallo de KV no produce filas parciales confirmadas.
- Fallo de D1 no avanza watermark ni crea acuses falsos.
- Auditoría disponible tras respuesta exitosa.

## 9. UAT con Agrolucha

- Comparar salidas contra los cuatro documentos oficiales en entorno privado.
- Confirmar definición final de `descrip`.
- Confirmar XML con el importador real de Profit.
- Confirmar cantidades de suministros.
- Confirmar estado que habilita exportación.
- Ejecutar importación de prueba sin datos personales reales cuando sea posible.

No se debe declarar homologación definitiva solo porque CSV/XML sean sintácticamente válidos.
