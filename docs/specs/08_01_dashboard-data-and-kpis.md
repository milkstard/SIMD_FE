# FE-08.01 · Dashboard data and KPI strip
Parent: FE-08 · Monitoring dashboard (docs/FRONTEND-SPECS.md) · Sub-spec 01 of 4

**Context:** `/` is a "Coming soon" placeholder. This slice adds the dashboard data hooks, the page layout the other
sub-specs fill in, and the KPI strip. Real-time handlers (`DashboardChanged`, `AppStatusChanged`), the offline 30 s
fallback and `useDashboardSubscription()` already exist (FE-04).

**Requirements:**
- `useDashboardSummary(range)` (`'7d' | '30d'`, `dashboardKeys.summary(range)`) → `GET /dashboard/summary?range=`; `useAppStatus()` (`dashboardKeys.appStatus()`) → `GET /dashboard/app-status`. Types from `api/generated`.
- Dashboard data comes only from these two endpoints; nothing is aggregated on the client. (The one exception is the breach list rows, FE-08.04.)
- `KpiStrip`: Open (`openTotal`), Unassigned (`unassigned`), SLA breached (`slaBreached`), MTTR this week (`mttrMinutes`). It always reads `range=7d`.
- MTTR is formatted as a duration (`1h 42m`); `null` shows "No data". The SLA breached tile uses the alert tone only when above zero.
- Page: `title-page` "Monitor", sections in the design system order (KPIs, status board, severity chart and breach list, trend). `DashboardRoute` calls `useDashboardSubscription()`.
- States: skeletons while loading, inline retry when there is no data. A failed refetch keeps the cached values on screen.

**Acceptance Criteria:**
- [ ] No component recomputes aggregates from raw incident data; all KPI inputs trace back to the summary endpoint
- [ ] The dashboard stays usable (stale but present data) when SignalR disconnects, and refreshes every 30 s while offline

**Dependencies:** FE-04, BE-11

**Files to touch:**
- `src/features/dashboard/DashboardRoute.tsx`, `KpiStrip.tsx`, `KpiTile.tsx`, `useDashboardSummary.ts`, `useAppStatus.ts`, `formatDuration.ts`
- `src/shared/` for any inline-error piece that must be shared (never import from `features/incidents`)
- `src/test/msw/` (dashboard summary and app-status handlers and fixtures)

**Tests:**
- Four tiles show the fixture values; `mttrMinutes: null` shows "No data"; alert tone only when `slaBreached > 0`
- KPIs request `range=7d`; no request to `GET /incidents` is made by the KPI strip
- Loading skeletons; error with retry; a failed refetch keeps the previous values
- Offline: the summary is refetched after 30 s (fake timers); no polling while live
- `DashboardChanged` refetches the summary and the tiles update
- `JoinDashboard` on mount, `LeaveDashboard` on unmount

**Out of scope:**
- App status tiles (08.02), charts (08.03), breach list (08.04)
- KPI deltas (the API has no comparison data)
- MTTA / MTTR trend chart (FE-12)
