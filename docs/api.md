# Local service

The server binds to 127.0.0.1. The default port is 7070. The only persistent store is a SQLite database with a table of typed JSON records. Static files and the API share one origin.

| Method and endpoint | Request | Response |
| --- | --- | --- |
| GET /api/health | None | Status and schema version |
| GET /api/state | None | Example inputs, sections, plan snapshots, trial log and enabled features |
| POST /api/analyse | Campaign, as in [plan.json](../examples/plan.json) | Validated inputs, ranked sections, check details, original and proposed schedules, possible duplicates and cost/time deltas |
| POST /api/plans | Campaign | A new immutable input snapshot with ID and creation date |
| POST /api/trials | Task label, manual and assisted minutes, correct and judged decision counts | Recorded trial |
| POST /api/ask | JSON string field `question` | Mode, matching passages and any model claims with citations |
| POST /api/pdf | PDF bytes with content type `application/pdf` | Text with page markers, if PDF support is installed |
| POST /api/extract | JSON string field `text` | Proposed fields, method and any model warning. No database change. |
| POST /api/sections | Reviewed fields, source notes, operator and name | Added custom section |
| DELETE /api/sections/{id} | None | Removes one user-added section |
| DELETE /api/plans/{id} | None | Removes one saved input snapshot |
| DELETE /api/trials/{id} | None | Removes one paired trial |

Use `application/json` except for PDF input. The payload cap is 350,000 bytes for JSON and 6 MiB for PDF data. A successful read or calculation returns 200. Creation returns 201. Invalid input returns 400, disallowed origins 403, unknown resources 404, busy model or worker 429 and missing PDF support 503. Errors are JSON objects with an `error` message. The service limits custom sections to 50.

### Run a complete analysis from the project root

With the server running, use a second terminal.

```sh
curl -H "Content-Type: application/json" --data-binary @examples/plan.json http://127.0.0.1:7070/api/analyse
```

On Windows PowerShell, use `curl.exe` and put `"@examples/plan.json"` in quotes.

### Reviewed section example

```json
{
  "name": "Demonstration tunnel",
  "operator": "Example laboratory",
  "label": "Fictional training note",
  "url": "",
  "text": "Section: 2.3 x 1.7 m. Speed: 6 to 42 m/s. Balance: 6 components. PIV: yes. Moving ground: no.",
  "width": 2.3, "height": 1.7, "min": 6, "max": 42,
  "balance": 6, "piv": true, "ground": false, "groundMax": null,
  "verified": true
}
```

Unknown optional values are JSON null. The caller must have checked the figures before submitting the review flag. The server stores the text of approved imports, including any sensitive information pasted into the form. It does not retain original PDF bytes. Source links are displayed for user inspection. The server never fetches a user-supplied URL.

### Operational boundaries

Use the service with a single trusted local user. No authentication, multi-user permissions, TLS termination or backup service is included. The HTTP routes check host and origin, and use bound SQLite parameters. These controls are not a substitute for an access-control layer. Do not put this service behind a public reverse proxy. Only use trusted documents. The worker limits time and heap usage and does not provide a security sandbox.
