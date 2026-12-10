# Deferred items

Ledger of work that the specs in `docs/specs/` push to a later phase.

**Rules**
1. Before planning an implementation, read the relevant spec **and** this file.
2. While planning, add every newly found item that the spec explicitly schedules for a future phase.
3. Never defer anything mandatory for the spec being implemented. If it can't be built yet, list it under **Blocked** with
   its blocker and unblock steps.
4. When an implementation delivers an item here, remove it from this file and add it to
   `docs/implementation/completed-items.md`. IDs are never reused.

## Blocked (mandatory for the source spec, waiting on a dependency)

| ID | Item | Source | Blocker | Unblock steps |
|---|---|---|---|---|
| D-16 | Real-time handler body for `NotificationReceived` (`CommentAdded` delivered in 07_03) | 04_02 | Backend swagger lacks `NotificationDto` and the `/me/notifications` endpoints, so there is no generated payload type or cache shape | Backend adds them to `contracts/swagger.json`, run `npm run gen:api`, then fill the no-op body in `src/realtime/handlers.ts` (prepend to `notificationKeys` lists) per the 04_02 spec |
| D-37 | Reassign picker for other users (assign to a team member) | 07_02 out of scope | No users / team-members endpoint in the API contract | Backend adds a team-members endpoint (e.g. `GET /teams/{id}/members`) to the contract and swagger, run `npm run gen:api`, then add a picker to `AssigneeSection` that sends `assigneeId` through `useAssignIncident` |
| D-40 | Attachment downloads work against the real API (the FE anchor to `GET /attachments/{id}/download` is built) | 07_04 | The route accepts only `Authorization: Bearer` (the backend reads `?access_token=` on `/hubs` only, no cookie auth), so a browser navigation gets `401` | Backend lets `/attachments/{id}/download` accept a credential a plain navigation can carry, or adds an additive endpoint that returns the SAS URL as JSON (then change `AttachmentListItem` to use it); verify a Clean file downloads |

## Scheduled for a future phase

| ID | Item | Source | Target |
|---|---|---|---|
| D-04 | Configurable sign-in help and privacy links (service desk link, Privacy / Accessibility footer, environment label) | 02_01 out of scope | Later spec (config-driven links) |
| D-05 | UI behaviour for 403 / 409 / 429 / 500 (toasts, optimistic rollback, `Retry-After`) | 02_02 out of scope | The feature specs that use `apiRequest` (05_01 delivers it for the report form's create mutation, 07_02 for transitions and assignment) |
| D-06 | `useCan` role checks | 02_02 out of scope | Later feature specs (needs D-01) |
| D-09 | Colour-scheme toggle (the theme follows the system setting for now) | 02_01 plan | Later spec (kept deferred in 03_01; Zustand UI state) |
| D-12 | Role-based route guards (e.g. Admin-only screens) | 02_01 out of scope | FE-13 |
| D-13 | Not-found page for unknown URLs and `404` API responses (until then the root `ErrorBoundary` shows "Page not found") | 03_01 out of scope | Later feature spec |
| D-14 | ⌘K search / command palette in the top bar | 03_02 decision | Later spec |
| D-17 | Rich-text editing for report description / steps (plain multi-line inputs in 05_01) | 05_01 out of scope | Later spec |
| D-18 | Playwright E2E for the full report → close lifecycle (also: a second context's `IncidentUpdated` reaches the incident grid, from 06_03) | 05_01 out of scope | Cross-cutting E2E spec |
| D-19 | Upgrade `react-router-dom` to v7 (npm audit: moderate advisories GHSA-wrjc-x8rr-h8h6, GHSA-337j-9hxr-rhxg; not reachable in this client-only SPA, in-app paths use a fixed prefix) | 05_01 security review | Dedicated upgrade task |
| D-20 | Polling or live refresh of attachment scan status after upload | 05_02 out of scope | Later spec |
| D-23 | Auto-selecting or merging into a suggested duplicate | 05_03 out of scope | Later spec |
| D-24 | Highlighting matched text in duplicate hints | 05_03 out of scope | Later spec |
| D-26 | Syncing report drafts across devices or tabs | 05_04 out of scope | Later spec |
| D-27 | Restoring uploaded attachments from a saved draft | 05_04 out of scope | Later spec |
| D-28 | Multiple concurrent report drafts per user | 05_04 out of scope | Later spec |
| D-29 | A true "SLA at risk" server filter (the API offers `slaBreached` only) | 06_01 / 06_02 out of scope | Needs a backend change, then a later spec |
| D-30 | Opening an incident from a list row beyond the number link | 06_01 out of scope | FE-07 (incident detail) |
| D-31 | User-defined or persisted saved views | 06_02 out of scope | Later spec |
| D-32 | Date-range and reporter filters on the incident list | 06_02 out of scope | Later spec |
| D-33 | Session teardown on sign-out / account switch: reset `useIncidentFilterStore`, call `queryClient.clear()` (drops the `/me` cache, `staleTime: Infinity`) and clear the per-user report drafts | 06_02 / 05_04 security and code review | User menu / sign-out spec (not yet written; no FE-NN covers logout, FE-03 has only the avatar) |
| D-34 | Bulk actions and row selection on the incident list | 06_03 out of scope | Later spec |
| D-35 | Column resizing/ordering and persisting it | 06_03 out of scope | Later spec |
| D-36 | CSV export of the incident list | 06_03 out of scope | FE-14 |
| D-38 | Editing and deleting comments | 07_03 out of scope | Later spec |
| D-39 | @mention autocomplete in the comment box | 07_03 out of scope | Later spec (needs a team-members endpoint, see D-37) |
| D-41 | Adding attachments to an existing incident after the report | 07_04 out of scope | Needs a contract change, then a later spec |
| D-42 | Image preview or inline viewing of attachments | 07_04 out of scope | Later spec |
| D-43 | KPI deltas on the dashboard tiles (the API has no comparison data) | 08_01 out of scope | Needs a contract change, then a later spec |
| D-44 | MTTA / MTTR trend chart | 08_01 out of scope | FE-12 |
| D-45 | `since` duration on status tiles and click-through to the filtered incident list | 08_02 out of scope | FE-11 |
| D-46 | 30-day uptime bars on status tiles (the API has no history) | 08_02 out of scope | Needs a backend change, then a later spec |
| D-47 | Open incidents by application and severity (`openByApplication`; not asked for by FE-08) | 08_03 out of scope | Later spec (none written) |
| D-48 | Live SLA countdown and amber/red timing states on the breach list | 08_04 out of scope | FE-10 |
| D-49 | Virtualized grid, filtering and sorting controls on the breach list | 08_04 out of scope | Later spec |
