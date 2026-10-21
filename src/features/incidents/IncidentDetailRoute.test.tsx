import { HubConnectionState } from '@microsoft/signalr';
import { act, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { registerHandlers } from '@/realtime/handlers';
import { setConnectionState } from '@/realtime/connectionStore';
import { createFakeConnection } from '@/test/fakeConnection';
import { incidentDetail } from '@/test/msw/fixtures';
import { server } from '@/test/msw/server';
import { renderAtIncidentDetail } from '@/test/renderAtIncidentDetail';
import { mockAuth } from '@/test/renderWithProviders';
import IncidentDetailRoute from './IncidentDetailRoute';

const TIMEOUT = { timeout: 20_000 };

beforeEach(() => {
  mockAuth();
  setConnectionState('offline');
});
afterEach(() => vi.restoreAllMocks());

function serve(detail: Record<string, unknown> | null) {
  server.use(
    http.get('*/incidents/INC-1042', () =>
      detail
        ? HttpResponse.json({ ...incidentDetail, ...detail })
        : new HttpResponse(null, { status: 404 }),
    ),
  );
}

describe('IncidentDetailRoute', () => {
  it('shows a skeleton, then the header, SLA and body', async () => {
    renderAtIncidentDetail(<IncidentDetailRoute />);
    expect(screen.getByRole('status', { name: /loading incident/i })).toBeInTheDocument();

    expect(
      await screen.findByRole(
        'heading',
        { level: 1, name: 'Checkout fails with 500 after payment' },
        TIMEOUT,
      ),
    ).toBeInTheDocument();
    expect(screen.getByText('INC-1042')).toBeInTheDocument();
    expect(screen.getByText('Triaged')).toBeInTheDocument();
    expect(screen.getByText('High')).toBeInTheDocument();
    expect(screen.getByText('Priority P2')).toBeInTheDocument();
    expect(screen.getByText(/Checkout · Production/)).toBeInTheDocument();
    expect(screen.getByText('Rita Reporter')).toBeInTheDocument();
    expect(screen.getByText('Ada Responder')).toBeInTheDocument();
    expect(screen.getByText('Payments')).toBeInTheDocument();
    expect(screen.getByText('error page')).toBeInTheDocument();
    expect(screen.getByText(/2\. Pay with card/)).toBeInTheDocument();
    expect(screen.queryByText('SLA breached')).not.toBeInTheDocument();
  });

  it('flags a breached SLA with text', async () => {
    serve({ isSlaBreached: true });
    renderAtIncidentDetail(<IncidentDetailRoute />);
    expect(await screen.findByText('SLA breached', undefined, TIMEOUT)).toBeInTheDocument();
  });

  it('shows source, close reason and a link to the duplicated incident', async () => {
    serve({
      source: 'Webhook',
      status: 'Closed',
      closeReason: 'Duplicate',
      duplicateOf: { id: 'x', number: 'INC-1000' },
    });
    renderAtIncidentDetail(<IncidentDetailRoute />);
    expect(await screen.findByText('Created by webhook', undefined, TIMEOUT)).toBeInTheDocument();
    expect(screen.getByText('Close reason: Duplicate')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'INC-1000' })).toHaveAttribute(
      'href',
      '/incidents/INC-1000',
    );
  });

  it('shows the not-found state for an unknown number', async () => {
    renderAtIncidentDetail(<IncidentDetailRoute />, { number: 'INC-9999' });
    expect(await screen.findByText('Incident not found', undefined, TIMEOUT)).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /back to incidents/i })).toHaveAttribute(
      'href',
      '/incidents',
    );
  });

  it('treats a malformed number as not found without a request', async () => {
    let requested = false;
    server.use(
      http.get('*/incidents/:number', () => {
        requested = true;
        return new HttpResponse(null, { status: 404 });
      }),
    );
    renderAtIncidentDetail(<IncidentDetailRoute />, { number: 'nope' });
    expect(await screen.findByText('Incident not found', undefined, TIMEOUT)).toBeInTheDocument();
    expect(requested).toBe(false);
  });

  it('shows an inline retry on a server error and recovers', async () => {
    server.use(
      http.get('*/incidents/INC-1042', () => new HttpResponse(null, { status: 500 }), {
        once: true,
      }),
    );
    renderAtIncidentDetail(<IncidentDetailRoute />);
    expect(
      await screen.findByText('The incident could not be loaded.', undefined, TIMEOUT),
    ).toBeInTheDocument();

    await userEvent.click(screen.getByRole('button', { name: 'Retry' }));
    expect(
      await screen.findByRole('heading', { level: 1, name: /Checkout fails/ }, TIMEOUT),
    ).toBeInTheDocument();
  });

  it('operates the tabs by role and keyboard', async () => {
    renderAtIncidentDetail(<IncidentDetailRoute />);
    const comments = await screen.findByRole('tab', { name: 'Comments' }, TIMEOUT);
    expect(comments).toHaveAttribute('aria-selected', 'true');
    expect(screen.getByRole('tabpanel')).toBeInTheDocument();

    comments.focus();
    await userEvent.keyboard('{ArrowRight}');
    expect(screen.getByRole('tab', { name: 'History' })).toHaveFocus();
    await userEvent.keyboard('{Enter}');
    expect(screen.getByRole('tab', { name: 'History' })).toHaveAttribute('aria-selected', 'true');
    await userEvent.click(screen.getByRole('tab', { name: 'Attachments' }));
    expect(screen.getByRole('tabpanel', { name: 'Attachments' })).toBeVisible();
  });

  it('renders hostile description markup inert', async () => {
    serve({
      description:
        '<p onclick="window.hacked=1">safe text</p><script>window.hacked=1</script><img src=x onerror="window.hacked=1"><a href="javascript:window.hacked=1">bad link</a>',
    });
    const { container } = renderAtIncidentDetail(<IncidentDetailRoute />);
    expect(await screen.findByText('safe text', undefined, TIMEOUT)).toBeInTheDocument();
    expect(container.querySelector('script, img')).toBeNull();
    expect(container.querySelector('[onclick], [onerror]')).toBeNull();
    expect(screen.queryByRole('link', { name: 'bad link' })).not.toBeInTheDocument();
    expect((window as { hacked?: number }).hacked).toBeUndefined();
  });
});

describe('IncidentDetailRoute live behaviour', () => {
  function setup() {
    const harness = createFakeConnection();
    harness.fake.state = HubConnectionState.Connected;
    act(() => setConnectionState('live'));
    const view = renderAtIncidentDetail(<IncidentDetailRoute />, {
      connection: harness.connection,
    });
    registerHandlers(harness.connection, view.queryClient);
    return { ...harness, ...view };
  }

  it('watches once loaded and unwatches on unmount', async () => {
    const { fake, unmount } = setup();
    await screen.findByRole('heading', { level: 1 }, TIMEOUT);
    await waitFor(() =>
      expect(fake.invoke).toHaveBeenCalledWith('WatchIncident', incidentDetail.id),
    );
    unmount();
    expect(fake.invoke).toHaveBeenLastCalledWith('UnwatchIncident', incidentDetail.id);
  });

  it('patches the header from IncidentUpdated without a request', async () => {
    const { emit } = setup();
    await screen.findByText('Triaged', undefined, TIMEOUT);
    let requests = 0;
    server.events.on('request:start', () => void requests++);

    act(() =>
      emit('IncidentUpdated', {
        ...incidentDetail,
        status: 'InProgress',
        title: 'Renamed live',
        updatedAt: '2026-10-18T11:00:00Z',
      }),
    );

    expect(
      await screen.findByRole('heading', { level: 1, name: 'Renamed live' }),
    ).toBeInTheDocument();
    expect(screen.getByText('In progress')).toBeInTheDocument();
    expect(requests).toBe(0);
    server.events.removeAllListeners();
  });

  it('announces a Critical incident that arrives as New, once', async () => {
    serve({ severity: 'High', status: 'New' });
    const { emit } = setup();
    await screen.findByRole('heading', { level: 1 }, TIMEOUT);

    const critical = {
      ...incidentDetail,
      severity: 'Critical',
      status: 'New',
      updatedAt: '2026-10-18T11:00:00Z',
    };
    act(() => emit('IncidentUpdated', critical));
    await waitFor(() =>
      expect(document.querySelector('[aria-live="polite"]')).toHaveTextContent(
        'New critical incident INC-1042: Checkout fails with 500 after payment',
      ),
    );

    const region = document.querySelector('[aria-live="polite"]');
    const node = region?.firstChild;
    act(() =>
      emit('IncidentUpdated', { ...critical, updatedAt: '2026-10-18T11:05:00Z', title: 'Edited' }),
    );
    await screen.findByRole('heading', { level: 1, name: 'Edited' });
    expect(region?.firstChild).toBe(node);
  });

  it('does not announce an incident that is already Critical and New on load', async () => {
    serve({ severity: 'Critical', status: 'New' });
    setup();
    await screen.findByRole('heading', { level: 1 }, TIMEOUT);
    expect(document.querySelector('[aria-live="polite"]')).toHaveTextContent('');
  });
});
