# Design Notes — Web Application (UIDesigner output)

The revision entries below are the design's history, newest first, kept with their reasoning. The current
design is in "Screens (current)" further down. Gaps they flag that have been solved since: "Edit" no longer
leaves an orphaned `created` workload (the form estimates with `POST /api/workloads/estimate` and only
creates on "Confirm & start"), the Execution Controller pulls the image before it starts a container, and
the detail panel has a progress bar (`RunProgressBar`, from `firstRunningAtUtc`).

**Revised 10/11/2026 — access lifecycle (backlog item #38)**:

- A pending request's "Dismiss" is now "Reject": `DELETE /api/admin/access-requests/{email}` refuses the
  person for good, so they are not listed again, instead of only deleting the request.
- `GET /api/me`'s `403` carries a problem title saying why the account has no access ("Awaiting
  approval", "Access rejected", "Access revoked", "Email linked to another account" or "Email
  missing"). `useCurrentUser` exposes it as `deniedTitle`, and `PendingApprovalNotice` shows a heading
  and a short explanation per title, "Awaiting approval" without one and "No access" for an unknown one.

---

**Revised 03/11/2026 — the architects' decisions after the C4/sequence-diagram review**
(`backend-api/CLAUDE.md` §2's decision log):

- `LoginPage` has one button, "Sign in with Google"; the "Sign in with Keycloak" button and
  `LoginProvider` are gone, so login always goes to Google (`kc_idp_hint`).
- `WhitelistPanel` shows `AccessRequestsPanel` ("Pending requests") between the page header and the
  whitelist: the users who signed in without being whitelisted, oldest first, with "Approve" (whitelists
  the email) and "Dismiss" per row. Both lists are refetched after either action, and after "Add User",
  which also clears a matching request. It sits inside `WhitelistPanel`, not on the page above it, so
  the "Users" heading stays at the top.
- `WorkloadForm`'s "Confirm & start" is no longer disabled when the plan can't cover the runtime before
  the deadline. The warning and suggested deadline stay, and the button opens a "Deadline will not be
  met" `Modal` with the covered minutes, the suggested deadline, "Start anyway" and "Cancel"; a feasible
  plan starts without it. `Modal` now renders into `document.body` and Escape closes only the innermost
  open modal, so the dialog can open on top of "Create Workload". A modal moves focus into itself when
  it opens and gives it back when it closes.
- `WorkloadOutputPanel` shows "Download output" only once the workload is `completed` or `failed`, with
  a note before that; "Show logs" stays available while it runs.

---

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

**Revised 15/09/2026** against the then authoritative `c4-diagram.pdf` (deleted 27/10/2026) and the rewritten
`backend-api/CLAUDE.md` §4 / `UIDesigner.md`. Web Application is now PRECISELY four page-level
components — `LoginPage`, `MonitorPage`, `UserRegisterPage`, `ContainerRegistryPage` — no separate
"create workload"/"workload detail"/"admin" pages. This supersedes the previous 5-page structure
(`LoginPage`, `DashboardPage`, `CreateWorkloadPage`, `WorkloadDetailPage`, `AdminPage`) documented
in the first pass of this file.

Scope: MVP only (CLAUDE.md §5) — US 1.1–1.3 (login/whitelist), US 2.1–2.4 (create/start workload),
US 3.1–3.3 (execution plan), US 2.5 (admin), US 4.1–4.2 (status, output and logs), SE.1 (own workloads only), U.1 (browser-accessible),
plus the new whitelist/registry flows from `contracts.md`.

## Screens (current)

The four pages of CLAUDE.md §4 (Level 3), inside `AppShell` (labelled side nav, header, sign-out):

### 1. LoginPage (`/login`, also `/`)
- Unauthenticated entry point with one button, "Sign in with Google": Keycloak's Google identity
  provider, sent straight there with `idpHint`. Google is the only way to sign in, and this app never
  sees a password (US 1.2).
- An authenticated user is redirected to MonitorPage.
- Above the pages, `GET /api/me` gates the whole app: `403` (or `404`) means the account has no
  access, and only `PendingApprovalNotice` is shown, explaining why from the `403`'s problem title
  (see "Data flow notes").

### 2. MonitorPage (`/monitor`)
- **Workload table** (`WorkloadTable` on `DataTable`): `GET /api/workloads`, the user's own workloads
  (SE.1), every user's for an administrator (US 2.5), with search, status counts and "Cancel selected"
  (`POST /api/workloads/{id}/cancel`). The list is fetched whole and paged in the browser (see "Tables").
- **Create Workload** opens `WorkloadForm` in a `Modal`: fill in → "Estimate"
  (`POST /api/workloads/estimate`, nothing is saved) → review the plan in `ExecutionPlanPanel` →
  "Confirm & start" (`POST /api/workloads`, then `/start`), or "Edit" back to the form. A plan that can't
  cover the estimated runtime before the deadline shows a warning with a suggested deadline, and "Confirm
  & start" first asks in a "Deadline will not be met" dialog ("Start anyway" or "Cancel"). The form takes its
  vCPU/RAM limits from `GET /api/workloads/limits` and warns, without blocking, when the RAM is below
  `GET /api/workloads/memory-recommendation`.
- **Detail panel** (`WorkloadDetailPanel`), expanded under a row by clicking it: the plans
  (`GET /api/workloads/{id}/execution-plans`, `ExecutionPlanPanel`), progress (`RunProgressBar`), the
  deviation of a finished run (`RunDeviationCard`, `RunMemoryNote`) and the output zip and logs
  (`WorkloadOutputPanel`, US 4.2). The output can be downloaded once the workload is `completed` or
  `failed`; the logs also while it runs.
- **Execution environment** (`AdminEnvironmentPanel`, administrators only): active workloads with their
  owner and the allocated vCPU/RAM (`GET /api/admin/execution-environment`).

### 3. UserRegisterPage (`/users`, admin-only)
- `AccessRequestsPanel` ("Pending requests", inside `WhitelistPanel` above the whitelist): the users who
  signed in without being whitelisted (`GET /api/admin/access-requests`), oldest first, with their first
  and last attempt. "Approve" whitelists the email (`POST /api/admin/whitelist`, which also deletes the
  request); "Reject" refuses the email for good, so it is not listed again
  (`DELETE /api/admin/access-requests/{email}`). Both lists are refetched after either action.
- `WhitelistPanel`: under the heading "Active users", the whitelisted emails (`GET /api/admin/whitelist`)
  in a `DataTable`, an "Add User" modal (`POST /api/admin/whitelist`) and remove with an inline
  confirmation (`DELETE /api/admin/whitelist/{email}`). The API only stores the email: the name is derived
  from it, and the modal asks only for the email. Its discarded name and role fields, and the table's
  fixed "User" role and "Active" status columns, were removed on 30/10/2026.
- Client-side gate `AdminRoute`; enforced server-side by `[Authorize(Roles = "administrator")]`.

### 4. ContainerRegistryPage (`/registry`)
- Any authenticated user: their own images (`GET /api/registry/images`, every user's for an
  administrator) in `RegistryImageList`, deleting a repository (`DELETE /api/registry/images/{repository}`),
  and a "Register Image" modal that issues a registry credential (`POST /api/registry/credentials`) and
  shows the `docker login`/`tag`/`push` commands, with the password shown once (KA-04).

### Tables
- `DataTable` pages its rows, 25 per page, after sorting; the pages' search and filters are applied to
  the whole list first, and a change to them (`pageResetKey`) goes back to the first page. "Select all"
  selects every matching row, not only the shown page. A row renders again only when its own props
  change, so the callers keep `columns` and the callbacks stable (module level, `useMemo`, `useCallback`).

## Atomic Design breakdown

- **Atoms** (`src/components/atoms/`): `Button`, `Input`, `Select`, `StatusPill`, `CostPill`, `Logo`.
- **Molecules** (`src/components/molecules/`): `FormField`, `Modal`, `ExecutionWindowRow`,
  `RunProgressBar`, `RunDeviationCard`, `RunMemoryNote`.
- **Organisms** (`src/components/organisms/`): `AppShell`, `DataTable`, `WorkloadTable`,
  `WorkloadDetailPanel`, `WorkloadForm`, `DockerImagePicker`, `ExecutionPlanPanel`,
  `WorkloadOutputPanel`, `AdminEnvironmentPanel`, `PendingApprovalNotice`, `WhitelistPanel`,
  `AccessRequestsPanel`, `RegistryImageList`.
- **Pages** (`src/pages/`): `LoginPage`, `MonitorPage`, `UserRegisterPage`, `ContainerRegistryPage`.
- Data fetching lives in `src/hooks/` (one hook per API resource), the REST client and the SignalR
  connection in `src/api/`.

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
- **App-shell-level gate**: after Keycloak authentication succeeds, the app calls `GET /api/me`
  once (not per-page). Three outcomes: success → render `AppShell` + the routed page as normal;
  `403`/`404` (no access) → render only `PendingApprovalNotice`, which explains why from the `403`'s
  problem title ("Awaiting approval" when there is none),
  no `AppShell`, regardless of which route was requested; any other error → a plain error message. This
  lives above the router (in `App.tsx`), not inside any of the four pages, since it applies
  uniformly to all of them and isn't itself a fifth page/route.
