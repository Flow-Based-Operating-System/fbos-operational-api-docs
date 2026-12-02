# Plan de rollback de staging

## Worker

1. Detener primero la proyección revertiendo el Worker de integración a `1334fe38-cda8-4907-bd56-54392d0a980b` o retirando temporalmente su trigger programado.
2. Si es necesario, revertir el Worker operacional staging a `80d4068f-931a-443f-bfb0-4063e6b8e7fb`.
3. No revertir a Workers de producción ni reutilizar sus bindings.
4. Revocar el service token afectado si existe sospecha de exposición.
5. Conservar D1 para análisis; no ejecutar restauraciones destructivas.

## Datos de integración

La migración es aditiva sobre una D1 independiente. Un rollback del Worker no modifica Agrolucha. Las filas operacionales conservan `source_environment=agrolucha-staging`; los fixtures conservan `source_environment=fixture`. No se debe revertir a una versión que ignore este filtro si existen registros operacionales publicables, porque podría mezclar fuentes. Los snapshots y acknowledgements permanecen para auditoría salvo una operación posterior y autorizada.

## Aislamiento

Como el servicio no modifica Workers legacy ni datos operativos, el rollback no requiere desplegar Agrolucha ni restaurar KV. Si en una fase futura se agrega un proyector, debe poder detenerse independientemente y reanudarse por checkpoint idempotente.

## Verificación posterior

- hostname de staging no sirve la versión fallida;
- service tokens revocados no autentican;
- Agrolucha conserva funcionamiento y datos sin cambios;
- D1 de integración sigue legible para análisis;
- no se habilitó `profit-import-v1`.
