import { http, HttpResponse, type RequestHandler } from 'msw';
import { config } from '@/app/config';
import { incidentHandlers } from './incidents';
import {
  appStatusItems,
  catalogApp,
  checkoutApp,
  cleanAttachment,
  createdIncident,
  currentUser,
  dashboardSummary,
  dashboardSummary30d,
  infectedAttachment,
  pendingAttachment,
} from './fixtures';

// Wildcard origin: this module also loads in the node test environment, where `window` is undefined.
const api = (path: string) => `*${config.apiBaseUrl}${path}`;

// Shared default handlers.
export const handlers: RequestHandler[] = [
  http.get(api('/me'), () => HttpResponse.json(currentUser)),
  http.get(api('/applications'), () =>
    HttpResponse.json({ items: [checkoutApp, catalogApp], nextCursor: null, totalCount: null }),
  ),
  http.get(api('/incidents/similar'), () => HttpResponse.json([])),
  // The real API answers 422 on `range` for anything but 24h / 7d / 30d (contract §5).
  http.get(api('/dashboard/summary'), ({ request }) => {
    const range = new URL(request.url).searchParams.get('range') ?? '7d';
    if (!['24h', '7d', '30d'].includes(range))
      return HttpResponse.json(
        { title: 'Validation failed', status: 422, errors: { range: ['Unknown range.'] } },
        { status: 422 },
      );
    if (range === '30d') return HttpResponse.json(dashboardSummary30d);
    return HttpResponse.json({ ...dashboardSummary, range });
  }),
  http.get(api('/dashboard/app-status'), () => HttpResponse.json(appStatusItems)),
  ...incidentHandlers,
  http.post(api('/incidents'), () => HttpResponse.json(createdIncident, { status: 201 })),
  // The real API redirects to a short-lived SAS URL, and only for a Clean file (contract §5).
  http.get(api('/attachments/:id/download'), ({ params }) => {
    if (params.id === cleanAttachment.id)
      return new HttpResponse(null, {
        status: 302,
        headers: { Location: 'https://blob.example/sas/server.log', 'Cache-Control': 'no-store' },
      });
    const known = [pendingAttachment.id, infectedAttachment.id].includes(String(params.id));
    return new HttpResponse(null, { status: known ? 409 : 404 });
  }),
  http.post(api('/attachments'), async ({ request }) => {
    const file = (await request.formData()).get('file');
    const fileName = file instanceof File ? file.name : pendingAttachment.fileName;
    return HttpResponse.json({ ...pendingAttachment, fileName }, { status: 201 });
  }),
];
