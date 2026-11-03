# Web Application

React + TypeScript (Vite) front end of the Cost-Aware Workload Scheduling System. Users create and
monitor their workloads; administrators also manage the email whitelist and see the execution
environment. Login goes through Keycloak (OIDC).

Project context, requirements and conventions are in `backend-api/CLAUDE.md`, which covers all three
repositories.

## Commands

```bash
npm ci              # install
npm run dev         # dev server on http://localhost:5173
npm run build       # type-check (tsc -b) and build to dist/
npm run lint        # oxlint
npm run gen:api     # regenerate src/types/generated/ from openapi/backend-api.json
npm test            # Vitest, once
npx vitest run --coverage
```

Copy `.env.example` to `.env` and fill in the `VITE_*` values (described in
`backend-api/docs/architecture/env-vars.md`). For the full local stack, see
`backend-api/docs/LOCAL_DEVELOPMENT.md`.

## Real-time updates

While a user is signed in, the app keeps one SignalR connection to the Backend API's
`/hubs/workloads` hub (`src/api/workloadUpdates.ts`, opened in `App.tsx`). The server pushes
`WorkloadUpdated` with the changed workload, and the Monitor page's list and detail panel apply it
straight away. Pushes missed while disconnected aren't replayed, so the hooks refetch each time the
connection goes live. While it is down, the list and an active workload's detail panel poll every
30 s instead.
See `docs/design-notes.md` ("Data flow notes").

## API types

The Backend API's DTOs are generated with `openapi-typescript` from `openapi/backend-api.json`, a
committed copy of the Backend API's OpenAPI document. The files in `src/types/` name them for the app and
narrow the strings that are one of a few constants, such as `statusCode`. When a DTO changes in
`backend-api`, replace the copy with the document a running Backend API serves at `/openapi/v1.json`, run
`npm run gen:api` and commit both files.

## Structure

```
src/
  api/          REST client and workload updates (SignalR) connection for the Backend API
  auth/         Keycloak login, auth context and route guards
  components/   atoms/, molecules/, organisms/ (Atomic Design)
  hooks/        data-fetching hooks, one per API resource
  lib/          pure helpers (formatting, validation, run progress)
  pages/        LoginPage, MonitorPage, UserRegisterPage, ContainerRegistryPage
  styles/       base.css (design tokens and reset) plus one file per UI area, imported in
                order by styles/index.css
  types/        API types; generated/ is written by `npm run gen:api`
openapi/        copy of the Backend API's OpenAPI document
scripts/        generate-api-types.mjs
tests/          Vitest tests, mirroring src/
```

Tests import the code under test through the `@/` alias for `src/` (configured in `vite.config.ts`
and `tsconfig.app.json`), e.g. `import { Button } from '@/components/atoms/Button'`.
Test conventions (Arrange/Act/Assert, one act per test) are in `backend-api/CLAUDE.md` §14.
