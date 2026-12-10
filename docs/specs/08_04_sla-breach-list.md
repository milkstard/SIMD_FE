# FE-08.04 · SLA breach list
Parent: FE-08 · Monitoring dashboard (docs/FRONTEND-SPECS.md) · Sub-spec 04 of 4

**Context:** The summary only has a breach count, so the rows come from the incident list endpoint (agreed exception
to the parent's "summary and app-status only" rule). No count or chart is derived from these rows.

**Requirements:**
- `SlaBreachList`: table of currently breached open incidents from `GET /incidents?slaBreached=true` with `status` = New, Triaged, InProgress, OnHold, Reopened and `sort=severity`.
- Columns: INC number (mono, linked to the detail page), title, application, `SeverityChip`, `StatusBadge`, assignee, resolve due time.
- Cursor paging with "Load 25 more"; no totals.
- Query key under `incidentKeys.lists()` so `IncidentUpdated` patches rows in place; `DashboardChanged` also invalidates this list, so newly breached and resolved incidents appear and disappear.
- States: skeletons, `EmptyState` ("No breached incidents"), inline retry. The table scrolls inside its own box on narrow screens.

**Acceptance Criteria:**
- [ ] The list shows only breached, open incidents as returned by the server
- [ ] It stays usable with the last data when SignalR disconnects (30 s fallback)

**Dependencies:** FE-08.01, FE-04, BE-07, BE-12

**Files to touch:**
- `src/features/dashboard/SlaBreachList.tsx`, `useSlaBreaches.ts`, `DashboardRoute.tsx` (do not import from `features/incidents`)
- `src/api/keys.ts` (`incidentKeys.slaBreaches()`), `src/realtime/handlers.ts` (invalidate on `DashboardChanged`)
- `src/test/msw/incidents.ts` (honour `slaBreached` and repeated `status`)

**Tests:**
- The request carries `slaBreached=true`, the five statuses and `sort=severity`
- Rows link to `/incidents/{number}`; severity and status show words
- Load more follows `nextCursor`; empty and error states
- `IncidentUpdated` patches a row; `DashboardChanged` refetches the list

**Out of scope:**
- Live countdown and amber/red timing states (FE-10)
- Virtualized grid, filtering and sorting controls
