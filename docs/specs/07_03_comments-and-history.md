# FE-07.03 · Comments and history tabs
Parent: FE-07 · Incident detail screen (docs/FRONTEND-SPECS.md) · Sub-spec 03 of 4

**Context:** The Comments and History tabs of the detail page (frames from 07_01). Comments arrive live, so this slice
also delivers the `CommentAdded` handler that D-16 has blocked.

**Requirements:**
- `useComments(incidentId)` (`useInfiniteQuery`, `GET /incidents/{id}/comments`, oldest first, cursor paging, "Load more") and `useHistory(incidentId)` (`GET /incidents/{id}/history`, newest first, cursor paging). Keys from `api/keys.ts` (`incidentKeys.comments`, `incidentKeys.history`).
- Comments tab: author (`UserAvatar`), `TimeAgo` + full date on hover, "edited" marker when `editedAt`, sanitized HTML body rendered safely, an **Internal** badge (icon + text + colour) on `isInternal` comments.
- Comment box: body (required, max 10,000), **internal toggle rendered only for Responder/TeamLead/Admin** (derived from `useCurrentUser().roles`, never trusted for security); `useAddComment` (`POST /incidents/{id}/comments`, `Idempotency-Key` per attempt, allowed on closed incidents); `422` mapped to the field, `403` on internal shown as a toast and the toggle reset, `413` generic toast. Comments are not optimistic: the list is updated from the `201` response (deduped by `id`).
- History tab: actor (or "System" for `null`), field, old → new value, note, `TimeAgo` + full date on hover. Empty states use `EmptyState`.
- `CommentAdded` handler body in `realtime/handlers.ts` (clears the blocked part of D-16 for comments only): append `comment` to `incidentKeys.comments(incidentId)` pages if that list is cached, dedupe by `comment.id`, bump `commentCount` in the detail and list caches (public comments only); a history refetch is invalidated.
- **Reporter safety:** a Reporter's view never renders a comment with `isInternal: true`, including when a patch or a `201` response delivers one; the render path filters it as defence in depth.
- Regenerate `src/api/generated/` if the swagger now has `CommentAddedEvent`; if not, the handler body stays Blocked and this is recorded in D-16.

**Acceptance Criteria:**
- [ ] A Reporter never sees an internal comment, even when one is pushed into the cache by a live event
- [ ] The internal toggle is absent for Reporters and present for responder roles
- [ ] A comment posted by another user appears live without refresh, exactly once (no duplicates from `201` plus event)
- [ ] History shows `TimeAgo` with the full date on hover and handles a system actor
- [ ] Paging loads further pages on demand for both tabs
- [ ] A comment can be added to a closed incident

**Dependencies:** FE-07.01; FE-04 (04_02); `useCurrentUser`; BE-07, BE-08; swagger entries for `CommentAddedEvent` (D-16)

**Files to touch:**
- `src/features/incidents/useComments.ts`, `useHistory.ts`, `useAddComment.ts`
- `src/features/incidents/CommentsTab.tsx`, `CommentItem.tsx`, `CommentBox.tsx`, `comment.schema.ts`, `HistoryTab.tsx`
- `src/realtime/handlers.ts` (`CommentAdded` body) and its test
- `src/api/keys.ts`; `src/test/msw/handlers` (comments, history)
- `docs/implementation/deferred-items.md` / `completed-items.md` (D-16 comments part)

**Tests:**
- Comments and history lists: paging, order, empty state, errors with inline retry
- Role matrix for the internal toggle and the Internal badge; Reporter filtering with a hostile cache patch
- `useAddComment`: success, `422` mapping, `403` internal, idempotency key per attempt, no duplicate with the live event
- `handlers.ts` `CommentAdded`: append, dedupe, `commentCount` bump, uncached list left alone
- HTML bodies rendered inertly

**Out of scope:**
- Comment attachments (07_04), editing or deleting comments, @mention autocomplete
- `NotificationReceived` handler (FE-09)
- Rich-text editor (D-17)
