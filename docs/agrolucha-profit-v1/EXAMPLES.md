# Ejemplos ficticios

Todos los datos de este documento son sintéticos.

## Listado JSON

```http
GET /v1/tenants/agrolucha/workspaces/flota/integrations/profit/records?updated_since=2026-12-01T00:00:00Z&limit=2
Accept: application/json
CF-Access-Client-Id: <client-id>
CF-Access-Client-Secret: <secret>
```

```json
{
  "contract_version": "1.0.1-draft",
  "validation_profile": "review-v1",
  "items": [
    {
      "record_id": "prf_demo_record_001",
      "action_id": "FBOS-DEMO-001",
      "line_id": "line-001",
      "content_version": 1,
      "lifecycle_status": "active",
      "updated_at": "2026-12-01T17:00:00Z",
      "profit": {
        "descrip": "Mantenimiento preventivo ficticio",
        "rif": "J000000000",
        "co_art": "SERVICIOS",
        "art_des": "Servicio ficticio de inspección",
        "co_alma": "0007A",
        "total_art": 1,
        "coment_reng": "FBOS-DEMO-001 | renglón ficticio 1"
      }
    },
    {
      "record_id": "prf_demo_record_002",
      "action_id": "FBOS-DEMO-001",
      "line_id": "line-002",
      "content_version": 1,
      "lifecycle_status": "active",
      "updated_at": "2026-12-01T17:00:00Z",
      "profit": {
        "descrip": "Mantenimiento preventivo ficticio",
        "rif": "J000000000",
        "co_art": "SUMINISTROS",
        "art_des": "Repuesto ficticio",
        "co_alma": "0007A",
        "total_art": 2,
        "coment_reng": "FBOS-DEMO-001 | renglón ficticio 2"
      }
    }
  ],
  "next_cursor": null,
  "watermark": "2026-12-01T17:00:00Z"
}
```

## CSV

```csv
descrip,rif,co_art,art_des,co_alma,total_art,coment_reng
Mantenimiento preventivo ficticio,J000000000,SERVICIOS,Servicio ficticio de inspección,0007A,1,FBOS-DEMO-001 | renglón ficticio 1
Mantenimiento preventivo ficticio,J000000000,SUMINISTROS,Repuesto ficticio,0007A,2,FBOS-DEMO-001 | renglón ficticio 2
```

## XML

```xml
<?xml version="1.0" encoding="UTF-8"?>
<requisiciones>
  <requisicion>
    <descrip>Mantenimiento preventivo ficticio</descrip>
    <rif>J000000000</rif>
    <co_art>SERVICIOS</co_art>
    <art_des>Servicio ficticio de inspección</art_des>
    <co_alma>0007A</co_alma>
    <total_art>1</total_art>
    <coment_reng>FBOS-DEMO-001 | renglón ficticio 1</coment_reng>
  </requisicion>
</requisiciones>
```

## Error estándar

```json
{
  "type": "https://api.fbos.org/problems/validation-error",
  "title": "Validation failed",
  "status": 422,
  "code": "profit_record_invalid",
  "detail": "The record is not eligible for export.",
  "instance": "/v1/tenants/agrolucha/workspaces/flota/integrations/profit/records/prf_demo_record_003",
  "request_id": "req_demo_001",
  "errors": [
    {"field": "rif", "code": "required", "message": "Provider RIF is not homologated."}
  ]
}
```
