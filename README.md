# React + Vite
Tech Stack
-  React + Vite
- @dnd-kit/core, @dnd-kit/sortable, state management with localstorage zustand, tailwind
 
Completed as of now
- Drag-and-drop canvas
- 8 droppable elements: Button, Text, Heading, Input, Image, Card, Badge, Divider
- Component naming
- Undo, Redo changes
- Device preview Desktop / Tablet / Mobile
- Export as .jsx file
- Configure generated JSX data lists and detected layout settings from the builder inspector
- Deploy generated React projects directly to Vercel

When a saved JSX component is opened in the builder, repeated items declared as
an array of primitive values or objects and rendered with `.map()` can be edited
in the inspector, including adding and removing items. Primitive fields and
nested object fields are available as controls. Layout controls are shown for
static responsive `grid-cols-*` and `gap-*` classes and inline
`gridTemplateColumns: repeat(...)` values. Other JSX remains available in the
source editor and is not converted or rewritten automatically. If no repeated
data list is detected, the inspector builds a props/data configuration from
props detected in the JSX and passes their values to the preview and saved
component. Each detected prop is shown as an individual control (text, number,
toggle, or structured value). The available props are derived from the
component code; users configure their values but cannot add or remove props in
the inspector. Props used as an image element source or CSS background are
identified as images and use the image URL, upload, and media-library controls.

Save your Vercel access token under Dashboard > Settings. Then, in the Builder
toolbar, choose **Deploy to Vercel**. The project files are uploaded directly
to Vercel. The token is validated and encrypted by the backend, not stored in
the browser.

## Node version
LTS 
v - 26.3.0

## Sass styles
`src/styles/main.scss` is loaded by the app entry point. Its `@import` glob patterns are expanded by the Vite Sass glob plugin before Sass compilation, so matching `.scss` files added under `src/components` or `src/styles` are included automatically.

## React Compiler
npm install
npm run dev

## Backend and API

The Express API uses Prisma Client and PostgreSQL. See [API.md](./API.md) for
endpoint documentation, request/response examples, and database setup.

For initial local setup, copy the environment template:

```sh
cp .env.example .env
```

Replace the placeholder `DATABASE_URL` in the project-root `.env` file with your
PostgreSQL connection URL, including the actual username, password, host, port,
and database name. URL-encode special characters in the username and password.
The database must already exist and be reachable. Do not commit `.env` or share
its contents. Restart `npm run server` after changing environment variables.

If the PostgreSQL provider
requires a custom CA, also set `DATABASE_CA_BASE64` to its Base64-encoded PEM;
the backend verifies the certificate and hostname. These variables are optional
for a local database except for `DATABASE_URL`. The `.env` file may also contain
`GEMINI_API_KEY` for AI generation. Keep these values server-side and never use
the `VITE_` prefix.

AI generation requires a signed-in user. Configure the server-side
`AUTH_API_URL` with the authentication backend origin so the AI endpoints can
verify access tokens through `/api/auth/me`. The existing backend URL settings
are used as a fallback.

Run `npm run db:generate` after changing the Prisma schema. Use
`npm run db:migrate -- --name init` to create and apply a development migration,
or `npm run db:deploy` to apply committed migrations. Start the backend with
`npm run server`; it listens on port 3001 by default (override with `PORT`) and
checks the database before accepting requests.

The Vite development server forwards `/api` requests to
`http://localhost:3001`, so start the backend alongside `npm run dev`. For a
deployed frontend, set `VITE_BACKEND_URL` to the backend origin (for example,
`https://api.example.com`, without an `/api` suffix) before building the
frontend. If the backend uses a non-default local port, update the proxy target
in `vite.config.js` to match.

## Expanding the ESLint configuration

If you are developing a production application, we recommend using TypeScript with type-aware lint rules enabled. Check out the [TS template](https://github.com/vitejs/vite/tree/main/packages/create-vite/template-react-ts) for information on how to integrate TypeScript and [`typescript-eslint`](https://typescript-eslint.io) in your project.
