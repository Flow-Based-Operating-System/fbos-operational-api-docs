# Autenticación machine-to-machine

## Modelo recomendado

OAuth 2.0 Client Credentials con tokens de acceso de corta duración.

```text
POST https://auth.fbos.org/oauth2/token
Content-Type: application/x-www-form-urlencoded

grant_type=client_credentials&scope=profit.records.read profit.ack.write
```

El endpoint de autorización es parte del diseño objetivo; no está desplegado en esta etapa.

## Credenciales

- Un cliente independiente por sistema consumidor y ambiente.
- `client_id` no secreto.
- `client_secret` almacenado solo en un secret manager.
- Secretos prohibidos en Git, Postman compartido, logs y tickets.
- Tokens de 5–15 minutos.
- Rotación con superposición controlada de dos credenciales.
- Revocación individual sin afectar otros tenants o integraciones.

## Scopes

| Scope | Permiso |
|---|---|
| `profit.records.read` | Listar y consultar registros elegibles |
| `profit.schema.read` | Consultar contrato vigente |
| `profit.validation.read` | Consultar validación de renglones |
| `profit.ack.write` | Registrar aceptación o rechazo |
| `profit.status.read` | Consultar estado de sincronización |

No existe scope de escritura sobre incidencias de Agrolucha.

## Claims mínimos

```json
{
  "iss": "https://auth.fbos.org/",
  "sub": "service-account:profit-demo",
  "aud": "https://api.fbos.org",
  "tenant_id": "agrolucha",
  "workspace_ids": ["flota"],
  "scope": "profit.records.read profit.ack.write",
  "exp": 1790000000,
  "jti": "token-id-ficticio"
}
```

## Controles

- Validar firma, `iss`, `aud`, `exp`, tenant y workspace.
- Rechazar tokens de preview en producción.
- Limitar CORS; la integración M2M no depende de navegador.
- Aplicar rate limits por client y tenant.
- Registrar `client_id`, ruta, resultado, cantidad y latencia; nunca token ni payload completo.
- Responder `401` para token ausente/inválido y `403` para scope insuficiente.

## Alternativa de transición

Cloudflare Access Service Tokens puede utilizarse temporalmente si la plataforma OAuth aún no existe. Debe conservar aislamiento por ambiente y scopes en la aplicación. Una API key estática sin expiración no cumple el estándar objetivo.
