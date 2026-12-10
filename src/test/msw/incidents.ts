import { http, HttpResponse, type RequestHandler } from 'msw';
import { config } from '@/app/config';
import {
  currentUser,
  historyEntries,
  incidentComments,
  incidentDetail,
  listIncidents,
  pendingAttachment,
} from './fixtures';

const api = (path: string) => `*${config.apiBaseUrl}${path}`;
const CURSOR = /^offset:(\d+)$/;

export const problem = (status: number, title: string, extra: Record<string, unknown> = {}) =>
  HttpResponse.json(
    { title, status, ...extra },
    { status, headers: { 'content-type': 'application/problem+json' } },
  );

/**
 * `GET /incidents` over the fixture list: repeated status/severity, assigneeId (`me`, `unassigned`, id), applicationId, teamId, slaBreached and q filters,
 * cursor paging (`offset:N`) and the contract's 422s.
 */
const NEXT_ROW_VERSION = 'AAAAAAAAB+A=';
const NEXT_TRANSITIONS: Record<string, string[]> = {
  New: ['Triaged', 'Closed'],
  Triaged: ['InProgress', 'OnHold'],
  InProgress: ['Resolved', 'OnHold'],
  OnHold: ['InProgress'],
  Resolved: ['Closed', 'Reopened'],
  Reopened: ['InProgress'],
  Closed: [],
};

/** `If-Match` check shared by the write handlers: 428 when missing, 409 when it is not the fixture's rowVersion. */
function checkIfMatch(request: Request) {
  const ifMatch = request.headers.get('If-Match');
  if (!ifMatch) return problem(428, 'Precondition required');
  if (ifMatch !== `"${incidentDetail.rowVersion}"`) return problem(409, 'Stale');
  return null;
}

/** Offset-cursor paging shared by the comments and history handlers; 422 on a bad `limit` or `cursor` (contract §5). */
function pageOf<T>(request: Request, all: T[]) {
  const params = new URL(request.url).searchParams;
  const limit = Number(params.get('limit') ?? 25);
  if (!Number.isInteger(limit) || limit < 1 || limit > 100) return problem(422, 'Invalid limit');
  const cursor = params.get('cursor');
  const offset = cursor === null ? 0 : Number(CURSOR.exec(cursor)?.[1]);
  if (Number.isNaN(offset)) return problem(422, 'Invalid cursor');
  const next = offset + limit;
  return HttpResponse.json({
    items: all.slice(offset, next),
    nextCursor: next < all.length ? `offset:${next}` : null,
    totalCount: null,
  });
}

export const incidentHandlers: RequestHandler[] = [
  http.get(api('/incidents/:id/comments'), ({ request, params }) =>
    params.id === incidentDetail.id
      ? pageOf(request, incidentComments)
      : problem(404, 'Incident not found'),
  ),
  http.get(api('/incidents/:id/history'), ({ request, params }) =>
    params.id === incidentDetail.id
      ? pageOf(request, historyEntries)
      : problem(404, 'Incident not found'),
  ),
  http.post(api('/incidents/:id/comments'), async ({ request, params }) => {
    if (params.id !== incidentDetail.id) return problem(404, 'Incident not found');
    const body = (await request.json()) as {
      body?: string;
      isInternal?: boolean;
      attachmentIds?: string[];
    };
    if (!body.body?.trim())
      return problem(422, 'Validation failed', { errors: { body: ['Body is required.'] } });
    if ((body.attachmentIds?.length ?? 0) > 10)
      return problem(422, 'Validation failed', {
        errors: { attachmentIds: ['Attach at most 10 files.'] },
      });
    return HttpResponse.json(
      {
        id: crypto.randomUUID(),
        incidentId: incidentDetail.id,
        author: {
          id: currentUser.id,
          displayName: currentUser.displayName,
          email: currentUser.email,
        },
        body: `<p>${body.body}</p>`,
        isInternal: body.isInternal === true,
        attachments: (body.attachmentIds ?? []).map((id) => ({ ...pendingAttachment, id })),
        createdAt: '2026-10-18T11:00:00Z',
        editedAt: null,
      },
      { status: 201 },
    );
  }),
  http.post(api('/incidents/:id/transitions'), async ({ request, params }) => {
    if (params.id !== incidentDetail.id) return problem(404, 'Incident not found');
    const stale = checkIfMatch(request);
    if (stale) return stale;
    const body = (await request.json()) as { to?: string };
    if (!body.to) return problem(422, 'to is required');
    return HttpResponse.json(
      {
        ...incidentDetail,
        status: body.to,
        rowVersion: NEXT_ROW_VERSION,
        allowedTransitions: NEXT_TRANSITIONS[body.to] ?? [],
      },
      { headers: { ETag: `"${NEXT_ROW_VERSION}"` } },
    );
  }),
  http.post(api('/incidents/:id/assignment'), async ({ request, params }) => {
    if (params.id !== incidentDetail.id) return problem(404, 'Incident not found');
    const stale = checkIfMatch(request);
    if (stale) return stale;
    const body = (await request.json()) as { assigneeId?: string | null; teamId?: string | null };
    const assignee =
      body.assigneeId === currentUser.id
        ? { id: currentUser.id, displayName: currentUser.displayName, email: currentUser.email }
        : null;
    const assignedTeam = body.teamId ? incidentDetail.assignedTeam : null;
    return HttpResponse.json(
      { ...incidentDetail, assignee, assignedTeam, rowVersion: NEXT_ROW_VERSION },
      { headers: { ETag: `"${NEXT_ROW_VERSION}"` } },
    );
  }),
  // `GET /incidents/similar` is registered before this list, so it wins over the `:number` pattern.
  http.get(api('/incidents/:number'), ({ params }) =>
    params.number === incidentDetail.number
      ? HttpResponse.json(incidentDetail, { headers: { ETag: `"${incidentDetail.rowVersion}"` } })
      : problem(404, 'Incident not found'),
  ),
  http.get(api('/incidents'), ({ request }) => {
    const params = new URL(request.url).searchParams;

    const limit = Number(params.get('limit') ?? 25);
    if (!Number.isInteger(limit) || limit < 1 || limit > 100) return problem(422, 'Invalid limit');
    if ((params.get('q') ?? '').length > 200) return problem(422, 'Invalid q');

    const cursor = params.get('cursor');
    const offset = cursor === null ? 0 : Number(CURSOR.exec(cursor)?.[1]);
    if (Number.isNaN(offset)) return problem(422, 'Invalid cursor');

    const statuses = params.getAll('status');
    const severities = params.getAll('severity');
    const q = params.get('q')?.toLowerCase();
    const assigneeId = params.get('assigneeId');
    const applicationId = params.get('applicationId');
    const teamId = params.get('teamId');
    const matches = listIncidents.filter(
      (incident) =>
        (statuses.length === 0 || statuses.includes(incident.status ?? '')) &&
        (severities.length === 0 || severities.includes(incident.severity ?? '')) &&
        (params.get('slaBreached') !== 'true' || incident.isSlaBreached) &&
        (assigneeId === null ||
          (assigneeId === 'unassigned' && !incident.assignee) ||
          (assigneeId === 'me' && incident.assignee?.id === currentUser.id) ||
          incident.assignee?.id === assigneeId) &&
        (applicationId === null || incident.application?.id === applicationId) &&
        (teamId === null || incident.assignedTeam?.id === teamId) &&
        (!q || incident.title?.toLowerCase().includes(q)),
    );

    const items = matches.slice(offset, offset + limit);
    const next = offset + limit;
    return HttpResponse.json({
      items,
      nextCursor: next < matches.length ? `offset:${next}` : null,
      totalCount: null,
    });
  }),
];
