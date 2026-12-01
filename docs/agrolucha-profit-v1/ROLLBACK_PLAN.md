# Plan de rollback de staging

## Worker

1. Desactivar la ruta/hostname de staging o revertir al deployment anterior del Worker dedicado.
2. Revocar el service token afectado si existe sospecha de exposición.
3. Conservar D1 para análisis; no ejecutar restauraciones destructivas.

## Datos de integración

La migración es aditiva sobre una D1 independiente. Un rollback del Worker no modifica Agrolucha. Los snapshots y acknowledgements pueden permanecer retenidos para auditoría o eliminarse posteriormente mediante una operación separada y autorizada.

## Aislamiento

Como el servicio no modifica Workers legacy ni datos operativos, el rollback no requiere desplegar Agrolucha ni restaurar KV. Si en una fase futura se agrega un proyector, debe poder detenerse independientemente y reanudarse por checkpoint idempotente.

## Verificación posterior

- hostname de staging no sirve la versión fallida;
- service tokens revocados no autentican;
- Agrolucha conserva funcionamiento y datos sin cambios;
- D1 de integración sigue legible para análisis;
- no se habilitó `profit-import-v1`.
