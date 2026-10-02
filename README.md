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
npm test            # Vitest, once
npx vitest run --coverage
```

Copy `.env.example` to `.env` and fill in the `VITE_*` values (described in
`backend-api/docs/architecture/env-vars.md`). For the full local stack, see
`backend-api/docs/LOCAL_DEVELOPMENT.md`.

## Structure

```
src/
  api/          REST client for the Backend API
  auth/         Keycloak login, auth context and route guards
  components/   atoms/, molecules/, organisms/ (Atomic Design)
  hooks/        data-fetching hooks, one per API resource
  lib/          pure helpers (formatting, validation, run progress)
  pages/        LoginPage, MonitorPage, UserRegisterPage, ContainerRegistryPage
  styles/       base.css (design tokens and reset) plus one file per UI area, imported in
                order by styles/index.css
  types/        API types
tests/          Vitest tests, mirroring src/
```

Tests import the code under test through the `@/` alias for `src/` (configured in `vite.config.ts`
and `tsconfig.app.json`), e.g. `import { Button } from '@/components/atoms/Button'`.
Test conventions (Arrange/Act/Assert, one act per test) are in `backend-api/CLAUDE.md` §14.
