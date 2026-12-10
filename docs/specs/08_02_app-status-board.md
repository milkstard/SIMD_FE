# FE-08.02 · Application status board
Parent: FE-08 · Monitoring dashboard (docs/FRONTEND-SPECS.md) · Sub-spec 02 of 4

**Context:** Shows the health of each application, using `useAppStatus()` from 08.01. The `AppStatusChanged` handler
(FE-04.02) already replaces the matching item in the cached list.

**Requirements:**
- `AppStatusBoard`: grid of tiles from `GET /dashboard/app-status`, in the server's order (by name): application name, code, status (glyph + word + colour) and open incident count.
- Status is rendered as the server derives it (Operational, Degraded, Outage); the client never computes it.
- Tiles update in place on `AppStatusChanged`, with no pulsing or sliding.
- States: skeletons while loading, `EmptyState` when there are no applications, inline retry.

**Acceptance Criteria:**
- [ ] An `AppStatusChanged` event updates the relevant tile without a full dashboard refetch

**Dependencies:** FE-08.01, FE-04, BE-11

**Files to touch:**
- `src/features/dashboard/AppStatusBoard.tsx`, `AppStatusTile.tsx`, `DashboardRoute.tsx`
- `src/shared/AppStatusLabel.tsx` (glyph + word, theme status tokens)
- `src/types/` (`AppStatus` union, if not already there)

**Tests:**
- Each status renders its word and glyph; tile shows name, code and open count
- A fake `AppStatusChanged` changes only that tile, and no new summary or app-status request is made
- Loading, empty and error states

**Out of scope:**
- `since` duration and click-through to the filtered incident list (FE-11)
- 30-day uptime bars (the API has no history)
