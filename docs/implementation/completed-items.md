# Completed items

Items that were listed in `docs/implementation/deferred-items.md` and have since been delivered.

**How an item moves here:** when an implementation delivers a deferred item, remove its row from
`deferred-items.md` and add it below with its original `D-xx` ID, the spec that delivered it and the date.

| ID | Item | Source spec | Completed in | Date |
|---|---|---|---|---|
| D-10 | Route-level code splitting (`React.lazy` per screen; main 161 KB gzip) | 02_01 verification | 03_01 | 2026-10-11 |
| D-11 | App shell, nav rail, top bar (routes + `ErrorBoundary` delivered in 03_01) | 02_01 out of scope | 03_02 | 2026-10-11 |
| D-07 | SignalR `accessTokenFactory` | 02_01 and 02_02 out of scope | 04_01 | 2026-10-12 |
| D-15 | Offline banner copy "Refreshing every 30 seconds until the connection returns." (30 s polling fallback) | 03_02 decision | 04_01 | 2026-10-12 |
| D-01 | `useCurrentUser()` in `src/shared/hooks/useCurrentUser.ts` (`meKeys.current()`, generated `CurrentUserDto`) | 02_02 | 05_04 | 2026-10-19 |
| D-02 | `GET /api/v1/me` MSW handler | 02_02 | 05_04 | 2026-10-19 |
| D-03 | `useCurrentUser.test.tsx` (completes the 02.02 AC on roles) | 02_02 | 05_04 | 2026-10-19 |
| D-08 | Saved-draft sentence in the Session expired note | 02_02 decision | 05_04 | 2026-10-19 |
| D-25 | Closing incidents as duplicates (Close dialog with duplicate-target search) | 05_03 out of scope | 07_02 | 2026-10-21 |
| D-16 (CommentAdded part) | Real-time handler body for `CommentAdded` | 04_02 | 07_03 | 2026-10-21 |
| D-21 | Downloading attachments (anchor to the download route; real-API authentication tracked as D-40) | 05_02 out of scope | 07_04 | 2026-12-10 |
| D-22 | Attachments on comments | 05_02 out of scope | 07_04 | 2026-12-10 |
