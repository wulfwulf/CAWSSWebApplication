# UI-funktionalitet til gennemgang — fundet ved MVP-gap-analyse (22/09/2026)

Ikke en aktiv arbejdsliste — dokumenteret her på samme måde som `backend-api/docs/architecture/backlog.md`,
så disse punkter ikke går tabt, men afventer human-arkitekternes prioritering (CLAUDE.md §10 punkt 8:
scope er alene arkitekternes beslutning). Fundet under en kodebaseret MVP-gap-analyse (ikke kun
`design-notes.md`s beskrevne hensigt) — hvert punkt er verificeret direkte i `src/`.

## 1. [LUKKET 22/09/2026] `AdminEnvironmentPanel` er bygget, men aldrig koblet til noget (US 5.1)

`design-notes.md` §MonitorPage beskriver eksplicit en "Admin cross-user environment status"-sektion
drevet af `GET /api/admin/execution-environment`, og `apiClient.getAdminExecutionEnvironment()`
(`src/api/client.ts`) fandtes allerede, men ingen `AdminEnvironmentPanel`-komponent eksisterede
(tidligere reviews antog fejlagtigt den lå ubrugt et sted — den var reelt aldrig bygget). Løst: ny
`AdminEnvironmentPanel`-organism + `useAdminExecutionEnvironment`-hook, komponeret ind i `MonitorPage`
som en ekstra sektion nedenunder workload-listen, kun for `isAdmin`. Hooken tager et `enabled`-flag
(samme mønster som `useCurrentUser`), så en almindelig bruger aldrig kalder admin-endpointet. Se
`AdminEnvironmentPanel.tsx`/`.test.tsx`, `useAdminExecutionEnvironment.ts`/`.test.tsx`.

## 2. [LUKKET 22/09/2026] `ContainerRegistryPage` mangler reel per-bruger credential-udstedelse (KA-04, frontend-halvdel)

"Register Image"-modalen viste kun statiske `docker push`-instruktioner mod en placeholder-hostname
(`registry.example.com`) — intet kald til backend-endpointet for at hente en rigtig registry-URL eller
et per-bruger password, selvom backend-halvdelen (`POST /api/registry/credentials`) allerede fandtes og
virkede. Løst: ny `useRegistryCredentials`-hook + `apiClient.rotateRegistryCredentials()` kalder
endpointet; modalen viser nu en "Generate credentials"-knap, der henter et rigtigt
(registryUrl, username, password)-sæt fra backend og bruger det i `docker login`/`tag`/`push`-
kommandoerne i stedet for placeholderen. Passwordet vises kun i selve responsen (ikke gemt i state
efter en refresh), med en tydelig "won't be shown again"-note, i tråd med CLAUDE.md §8/KA-04. Se
`useRegistryCredentials.ts`/`.test.tsx` og `ContainerRegistryPage.tsx`/`.test.tsx`.

## 3. Kosmetiske placeholder-felter uden data

Ingen af disse er forkert funktionalitet — de er permanente "—"-streger, der aldrig er koblet til rigtige
data:
- `WorkloadDetailPanel.tsx` — "Est. Price"-feltet (duplikat af værdien, der allerede vises i
  `ExecutionPlanPanel` nedenunder, men efterladt tomt her) og "Scheduled"-feltet.
- `MonitorPage.tsx` — "Next cost recalculation: —" og "Total est. cost today: —".
- `ContainerRegistryPage.tsx` — opsummeringsstatistik ("Valid/Validating/Invalid/Total size: —").

**Forslag**: enten fjern felterne (hvis de ikke er del af MVP-scope) eller kobl dem til rigtige data —
arkitektbeslutning, ikke noget en agent bør fjerne/tilføje på egen hånd (CLAUDE.md §10 punkt 8).

## 4. US 3.3 ("forklar" køretid) er tyndt i UI'et, fordi backend kun leverer én linje

Backend returnerer i dag kun `StatusText` ("Estimated via {method} ({N} historical samples)") — ingen
struktureret breakdown (fx hvilken rate/median/formel der indgik). `ExecutionPlanPanel` viser denne linje
pænt, men kan naturligvis ikke vise mere, end backend leverer. Hænger sammen med
`backend-api/docs/architecture/backlog.md` — nævnes her, fordi det er en UI-synlig konsekvens, selvom
roden er et backend-spørgsmål (skal Estimatoren/Scheduler-komponenten udvide `ExecutionPlanDto` med en
struktureret forklaring? — CLAUDE.md §10 punkt 2 kræver arkitektgodkendelse for at røre Estimator/
Scheduler-outputtets form).

## Ikke inkluderet her

Ting der er reelt implementeret og fungerer korrekt er udeladt — se den fulde MVP-gap-analyse fra
22/09/2026 (samtalehistorik) for den positive liste (login, workload-oprettelse, execution-plan-visning,
rollebaseret adgang, osv.).
