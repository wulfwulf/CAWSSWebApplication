# Design Notes — Web Application (UIDesigner output)

**Revised 23/09/2026 (same day, even later) — removed the "Start workload" button from
`WorkloadDetailPanel`.** Explicit ask, and correct: once Create Workload estimates AND starts a
workload in one confirm step, a workload that shows up in the table is already started, so the
detail dropdown's own Start button/confirm-dialog (added earlier the same day) was pure duplication.
`WorkloadDetailPanel` is back to just the Execution Plan section, no `onStarted` prop, no
`useStartWorkload` import. **One gap this reopens, flagged not solved**: a workload left in
`created` via WorkloadForm's "Edit" step (reviewed, not confirmed, modal closed instead of
re-estimated - see the "Known gap" note in the Create Workload flow entry below) now has NO way to
be started from the table at all, only by going through Create Workload again. Same root cause as
that gap: no update/re-estimate-existing endpoint in the contract.

---

**Revised 23/09/2026 (same day, yet later) — fixed the nonsensical suggested-deadline message.**
Reported: deadline set to 12:44, a 5-minute job, "only 0 of the 5 minutes needed could be scheduled
... try a deadline no earlier than 12:43" — a suggestion *earlier* than the deadline it was
responding to. Root cause: the suggestion was computed as `Date.now() + estimatedRuntimeMinutes` at
the moment the plan came back, i.e. anchored to the browser's clock at response time, not to the
deadline the user actually submitted - the two can easily diverge by a minute or more once a
request round-trip is involved, with nothing forcing the result to stay after the rejected deadline.
Fixed by extracting the whole feasibility calculation into a pure, unit-tested function
(`lib/evaluatePlanFeasibility.ts`, `evaluatePlanFeasibility.test.ts`) that anchors the suggestion to
`submittedDeadline + shortfallMinutes` instead — a shortfall is strictly positive whenever the plan
is infeasible, so `suggestedEarliestDeadline > submittedDeadline` is now a structural guarantee, not
an accident of timing. Also tightened the rounding-tolerance constant from a flat 1 minute to 30
seconds while in there: the old value could mark a short job (e.g. a 1-minute estimate with 0
minutes actually covered) as "feasible" by tolerance alone, which defeats the whole check for
exactly the jobs most likely to sit right at a deadline boundary.

---

**Revised 23/09/2026 (same day, later still) — fixed "job fails immediately".** A workload started
right after being confirmed through the new Estimate → review → Confirm flow below went straight to
`Failed`. `execution-controller`'s logs showed `Docker.DotNet.DockerImageNotFoundException: No such
image: devuser-dev.test/testimg:v1` — confirmed by comparing that exact string against `docker
images` on the host, which had the SAME image cached as `localhost:5000/devuser-dev.test/testimg:v1`
(i.e. present, just under a different name). Two things line up to cause this:

- `docker push` tags an image locally as `<registry-host>/<repository>:<tag>`, but
  `RegistryImageDto` (`GET /api/registry/images`) only ever returns the bare `repository` — Docker
  Distribution's catalog API has no concept of "its own public host" to include. `DockerImagePicker`
  was building its option values (and so `CreateWorkloadRequest.dockerImage`) from `repository:tag`
  alone, which therefore never matched anything Docker Engine actually had.
- `DockerWorkloadExecutor.StartAsync` (execution-controller) calls `CreateContainerAsync` directly,
  with no `docker pull` step before it — confirmed by reading the file. That's fine in this
  single-host dev setup once the reference is right (same Docker daemon the CLI pushed to), but it
  does mean this whole flow depends on the image already being local; it would need a real
  authenticated pull step to work against a separate execution host. Flagging that, not fixing it —
  out of scope here and Execution Controller is its own repo/component (IntegrationDeveloper.md).

Fix: added `VITE_DOCKER_REGISTRY_PUBLIC_URL` (same value as Backend API's own
`DOCKER_REGISTRY_PUBLIC_URL`, plumbed through `Dockerfile`/`docker-compose.dev.yml`/`.gitlab-ci.yml`
the same way the other `VITE_*` build args already are — see `env-vars.md`) and `DockerImagePicker`
now prefixes every option with it via the existing `toDockerCliHost` helper, so the value it produces
matches exactly what `docker push` tagged locally. **Needs a human step**: the GitLab CI/CD variable
`VITE_DOCKER_REGISTRY_PUBLIC_URL` still needs to be added in the project's CI/CD settings (same place
the other `VITE_*` ones are) before a tagged release picks this up — `.gitlab-ci.yml` now references
it, but the value itself lives outside this repo.

---

**Revised 23/09/2026 (later same day) — Create Workload flow.** Previously: fill the form → click
"Create Workload" (silently creates it) → separately expand the new row → click "Start workload" →
confirm in a dialog. Feedback: that split made "create" and "start" feel like two unrelated actions
and it wasn't obvious the workload had actually started. `WorkloadForm` is now a three-phase flow
inside one modal:

1. **form** (unchanged fields) — its submit button is now labelled "Estimate", not "Create
   Workload". Under the hood it's still the same `POST /api/workloads` call: contracts.md states
   that endpoint "runs Estimator+Scheduler synchronously" and returns the plan directly — there's no
   separate preview-only endpoint, so this step DOES persist the workload (in `created` status),
   even though from the user's side it reads as "get an estimate."
2. **review** — the plan comes back inline in the same modal (`ExecutionPlanPanel`, reused as-is).
   `WorkloadForm` checks whether the plan can actually cover the estimated runtime before the
   chosen deadline (confirmed by reading `SchedulerService.cs`: it greedily fills whatever forecast
   windows it can find and returns a partial plan when that isn't enough — `ExecutionPlanDto` has
   no explicit feasibility field to read instead, so this is computed client-side as
   `sum(windows' durations) >= estimatedRuntimeMinutes`). When it can't fit, "Confirm & start" is
   disabled and the panel names a suggested earliest deadline (`now + estimatedRuntimeMinutes`,
   captured once when the plan arrives — a lower bound, not a promise that exact time is
   schedulable). "Edit" returns to the form with every field, including deadline, still filled in.
3. **started** — shown after "Confirm & start" succeeds (`POST /api/workloads/{id}/start`, fired
   immediately on confirm), instead of just closing the modal — same reasoning as
   `WorkloadDetailPanel`'s confirm dialog below: no silent close to wonder about.

**Known gap, flagged rather than worked around**: clicking "Edit" does not delete the workload
`POST /api/workloads` already created in step 1 — `contracts.md` has no `DELETE
/api/workloads/{id}` (or any workload-update endpoint) today, so there's nothing to call. If the
user edits the deadline and clicks "Estimate" again, that's a second `POST /api/workloads`, leaving
the first attempt behind as an inert `created`-status row (it never starts, isn't counted against
the active-workload limit — that's enforced at `/start`, not at creation — but it is a real,
visible, orphaned entry in the workload list). Fixing this properly needs backend support (a delete/
cancel endpoint, or turning creation into a genuine preview-then-commit two-step) — an Architect
decision (CLAUDE.md §10), not something to guess at here.

---

**Revised 23/09/2026 — visual redesign** (structure unchanged; see below). The earlier
navy/blue-on-white Figma-reference palette (Inter + DM Mono) has been replaced with a warm
ivory/ember system: `--color-bg`/`--color-surface`/`--color-navy-*` etc. in `src/styles/base.css` now
hold warm ink/parchment tones instead of navy/slate, `--color-primary` is an ember/amber instead of
blue, and typography is Fraunces (headings) + IBM Plex Sans (UI text) + IBM Plex Mono (data/code),
loaded via `index.html`. Built and reviewed first as a clickable prototype (a Design-canvas
Artifact) before touching `src/`; the same review surfaced three structural fixes carried into the
real components:

- `AppShell`'s side nav is now a 208px labelled rail (icon + text) instead of a 48px icon-only
  rail, so the pages beyond Monitor don't rely on hover/title tooltips alone.
- `WorkloadTable`/`WorkloadDetailPanel`: dropped the "Est. Price" and "Scheduled" columns (always
  "—", `GET /api/workloads` never populates either — flagged in `ui-review-findings.md` §3) and the
  logs/retry row actions (no backing endpoint). `WorkloadDetailPanel` no longer repeats
  Docker Image/Type/Resources/Deadline/Status in its own grid — the row it expands beneath already
  shows all of that — and its "Close" button is gone; a chevron on the row (pointing down
  collapsed, up expanded) is now the only open/close affordance, toggled by clicking the row either
  way (unchanged behavior, just no second control that did the same thing).
- `MonitorPage` ("Next cost recalculation:", "Total est. cost today:") and `ContainerRegistryPage`
  (Valid/Validating/Invalid/Total size) each dropped a line of permanently-empty "—" placeholders
  for the same reason.

Not carried over from the prototype in this pass, left for a follow-up: the prototype also
simplified `RegistryImageList` (dropped the Size/Pushed/Validation-status placeholder columns and
the view/delete row actions, none of which have a backing endpoint either) and `WhitelistPanel`
(dropped the fake Name/Role fields in "Add User" — the whitelist API only ever stores an email —
and the Role/"Active" status columns). Those weren't part of what the user reviewed/approved on the
prototype's comment thread, so they were left as-is here rather than assumed.

Also **not** implemented: a per-workload progress bar (percent complete + elapsed/remaining time),
requested directly against the prototype and prototyped there against invented `progress`/
`runtimeMin` fields. `ExecutionPlanDto`/`WorkloadDto` have no such field today — adding one is a
backend contract change, which per `CLAUDE.md` §10 needs Architect sign-off, not something a
frontend-only pass should assume.

---

**Revised 15/09/2026** against the new authoritative `c4-diagram.pdf` and the rewritten
`backend-api/CLAUDE.md` §4 / `UIDesigner.md`. Web Application is now PRECISELY four page-level
components — `LoginPage`, `MonitorPage`, `UserRegisterPage`, `ContainerRegistryPage` — no separate
"create workload"/"workload detail"/"admin" pages. This supersedes the previous 5-page structure
(`LoginPage`, `DashboardPage`, `CreateWorkloadPage`, `WorkloadDetailPage`, `AdminPage`) documented
in the first pass of this file.

Scope: MVP only (CLAUDE.md §5) — US 1.1–1.3 (login/whitelist), US 2.1–2.4 (create/start workload),
US 3.1–3.3 (execution plan), US 5.1 (admin), SE.1 (own workloads only), U.1 (browser-accessible),
plus the new whitelist/registry flows from `contracts.md`.

## Screens

### 1. LoginPage (`/login`, also `/`)
- Unauthenticated entry point. Single "Log in with Google" call-to-action that triggers the
  Keycloak/OIDC redirect (US 1.2). No form fields — Keycloak's own hosted login page collects
  credentials, this app never sees a password.
- If the user is already authenticated, redirect straight to MonitorPage.
- Unchanged in structure from the first design pass — only its redirect target moved from `/` to
  `/monitor`.
- **New, above the page level**: once authenticated, `GET /api/me` can now return `403` (or, per an
  inconsistency in `contracts.md` — its endpoint table says `404` for the same case — so the app
  treats either as the same state) when the Google account is not yet whitelisted by an
  administrator. This is not a per-page concern — it gates the entire app shell (NavBar + all
  routes) behind one "pending approval" state, shown instead of the normal chrome. See "Data flow
  notes" below.

### 2. MonitorPage (`/monitor`)
The merged page. Everything that used to be DashboardPage + CreateWorkloadPage +
WorkloadDetailPage + AdminPage now lives here, gated by role where relevant:

- **Personal/cross-user workload list** (was DashboardPage): `GET /api/workloads`. For a normal
  user this is their own workloads (SE.1, server-filtered); per `contracts.md`'s endpoint table,
  an administrator receives *all* users' workloads from the same endpoint — so this list doubles
  as the admin's cross-user view without a separate fetch. Empty state, loading state, error state
  unchanged from the original `WorkloadList`/`WorkloadCard` design.
- **"New workload" popup** (was CreateWorkloadPage): a "Ny workload"-button opens the existing
  `WorkloadForm` inside a simple modal dialog instead of navigating to a dedicated route. Same
  fields, same client-side validation, same `POST /api/workloads` call — only the presentation
  (modal vs. full page) changes. On successful submit, the modal closes and the list refetches; the
  newly created workload can then be selected to see its plan.
- **Execution plan / detail view** (was WorkloadDetailPage): selecting a workload card (instead of
  navigating to `/workloads/:id`) shows a detail panel inline below the list — `WorkloadDto` fields,
  `GET /api/workloads/{id}/execution-plan`, the runtime/price explanation (US 3.1–3.3), and the
  "Start workload" action (US 2.4, `POST /api/workloads/{id}/start`) when the workload's status is
  startable. Only one workload's detail is expanded at a time; selecting another swaps the panel,
  selecting the same one again collapses it.
- **Admin cross-user environment status** (was AdminPage, US 5.1): visible only when the
  authenticated user's Keycloak token carries the `administrator` realm role. Rendered as an
  additional section on the same page (not a separate route) using the existing
  `AdminEnvironmentPanel`, fed by `GET /api/admin/execution-environment`. This is deliberately kept
  alongside (not instead of) the workload list above: the list (all workloads, any status) and this
  panel (active workloads only, with per-workload owner email and aggregate vCPU/RAM allocation)
  answer different questions and `contracts.md`'s `WorkloadDto` has no owner field, so the
  environment panel remains the only place an admin sees *who* owns an active workload.
- Data source note: every request is REST; status changes are pushed to the list and the detail
  panel over the workload updates hub (SignalR, see "Data flow notes").

### 3. UserRegisterPage (`/users`, admin-only)
- New page (US 1.1, 1.3). Two parts:
  - A small form: one email `Input` + submit `Button`, calling
    `POST /api/admin/whitelist` (`{ "email": "string" }`).
  - A list of currently-whitelisted emails (`GET /api/admin/whitelist` →
    `WhitelistedEmailDto[]`), each row showing the email and a "Fjern" (remove) `Button` calling
    `DELETE /api/admin/whitelist/{email}`.
- `contracts.md` does not publish a response body shape for the `POST` call, so the add-flow
  refetches the list afterwards rather than trusting an assumed response shape — flagged as an open
  contract gap rather than guessed.
- Route/nav visibility gated the same way `AdminPage` was: `AdminRoute` client-side gate, real
  enforcement is `[Authorize(Roles = "administrator")]` server-side.

### 4. ContainerRegistryPage (`/registry`)
- New page. Lists uploaded Docker images: `GET /api/registry/images` → `RegistryImageDto[]`
  (`{ repository, tags[] }`). Read-only list, one row per repository with its tags.
- **Access-control assumption** (flagged, since neither `contracts.md` nor CLAUDE.md states this
  explicitly): reachable by *any* authenticated user, not only administrators — nothing in
  `contracts.md` marks `GET /api/registry/images` as an admin endpoint (unlike the `/api/admin/*`
  prefix used consistently for admin-only routes), and pushing an image is not role-restricted
  elsewhere either. NavBar therefore links to it for every authenticated user.

## Atomic Design breakdown

**Atoms** (`src/components/atoms/`) — unchanged: `Button`, `Input`, `Select`, `StatusPill`.

**Molecules** (`src/components/molecules/`)
- `FormField`, `ExecutionWindowRow` — unchanged.
- `WorkloadCard` — changed from a `Link` to `/workloads/:id` into a selectable list item
  (`onSelect`/`isSelected` props) now that there is no standalone detail route.
- `Modal` — **new**. A minimal backdrop + dialog built from plain React/CSS (no new dependency),
  used by MonitorPage's "new workload" popup. Closes on backdrop click, close-button click, or Esc.
- `NavBar` — links to MonitorPage, ContainerRegistryPage (all authenticated users) and, for admins
  only, UserRegisterPage.
- `WhitelistEntryRow` — **new**. One whitelisted email + its remove button, used by
  UserRegisterPage.
- `RegistryImageRow` — **new**. One repository + its tag list, used by ContainerRegistryPage.

**Organisms** (`src/components/organisms/`)
- `WorkloadForm`, `ExecutionPlanPanel`, `WorkloadList`, `AdminEnvironmentPanel` — unchanged in
  behavior; `WorkloadList` now also forwards selection state to `WorkloadCard`.
- `WorkloadDetailPanel` — **new**. The former `WorkloadDetailPage` body (fields, plan, start
  action), now a panel embedded in MonitorPage instead of a page keyed off a route param.
- `PendingApprovalNotice` — **new**. The "your account is pending administrator approval" message
  shown by the app shell (not a page — see below) when `GET /api/me` denies access.
- `WhitelistPanel` — **new**. Composes the whitelist form + `WhitelistEntryRow` list for
  UserRegisterPage.
- `RegistryImageList` — **new**. Composes `RegistryImageRow`s for ContainerRegistryPage, plus
  loading/error/empty states matching `WorkloadList`'s pattern.

**Pages** (`src/pages/`)
- `LoginPage`, `MonitorPage`, `UserRegisterPage`, `ContainerRegistryPage` — exactly the four named
  in CLAUDE.md §4 / `c4-diagram.pdf`. `DashboardPage`, `CreateWorkloadPage`, `WorkloadDetailPage`,
  `AdminPage` are deleted; their content and hooks were folded into `MonitorPage` as described
  above, not duplicated.

## Data flow notes

- Requests are REST. Status changes are pushed over SignalR (KA-09, `@microsoft/signalr`):
  - `AuthGate` (`App.tsx`) opens one connection to `${VITE_API_BASE_URL}/hubs/workloads` once the
    user is signed in and whitelisted, and closes it on logout (`api/workloadUpdates.ts`). The
    Keycloak token is read at every (re)connect and sent as the `access_token` query parameter; no
    cookies (`withCredentials: false`).
  - The server calls `WorkloadUpdated` with a `Workload` shaped like `GET /api/workloads/{id}`: the
    user's own workloads only, every user's for an administrator. The client invokes no hub methods.
  - Components subscribe through `useWorkloadUpdates`. `useWorkloads` replaces the pushed workload in
    the list, or puts it first if it's new; `useWorkload` applies a push for its id, and
    `WorkloadDetailPanel` then refetches that workload's plans (they change on overrun and completion).
    A push without `userEmail` (the owner's copy) keeps the owner email already shown.
  - A push that arrives while a GET is in flight is applied on top of that GET's result, so an older
    response can't overwrite it.
  - Pushes missed while disconnected are not replayed, so these hooks refetch each time the
    connection goes live, the first time included. A lost or failed connection is retried forever
    (after 0 s, 2 s, 10 s, then every 30 s), with a fresh token each time; this also covers the hub
    closing the connection when the token expires.
  - While the connection is down, the list and the detail panel of an active workload (with its
    plans) fall back to polling every 30 s. The progress bar redraws every 30 s either way.
- Auth token lifecycle is owned by the Keycloak adapter (`keycloak-js`), unchanged from the first
  pass.
- **New app-shell-level gate**: after Keycloak authentication succeeds, the app calls `GET /api/me`
  once (not per-page). Three outcomes: success → render NavBar + the routed page as normal;
  `403`/`404` (not-yet-whitelisted, see LoginPage note above) → render only `PendingApprovalNotice`,
  no NavBar, regardless of which route was requested; any other error → a plain error message. This
  lives above the router (in `App.tsx`), not inside any of the four pages, since it applies
  uniformly to all of them and isn't itself a fifth page/route.
