# Autenticación machine-to-machine

## Decisión para staging inicial

La implementación P0 utiliza **Cloudflare Access Service Tokens** delante del Worker dedicado.

```text
CF-Access-Client-Id: <identificador no secreto>
CF-Access-Client-Secret: <secreto administrado fuera de Git>
```

Cloudflare Access valida el service token y entrega al Worker una aserción firmada en `Cf-Access-Jwt-Assertion`. El Worker valida firma RS256, issuer, audience y expiración; después aplica grants propios por `client_id`, tenant, workspace y scope.

## Credenciales

- Un service token independiente por sistema consumidor y ambiente.
- Client ID no secreto y client secret almacenado solo en un secret manager.
- Secretos prohibidos en Git, Postman compartido, logs y tickets.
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

## Grants mínimos de aplicación

```json
{
  "synthetic-client-id": {
    "scopes": ["profit.records.read", "profit.ack.write"],
    "tenant_ids": ["agrolucha"],
    "workspace_ids": ["flota"]
  }
}
```

## Controles

- Validar firma RS256, `iss`, `aud`, `exp`, tenant y workspace.
- Rechazar tokens de preview en producción.
- Limitar CORS; la integración M2M no depende de navegador.
- Aplicar rate limits por client y tenant.
- Registrar `client_id`, ruta, resultado, cantidad y latencia; nunca token ni payload completo.
- Responder `401` para aserción ausente/inválida y `403` para scope insuficiente.
- El modo bearer sintético solo se habilita con `ENVIRONMENT=test`.

## Evolución futura

OAuth 2.0 Client Credentials con tokens cortos sigue siendo la opción objetivo si FBOS incorpora una plataforma de identidad común. No es una dependencia del P0 y el contrato de recursos no depende del proveedor de identidad.
