# FE-07.02 · Status actions and assignment
Parent: FE-07 · Incident detail screen (docs/FRONTEND-SPECS.md) · Sub-spec 02 of 4

**Context:** Responders work an incident by moving it through the workflow and assigning it. Builds on the detail page
and `useIncident` from 07_01. The server is the authority; the UI only shows what `allowedTransitions` offers.

**Requirements:**
- `StatusActions`: one button per entry in `IncidentDetail.allowedTransitions` (nothing for an empty list, no client-side role logic beyond that; `types/workflow.ts` `nextStatuses` is not used to invent buttons).
- Confirm dialog (MUI) per transition, with focus trap and keyboard use. Inputs follow the API contract, which wins over the parent spec's "optional note":
  - `note` required for `Resolved` and `Reopened`, optional otherwise;
  - `Closed` asks for `closeReason` (`Fixed`, `Duplicate`, `Invalid`, `CannotReproduce`); `Duplicate` also requires a `duplicateOfId`, chosen via an incident search by number/title in the same application's visible incidents (closes D-25);
  - the server restricts which `closeReason` is valid from `New` (Duplicate/Invalid); the dialog offers only what the current status allows.
- `useTransitionIncident`: `POST /incidents/{id}/transitions` with `If-Match: "<rowVersion>"`; **optimistic**: update status/`allowedTransitions` in the detail cache and in cached list rows in `onMutate`, roll back in `onError`, settle with the server `IncidentDetail` (new `rowVersion`).
- Errors: `409` → rollback, toast "Updated by someone else", refetch the incident; `403` → rollback, toast, refetch (buttons recompute from the fresh `allowedTransitions`); `422` → map `errors` (`note`, `closeReason`, `duplicateOfId`) into the dialog's fields; `428`/`400`/other → generic toast (`traceId` on 500). Double-click on confirm sends one request.
- Assignee section: current assignee/team; **"Assign to me"** (uses `useCurrentUser().id`) and **"Unassign"**, shown only when `canAssign` is true. `useAssignIncident`: `POST /incidents/{id}/assignment` with `If-Match`, body replaces both fields so the current `teamId` is preserved; optimistic with rollback; `409`, `403`, `422` handled as above.
- The reassign picker for other users is **Blocked** (no users/team-members endpoint in the API contract). Log it in `deferred-items.md` as Blocked with its unblock steps.

**Acceptance Criteria:**
- [ ] A user with no allowed transitions sees no action buttons; a forced `403` shows a toast and the page keeps working
- [ ] The optimistic status change is visible immediately and rolls back visibly on `409`, after which the incident refetches to the server's state
- [ ] Resolve/Reopen cannot be confirmed without a note; Close requires a reason and, for Duplicate, a target incident
- [ ] `If-Match` carries the incident's `rowVersion` on every transition and assignment
- [ ] "Assign to me" and "Unassign" appear only when `canAssign`; the team is preserved
- [ ] Double-clicking confirm results in one request

**Dependencies:** FE-07.01; FE-02 (`useCurrentUser`); `shared/toast`; BE-07, BE-08

**Files to touch:**
- `src/features/incidents/StatusActions.tsx`, `TransitionDialog.tsx`, `transition.schema.ts`, `DuplicateTargetField.tsx`
- `src/features/incidents/useTransitionIncident.ts`, `useAssignIncident.ts`
- `src/features/incidents/AssigneeSection.tsx`
- `src/test/msw/handlers` (transition and assignment, incl. `409`/`403`/`422` variants)
- `docs/implementation/deferred-items.md` (new Blocked row: assignee picker; D-25 moves to completed on delivery)

**Tests:**
- `StatusActions` per `allowedTransitions` (none, Responder set, Reporter set)
- Dialog validation per transition (note, closeReason, duplicate target) and focus/keyboard behaviour
- Hook: optimistic apply, rollback + toast + refetch on `409`, `403` handling, `422` field mapping, header values (`If-Match`)
- Assignment: assign to me, unassign, hidden without `canAssign`, rollback on `409`
- Double-submit guard

**Out of scope:**
- Reassign picker for other users (Blocked)
- Editing incident fields (`PATCH`), severity change with reason
- Bulk transitions (D-34)
