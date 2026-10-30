# UI functionality for review — found in the MVP gap analysis (22/09/2026)

Not an active work list — documented here in the same way as `backend-api/docs/architecture/backlog.md`,
so these items are not lost, but they await the human architects' prioritization (CLAUDE.md §10 point 8:
scope is solely the architects' decision). Found during a code-based MVP gap analysis (not just
`design-notes.md`'s described intent) — each item has been verified directly in `src/`.

## 1. [CLOSED 22/09/2026] `AdminEnvironmentPanel` is built, but never connected to anything (US 5.1)

`design-notes.md` §MonitorPage explicitly describes an "Admin cross-user environment status" section
driven by `GET /api/admin/execution-environment`, and `apiClient.getAdminExecutionEnvironment()`
(`src/api/client.ts`) already existed, but no `AdminEnvironmentPanel` component existed (earlier reviews
wrongly assumed it was lying unused somewhere — it had in fact never been built). Solved: a new
`AdminEnvironmentPanel` organism + `useAdminExecutionEnvironment` hook, composed into `MonitorPage` as an
extra section below the workload list, only for `isAdmin`. The hook takes an `enabled` flag (the same
pattern as `useCurrentUser`), so a regular user never calls the admin endpoint. See
`AdminEnvironmentPanel.tsx`/`.test.tsx`, `useAdminExecutionEnvironment.ts`/`.test.tsx`.

## 2. [CLOSED 22/09/2026] `ContainerRegistryPage` lacks real per-user credential issuing (KA-04, frontend half)

The "Register Image" modal only showed static `docker push` instructions against a placeholder hostname
(`registry.example.com`) — no call to the backend endpoint to fetch a real registry URL or a per-user
password, even though the backend half (`POST /api/registry/credentials`) already existed and worked.
Solved: a new `useRegistryCredentials` hook + `apiClient.rotateRegistryCredentials()` call the endpoint;
the modal now shows a "Generate credentials" button that fetches a real (registryUrl, username, password)
set from the backend and uses it in the `docker login`/`tag`/`push` commands instead of the placeholder.
The password is only shown in the response itself (not kept in state after a refresh), with a clear
"won't be shown again" note, in line with CLAUDE.md §8/KA-04. See
`useRegistryCredentials.ts`/`.test.tsx` and `ContainerRegistryPage.tsx`/`.test.tsx`.

## 3. [CLOSED 23/09/2026] Cosmetic placeholder fields without data

Removed in the visual redesign of 23/09/2026 (`design-notes.md`). Original description:

None of these is incorrect functionality — they are permanent "—" dashes that have never been connected
to real data:
- `WorkloadDetailPanel.tsx` — the "Est. Price" field (a duplicate of the value already shown in
  `ExecutionPlanPanel` below, but left empty here) and the "Scheduled" field.
- `MonitorPage.tsx` — "Next cost recalculation: —" and "Total est. cost today: —".
- `ContainerRegistryPage.tsx` — summary statistics ("Valid/Validating/Invalid/Total size: —").

**Proposal**: either remove the fields (if they are not part of the MVP scope) or connect them to real
data — an architect decision, not something an agent should remove/add on its own (CLAUDE.md §10
point 8).

## 4. US 3.3 ("explain" the runtime) is thin in the UI, because the backend only delivers one line

The backend only returns `StatusText` (e.g. "Estimated from 7 earlier runs of the same kind.") — no
structured breakdown (e.g. which rate/median/formula went into it). `ExecutionPlanPanel` shows this line
nicely, but naturally cannot show more than the backend delivers. Related to
`backend-api/docs/architecture/backlog.md` — mentioned here because it is a UI-visible consequence, even
though the root is a backend question (should the Estimator/Scheduler component extend `ExecutionPlanDto`
with a structured explanation? — CLAUDE.md §10 point 2 requires architect approval to touch the shape of
the Estimator/Scheduler output).

## Not included here

Things that are actually implemented and work correctly are left out — see the full MVP gap analysis from
22/09/2026 (conversation history) for the positive list (login, workload creation, execution plan
display, role-based access, etc.).
