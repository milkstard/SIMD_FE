# FE-07.01 · Incident detail data and header
Parent: FE-07 · Incident detail screen (docs/FRONTEND-SPECS.md) · Sub-spec 01 of 4

**Context:** The `/incidents/:number` route is a placeholder today. This slice builds the data layer and the page frame
(header, states, live watch) that the action, comment, history and attachment slices plug into.

**Requirements:**
- `useIncident(number)` (`features/incidents/`): `GET /incidents/{number}` via `incidentKeys.detail(number)`; exposes the
  `IncidentDetail` and its `ETag`/`rowVersion` (needed by 07_02). Realtime `IncidentUpdated` already patches this key (04_02), so no polling and no refetch on update.
- `IncidentDetailRoute` states: skeleton while loading, `404` → in-route not-found `EmptyState` (unknown, malformed or other-team numbers look the same), other errors → inline retry; `ErrorBoundary` stays per route.
- Header: INC number, title, application name, environment, `StatusBadge`, `SeverityChip`, priority when set, reporter, `TimeAgo` for created/updated (full date on hover), assignee and assigned team (read only here).
- SLA block (static): `resolveDueAt` and `ackDueAt` through `TimeAgo` plus a breached indicator (icon + text + colour) when `isSlaBreached`. No live timer or thresholds (FE-10).
- Description (sanitized HTML from the server, rendered safely) and steps to reproduce when present; source `Webhook` shown as a label; `duplicateOf` link and `closeReason` shown when set.
- Page body is a tab container (Comments, History, Attachments) with placeholder panels that 07_03 and 07_04 fill; the tab is keyboard operable.
- `useWatchIncident(incident.id)` mounted once the incident is loaded (`WatchIncident` on mount, `UnwatchIncident` on unmount).
- Announce through the layout's `aria-live` region when the open incident is Critical and newly arrives (status `New`) via a live update, not on every render.

**Acceptance Criteria:**
- [ ] `/incidents/INC-1042` renders the header and body from `GET /incidents/INC-1042`
- [ ] Unknown number shows the not-found state; a 500 shows an inline retry that refetches
- [ ] Unmounting the page sends `UnwatchIncident` (parent FE-04 criterion, from the detail side)
- [ ] An `IncidentUpdated` event for the open incident updates the header in place, with no request
- [ ] Status, severity and the SLA-breached flag always use icon + text + colour
- [ ] Description HTML cannot execute script (sanitised/rendered without `dangerouslySetInnerHTML` of raw input)

**Dependencies:** FE-04 (04_02, 04_03), FE-06 (06_01, 06_03 for the list link), BE-07; shared `StatusBadge`, `SeverityChip`, `TimeAgo`

**Files to touch:**
- `src/features/incidents/useIncident.ts`
- `src/features/incidents/IncidentHeader.tsx`, `IncidentSla.tsx`, `IncidentBody.tsx`, `IncidentTabs.tsx`
- `src/features/incidents/IncidentDetailRoute.tsx` (replace the placeholder)
- `src/api/keys.ts` (only if a key is missing)
- `src/test/msw/handlers` (`GET /incidents/{number}` with `ETag`)

**Tests:**
- Hook: success, 404, 500 and retry (MSW); `rowVersion`/ETag exposed
- Route: skeleton, header content, not-found, inline retry
- Realtime: `IncidentUpdated` patch updates the header with no extra request
- Watch: `WatchIncident` on load and `UnwatchIncident` on unmount (fake connection)
- A11y: tabs by role, badges expose text; hostile description markup is inert
- Critical-arrival announcement fires once

**Out of scope:**
- Status actions, assignment (07_02); comments, history (07_03); attachments (07_04)
- Live SLA countdown and thresholds (FE-10)
- Editing the incident (title, severity, etc.), rich-text editing (D-17)
