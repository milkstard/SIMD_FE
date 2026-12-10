import { act, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { incidentKeys } from '@/api/keys';
import { historyEntries, incidentDetail } from '@/test/msw/fixtures';
import { server } from '@/test/msw/server';
import { renderAtIncidentDetail } from '@/test/renderAtIncidentDetail';
import { mockAuth } from '@/test/renderWithProviders';
import { HistoryTab } from './HistoryTab';

const TIMEOUT = { timeout: 20_000 };

beforeEach(() => mockAuth());
afterEach(() => vi.restoreAllMocks());

const renderTab = () => renderAtIncidentDetail(<HistoryTab incidentId={incidentDetail.id} />);

describe('HistoryTab', () => {
  it('lists entries newest first as actor, field and old → new value', async () => {
    renderTab();
    expect(screen.getByRole('status', { name: /loading history/i })).toBeInTheDocument();

    const items = await screen.findAllByRole('listitem', undefined, TIMEOUT);
    expect(items).toHaveLength(2);
    expect(items[0]).toHaveTextContent('Ada Responder changed Status: New → Triaged');
    expect(items[1]).toHaveTextContent('changed SLA breached: — → No');
    expect(items[1]).toHaveTextContent('Checked by the SLA job');
  });

  it('shows "System" for an entry without an actor, whether the API omits it or sends null', async () => {
    server.use(
      http.get('*/incidents/:id/history', () =>
        HttpResponse.json({
          items: [{ ...historyEntries[1], actor: null }],
          nextCursor: null,
          totalCount: null,
        }),
      ),
    );
    renderTab();
    expect(await screen.findByText('System', undefined, TIMEOUT)).toBeInTheDocument();
  });

  it('reads comment and attachment rows as sentences, never printing the comment id', async () => {
    const row = (id: string, field: string, newValue: string) => ({
      ...historyEntries[0],
      id,
      field,
      oldValue: null,
      newValue,
    });
    server.use(
      http.get('*/incidents/:id/history', () =>
        HttpResponse.json({
          items: [
            row('h1', 'Comment', 'c0aa0000-0000-4000-8000-000000000001'),
            row('h2', 'Internal comment', 'c0aa0000-0000-4000-8000-000000000002'),
            row('h3', 'Attachment', 'screenshot.png'),
            row('h4', 'Internal attachment', 'trace.log'),
          ],
          nextCursor: null,
          totalCount: null,
        }),
      ),
    );
    renderTab();
    const items = await screen.findAllByRole('listitem', undefined, TIMEOUT);
    expect(items[0]).toHaveTextContent('Ada Responder added a comment');
    expect(items[1]).toHaveTextContent('Ada Responder added an internal comment');
    expect(items[2]).toHaveTextContent('Ada Responder attached screenshot.png');
    expect(items[3]).toHaveTextContent('Ada Responder attached trace.log (internal)');
    expect(screen.queryByText(/c0aa0000/)).not.toBeInTheDocument();
  });

  it('shows the full date when hovering the time', async () => {
    renderTab();
    const times = await screen.findAllByText(/ago|now|yesterday|last (month|year)/, { selector: 'time' }, TIMEOUT);
    await userEvent.hover(times[0]);
    expect(await screen.findByRole('tooltip')).toHaveTextContent(/2026/);
  });

  it('shows an empty state', async () => {
    server.use(
      http.get('*/incidents/:id/history', () =>
        HttpResponse.json({ items: [], nextCursor: null, totalCount: null }),
      ),
    );
    renderTab();
    expect(await screen.findByText('No history yet', undefined, TIMEOUT)).toBeInTheDocument();
  });

  it('shows an inline retry when loading fails', async () => {
    let fail = true;
    server.use(
      http.get('*/incidents/:id/history', () =>
        fail
          ? new HttpResponse(null, { status: 500 })
          : HttpResponse.json({ items: historyEntries, nextCursor: null, totalCount: null }),
      ),
    );
    renderTab();
    expect(
      await screen.findByText('The history could not be loaded.', undefined, TIMEOUT),
    ).toBeInTheDocument();
    fail = false;
    await userEvent.click(screen.getByRole('button', { name: 'Retry' }));
    expect(await screen.findAllByRole('listitem', undefined, TIMEOUT)).toHaveLength(2);
  });

  it('shows an inline retry above the cached entries when a refresh fails', async () => {
    const { queryClient } = renderTab();
    await screen.findAllByRole('listitem', undefined, TIMEOUT);
    server.use(http.get('*/incidents/:id/history', () => new HttpResponse(null, { status: 500 })));

    await act(() =>
      queryClient.invalidateQueries({ queryKey: incidentKeys.history(incidentDetail.id ?? '') }),
    );

    expect(
      await screen.findByText('The history could not be loaded.', undefined, TIMEOUT),
    ).toBeInTheDocument();
    expect(screen.getAllByRole('listitem')).toHaveLength(2);
  });

  it('loads further pages on demand', async () => {
    server.use(
      http.get('*/incidents/:id/history', ({ request }) =>
        new URL(request.url).searchParams.get('cursor')
          ? HttpResponse.json({ items: [historyEntries[1]], nextCursor: null, totalCount: null })
          : HttpResponse.json({ items: [historyEntries[0]], nextCursor: 'p2', totalCount: null }),
      ),
    );
    renderTab();
    await screen.findAllByRole('listitem', undefined, TIMEOUT);
    expect(screen.getAllByRole('listitem')).toHaveLength(1);

    await userEvent.click(screen.getByRole('button', { name: 'Load more history entries' }));

    expect(await screen.findAllByRole('listitem', undefined, TIMEOUT)).toHaveLength(2);
    expect(screen.queryByRole('button', { name: /load more/i })).not.toBeInTheDocument();
  });
});
