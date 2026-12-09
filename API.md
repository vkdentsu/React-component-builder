# API Documentation

## Swagger / OpenAPI

Start the backend with `npm run server`, then open:

- **Interactive Swagger UI:** <http://localhost:3001/api/docs/>
- **OpenAPI 3.0 JSON:** <http://localhost:3001/api/openapi.json>

Use your configured port or deployed backend host instead of `localhost:3001`
when applicable. Swagger UI sends requests to the same host that serves the
documentation. Expand an operation and select **Try it out** to call the API.
These calls use the real database, including creates, updates, and deletes.
Use **Authorize** with a bearer token before trying theme, page, or component
operations.

Frontend developers can import the JSON URL into Postman or an OpenAPI client
generator. For a theme/page workflow, create a theme first and replace the
example `themeId` with its returned ID before creating a page.

The contract is maintained in `server/src/openapi.js`. Update it alongside
route changes. It documents all health, theme, page, and component operations in
`server/src`, including request/response schemas, examples, filters, status
codes, and validation rules. The documentation routes themselves are not
business operations in the contract.

The Express API runs on `http://localhost:3001` by default. Set `PORT` to
change the port. All endpoints are prefixed with `/api`, use JSON request and
response bodies, and return errors in this format:

```json
{
  "error": {
    "code": "VALIDATION_ERROR",
    "message": "A human-readable explanation."
  }
}
```

Successful resource responses use `{ "data": ... }`; list endpoints return
`{ "data": [...] }`. Delete endpoints return `204 No Content`.

## AI Generation

### `POST /api/generate-from-prompt`

Generate a landing page from a text description using the server-configured
Gemini API key. Optionally include design images to generate an editable page
from a screenshot. This endpoint requires a valid signed-in user bearer token.
The response contains editable Component Builder rows.

Request:

```json
{
  "prompt": "Create a warm landing page for a neighborhood coffee house."
}
```

The `prompt` field is required and limited to 4,000 characters. Successful
responses return `{ "success": true, "data": { "name": "...", "rows": [...] } }`.
Gemini credentials remain server-side in `GEMINI_API_KEY`.

The AI generation serverless functions verify bearer tokens with the
authentication API's `GET /api/auth/me` endpoint. Set the server-side
`AUTH_API_URL` to the authentication backend origin (without an `/api` suffix).
When unset, `VITE_BACKEND_URL` or `Vite_BACKEND_URL` is used as a fallback.
Requests fail closed if the authentication service cannot be configured or
reached.

### `POST /api/analyze-page`

Reviews the current page structure and theme with Gemini and returns advisory
design, consistency, responsive, content, and accessibility findings. This
endpoint requires a valid signed-in user bearer token. The request is limited to
40 rows and 120,000 characters; page content is not changed or saved by the
endpoint.

Include a `prompt` and optional recent `conversation` to use the same endpoint
as a contextual assistant for follow-up edits to the current page.

Request:

```json
{
  "pageName": "Home",
  "globalFont": "Inter",
  "theme": {},
  "prompt": "Make the hero headline more concise.",
  "sourcePrompt": "Create a modern landing page for a coffee shop.",
  "conversation": [],
  "rows": [
    {
      "id": "row-1",
      "cols": [
        {
          "id": "column-1",
          "elements": [
            {
              "id": "hero-1",
              "type": "hero",
              "title": "Welcome to our coffee shop"
            }
          ]
        }
      ]
    }
  ]
}
```

`prompt` is optional (omit it to run a review) and limited to 2,000 characters.
The current page structure, visible text, theme settings, and prompts are sent
to Gemini. Successful responses return
`{ "success": true, "data": { "message": "...", "findings": [...] } }`.
Findings may include a safe, allowlisted `change` with the target element,
property, current value, and suggested value. The builder previews these
changes and requires explicit confirmation before applying them.

To guide generation with a desktop screenshot, include `pageName` and
`desktopImage` (`data` as base64 and `mime_type` as `image/png`, `image/jpeg`,
or `image/webp`). `mobileImage` is optional and may only be sent with a desktop
image. Uploaded images are sent to Gemini and are not saved by this endpoint.

## Health

### `GET /api/health`

Checks the database connection.

- `200`: `{ "status": "ok", "database": "connected", ... }`
- `503`: `{ "status": "error", "database": "unavailable", ... }`

## Themes

### `GET /api/themes`

Lists themes, newest first. Each theme includes `_count.pages`.

### `POST /api/themes`

Creates a theme.

Required body:

```json
{
  "name": "Brand",
  "slug": "brand",
  "configJson": {
    "colors": {
      "primary": "#0055aa"
    }
  }
}
```

### `GET /api/themes/:id`

Gets one theme by its ID, including `_count.pages`.

### `PATCH /api/themes/:id`

Updates any subset of `name`, `slug`, and `configJson`. At least one field is
required. `configJson` must be a JSON object or array.

### `DELETE /api/themes/:id`

Deletes a theme if it has no pages. Returns `409 CONFLICT` while pages still
reference it (`onDelete: Restrict`).

## Pages

### `GET /api/pages`

Lists pages, newest first. Optionally filter with `themeId` and/or `status`:

```text
GET /api/pages?themeId=<theme-id>&status=PUBLISHED
```

Valid statuses are `DRAFT` and `PUBLISHED`. Each result includes its theme's
`id`, `name`, and `slug`.

### `POST /api/pages`

Creates a page. The referenced theme must exist.

Required body:

```json
{
  "name": "Home",
  "slug": "home",
  "themeId": "<theme-id>",
  "contentJson": {
    "sections": []
  },
  "status": "DRAFT"
}
```

`status` is optional and defaults to `DRAFT`. `contentJson` must be a JSON
object or array. New pages start at version `1`.

### `GET /api/pages/:id`

Gets one page by its ID, including its theme's `id`, `name`, and `slug`.

### `PATCH /api/pages/:id`

Updates any subset of `name`, `slug`, `themeId`, `contentJson`, and `status`.
At least one field is required. Updating `contentJson` increments `version`;
other field updates do not.

### `POST /api/pages/:id/publish`

Sets the page status to `PUBLISHED`.

### `DELETE /api/pages/:id`

Deletes a page.

## Components

All component operations require a valid bearer token and are scoped to the
authenticated user.

### `GET /api/components`

Lists saved components, most recently updated first.

### `POST /api/components`

Saves a reusable component.

Required body:

```json
{
  "name": "Hero Banner",
  "contentJson": {
    "rows": []
  }
}
```

`name` must contain non-whitespace text. `contentJson` must be a JSON object or
array. Builder components use `contentJson.rows`; a design-converted JSX block
is stored as a `generated-jsx` row element with its component name and JSX
source, so it can be loaded and dragged like other saved components. Its JSX
content remains a single block rather than editable builder elements. New
components start at version `1`.

### `GET /api/components/:id`

Retrieves one saved component.

### `PATCH /api/components/:id`

Updates any subset of `name` and `contentJson`. At least one field is required.
Updating `contentJson` increments `version`; renaming alone does not.

### `DELETE /api/components/:id`

Deletes a saved component.

## Common status codes

| Status | Meaning |
| --- | --- |
| `200` | Request succeeded |
| `201` | Resource created |
| `204` | Resource deleted |
| `400` | Invalid JSON, invalid field, or missing required field |
| `404` | Resource or API endpoint not found |
| `409` | Duplicate slug, missing referenced theme, or restricted delete |
| `413` | Request body exceeds 10 MB |
| `503` | Database unavailable for the health check |
| `500` | Unexpected server error |

## Database setup and migrations

1. Set `DATABASE_URL` in the project-root `.env` file.
2. For PostgreSQL providers requiring a custom CA, set `DATABASE_CA_BASE64` to
   the Base64-encoded PEM. The API verifies the server certificate and hostname
   when this value is set. It is optional for local databases.
3. Generate Prisma Client with `npm run db:generate`.
4. Create/apply a development migration with
   `npm run db:migrate -- --name init`; deploy committed migrations with
   `npm run db:deploy`.
5. Start the API with `npm run server`.

The Prisma schema is in `prisma/schema.prisma`. Do not expose database
credentials through `VITE_`-prefixed variables.
