# FE-07.04 · Attachments tab and downloads
Parent: FE-07 · Incident detail screen (docs/FRONTEND-SPECS.md) · Sub-spec 04 of 4

**Context:** Files linked to an incident and to its comments. Downloads are only safe once the server scan marks a file
`Clean`. Delivers D-21 and D-22 using the dropzone and `ScanStatusBadge` from 05_02.

**Requirements:**
- Attachments tab lists `IncidentDetail.attachments` (report files, oldest first): file name, type, size, uploader, `TimeAgo` + full date on hover, `ScanStatusBadge` (icon + text + colour).
- Download action only when `scanStatus === 'Clean'`; for `Pending` it is disabled with an explanation; for `Infected` it is absent with a warning. Download uses `GET /attachments/{id}/download` through a direct anchor/navigation (the API answers `302` to a short-lived SAS URL), never buffered in memory; `404`/`409` surface a toast on click-through when reachable, otherwise the browser error is accepted.
- Scan status refreshes when the incident is refetched; no polling (D-20 stays deferred).
- Comments: `CommentBox` (07_03) gains attachments, reusing `AttachmentDropzone` and `useUploadAttachment` with `attachmentIds` (max 10) sent on `POST /comments`; comment items list their `attachments` with the same download rule. Attachments of internal comments render for responders only (the API already filters; no client logic assumes otherwise).
- Empty state when there are no attachments.
- Closes D-21 (downloads) and D-22 (attachments on comments); move both to `completed-items.md` on delivery.

**Acceptance Criteria:**
- [ ] The download link is absent or disabled until `scanStatus = Clean`
- [ ] An `Infected` file never offers a download and is clearly flagged
- [ ] Downloading triggers a direct navigation to `/api/v1/attachments/{id}/download` (no blob buffering)
- [ ] A comment can carry attachments and they appear on the comment and in `CommentAdded`
- [ ] Oversized or disallowed files in the comment box are rejected client-side before any request (rules from 05_02)

**Dependencies:** FE-07.01, FE-07.03; 05_02 (`AttachmentDropzone`, `useUploadAttachment`, `ScanStatusBadge`, `attachmentRules`); BE-06, BE-08

**Files to touch:**
- `src/features/incidents/AttachmentsTab.tsx`, `AttachmentListItem.tsx`, `downloadUrl.ts`
- `src/features/incidents/CommentBox.tsx`, `CommentItem.tsx` (attachments)
- shared upload pieces: move `AttachmentDropzone`, `useUploadAttachment`, `attachmentRules` from `features/report/` to `shared/` (a feature must not import another feature)
- `src/test/msw/handlers` (download redirect, scan states)
- `docs/implementation/deferred-items.md`, `completed-items.md`

**Tests:**
- List rendering for Pending, Clean and Infected; download control state per status
- Download link target/URL and absence of fetch/blob buffering
- Comment box with files: upload, `attachmentIds` sent, client-side rejection
- Responder vs Reporter view of an internal comment's attachments
- Existing report-form dropzone tests still pass after the move to `shared/`

**Out of scope:**
- Live scan-status updates (D-20)
- Adding attachments to an existing incident after the report (not in the contract)
- Image preview or inline viewing
