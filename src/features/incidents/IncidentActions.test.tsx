import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { incidentKeys } from '@/api/keys';
import { ToastHost } from '@/shared/toast/ToastHost';
import { currentUser, incidentDetail } from '@/test/msw/fixtures';
import { problem } from '@/test/msw/incidents';
import { server } from '@/test/msw/server';
import { renderAtIncidentDetail } from '@/test/renderAtIncidentDetail';
import { mockAuth } from '@/test/renderWithProviders';
import type { IncidentDetail } from './useIncident';
import IncidentDetailRoute from './IncidentDetailRoute';

const TRANSITIONS = '*/incidents/:id/transitions';
const ASSIGNMENT = '*/incidents/:id/assignment';

beforeEach(() => mockAuth());
afterEach(() => vi.restoreAllMocks());

function serve(detail: Partial<IncidentDetail>) {
  server.use(http.get('*/incidents/INC-1042', () => HttpResponse.json({ ...incidentDetail, ...detail })));
}

function renderRoute() {
  return renderAtIncidentDetail(
    <>
      <IncidentDetailRoute />
      <ToastHost />
    </>,
  );
}

const detailStatus = (queryClient: ReturnType<typeof renderRoute>['queryClient']) =>
  queryClient.getQueryData<IncidentDetail>(incidentKeys.detail('INC-1042'))?.status;

/** A handler whose response is released by the test, to look at the optimistic state while the request is open. */
function gate() {
  let release: () => void = () => undefined;
  const opened = new Promise<void>((resolve) => (release = resolve));
  return { opened, release };
}

describe('StatusActions', { timeout: 20_000 }, () => {
  it('shows no action buttons when nothing is allowed', async () => {
    serve({ allowedTransitions: [] });
    renderRoute();
    await screen.findByRole('heading', { level: 1 });
    expect(screen.queryByRole('group', { name: /status actions/i })).not.toBeInTheDocument();
  });

  it('shows one button per allowed transition, with the transition verb', async () => {
    serve({ status: 'Resolved', allowedTransitions: ['Closed', 'Reopened'] });
    renderRoute();
    expect(await screen.findByRole('button', { name: 'Close' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Reopen' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Start work' })).not.toBeInTheDocument();
  });

  it('applies the status at once, sends If-Match and settles with the server detail', async () => {
    const hold = gate();
    let ifMatch: string | null = null;
    server.use(
      http.post(TRANSITIONS, async ({ request }) => {
        ifMatch = request.headers.get('If-Match');
        await hold.opened;
        return HttpResponse.json({ ...incidentDetail, status: 'InProgress', rowVersion: 'NEW=', allowedTransitions: [] });
      }),
    );
    const user = userEvent.setup();
    const { queryClient } = renderRoute();

    await user.click(await screen.findByRole('button', { name: 'Start work' }));
    await user.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Start work' }));

    await waitFor(() => expect(detailStatus(queryClient)).toBe('InProgress'));
    expect(ifMatch).toBe(`"${incidentDetail.rowVersion}"`);
    expect(queryClient.getQueryData<IncidentDetail>(incidentKeys.detail('INC-1042'))?.rowVersion).toBe(
      incidentDetail.rowVersion,
    );

    hold.release();
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    expect(queryClient.getQueryData<IncidentDetail>(incidentKeys.detail('INC-1042'))?.rowVersion).toBe('NEW=');
  });

  it('sends one request when confirm is double-clicked', async () => {
    let calls = 0;
    server.use(
      http.post(TRANSITIONS, () => {
        calls += 1;
        return HttpResponse.json({ ...incidentDetail, status: 'InProgress', allowedTransitions: [] });
      }),
    );
    const user = userEvent.setup();
    renderRoute();

    await user.click(await screen.findByRole('button', { name: 'Start work' }));
    await user.dblClick(within(screen.getByRole('dialog')).getByRole('button', { name: 'Start work' }));

    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    expect(calls).toBe(1);
  });

  it('rolls back, toasts and refetches on 409', async () => {
    let reads = 0;
    server.use(
      http.get('*/incidents/INC-1042', () => {
        reads += 1;
        return HttpResponse.json(incidentDetail);
      }),
      http.post(TRANSITIONS, () => problem(409, 'Transition not allowed')),
    );
    const user = userEvent.setup();
    const { queryClient } = renderRoute();

    await user.click(await screen.findByRole('button', { name: 'Start work' }));
    await user.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Start work' }));

    expect(await screen.findByText(/updated by someone else/i)).toBeInTheDocument();
    expect(detailStatus(queryClient)).toBe('Triaged');
    await waitFor(() => expect(reads).toBe(2));
    expect(await screen.findByRole('button', { name: 'Start work' })).toBeInTheDocument();
  });

  it('toasts on 403, refetches and keeps the page working', async () => {
    server.use(http.post(TRANSITIONS, () => problem(403, 'Transition not permitted')));
    const user = userEvent.setup();
    const { queryClient } = renderRoute();

    await user.click(await screen.findByRole('button', { name: 'Put on hold' }));
    await user.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Put on hold' }));

    expect(await screen.findByText(/cannot make this change/i)).toBeInTheDocument();
    expect(detailStatus(queryClient)).toBe('Triaged');
    expect(screen.getByRole('heading', { level: 1 })).toBeInTheDocument();
  });

  it('patches the cached list rows at once and restores them on 409', async () => {
    const hold = gate();
    server.use(
      http.post(TRANSITIONS, async () => {
        await hold.opened;
        return problem(409, 'Transition not allowed');
      }),
    );
    const user = userEvent.setup();
    const { queryClient } = renderRoute();
    const listKey = incidentKeys.list({ status: ['Triaged'] });
    const row = { id: incidentDetail.id, number: 'INC-1042', status: 'Triaged' };
    queryClient.setQueryData(listKey, { pages: [{ items: [row], nextCursor: null }], pageParams: [null] });
    const listStatus = () =>
      queryClient.getQueryData<{ pages: { items: { status: string }[] }[] }>(listKey)?.pages[0]?.items[0]?.status;

    await user.click(await screen.findByRole('button', { name: 'Start work' }));
    await user.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Start work' }));

    await waitFor(() => expect(listStatus()).toBe('InProgress'));
    hold.release();
    await waitFor(() => expect(listStatus()).toBe('Triaged'));
  });

  it('recomputes the buttons from the refetched allowedTransitions after a 403', async () => {
    let reads = 0;
    server.use(
      http.get('*/incidents/INC-1042', () => {
        reads += 1;
        return HttpResponse.json({
          ...incidentDetail,
          allowedTransitions: reads === 1 ? ['InProgress', 'OnHold'] : ['OnHold'],
        });
      }),
      http.post(TRANSITIONS, () => problem(403, 'Transition not permitted')),
    );
    const user = userEvent.setup();
    renderRoute();

    await user.click(await screen.findByRole('button', { name: 'Start work' }));
    await user.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Start work' }));

    await waitFor(() => expect(screen.queryByRole('button', { name: 'Start work' })).not.toBeInTheDocument());
    expect(screen.getByRole('button', { name: 'Put on hold' })).toBeInTheDocument();
  });

  it.each([
    [400, /could not be saved/i],
    [428, /could not be saved/i],
    [429, /too many requests/i],
  ])('toasts fixed copy on %i and rolls back', async (status, copy) => {
    server.use(http.post(TRANSITIONS, () => problem(status, 'Server wording that must not be shown')));
    const user = userEvent.setup();
    const { queryClient } = renderRoute();

    await user.click(await screen.findByRole('button', { name: 'Start work' }));
    await user.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Start work' }));

    expect(await screen.findByText(copy)).toBeInTheDocument();
    expect(screen.queryByText(/server wording/i)).not.toBeInTheDocument();
    expect(detailStatus(queryClient)).toBe('Triaged');
  });

  it('never offers the incident itself as its duplicate', async () => {
    serve({ status: 'Resolved', allowedTransitions: ['Closed'] });
    const twin = {
      id: '5e1a0000-0000-4000-8000-000000000011',
      number: 'INC-2011',
      title: 'Checkout twin',
      status: 'New',
    };
    server.use(
      http.get('*/incidents', () =>
        HttpResponse.json({
          items: [{ ...incidentDetail, title: 'Checkout self' }, twin],
          nextCursor: null,
          totalCount: null,
        }),
      ),
    );
    const user = userEvent.setup();
    renderRoute();

    await user.click(await screen.findByRole('button', { name: 'Close' }));
    const dialog = screen.getByRole('dialog');
    await user.click(within(dialog).getByRole('radio', { name: 'Duplicate' }));
    await user.click(within(dialog).getByRole('combobox', { name: /duplicate of/i }));
    await user.paste('Checkout');

    expect(await screen.findByRole('option', { name: /INC-2011/ })).toBeInTheDocument();
    expect(screen.queryByRole('option', { name: /INC-1042/ })).not.toBeInTheDocument();
  });

  it('titles each dialog as a question about the transition', async () => {
    const user = userEvent.setup();
    renderRoute();

    await user.click(await screen.findByRole('button', { name: 'Put on hold' }));
    expect(screen.getByRole('dialog', { name: 'Put this incident on hold?' })).toBeInTheDocument();
  });

  it('keeps the status the dialog opened on while the transition is pending', async () => {
    serve({ status: 'New', allowedTransitions: ['Triaged', 'Closed'] });
    const hold = gate();
    server.use(
      http.post(TRANSITIONS, async () => {
        await hold.opened;
        return HttpResponse.json({ ...incidentDetail, status: 'Closed', allowedTransitions: [] });
      }),
    );
    const user = userEvent.setup();
    renderRoute();

    await user.click(await screen.findByRole('button', { name: 'Close' }));
    const dialog = screen.getByRole('dialog');
    await user.click(within(dialog).getByRole('radio', { name: 'Invalid' }));
    await user.click(within(dialog).getByRole('button', { name: 'Close' }));

    // The cache already says Closed; the dialog still describes the move from New.
    await waitFor(() => expect(within(dialog).getByRole('button', { name: 'Close' })).toBeDisabled());
    expect(within(dialog).getByText(/moves from New to Closed/)).toBeInTheDocument();
    expect(within(dialog).getAllByRole('radio')).toHaveLength(2);
    hold.release();
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
  });

  it('sends nothing and toasts when the incident has no rowVersion', async () => {
    serve({ rowVersion: undefined });
    let calls = 0;
    server.use(
      http.post(TRANSITIONS, () => {
        calls += 1;
        return HttpResponse.json(incidentDetail);
      }),
    );
    const user = userEvent.setup();
    renderRoute();

    await user.click(await screen.findByRole('button', { name: 'Start work' }));
    await user.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Start work' }));

    expect(await screen.findByText(/could not be saved/i)).toBeInTheDocument();
    expect(calls).toBe(0);
  });

  it('reopens only with a note', async () => {
    serve({ status: 'Resolved', allowedTransitions: ['Closed', 'Reopened'] });
    let body: unknown;
    server.use(
      http.post(TRANSITIONS, async ({ request }) => {
        body = await request.json();
        return HttpResponse.json({ ...incidentDetail, status: 'Reopened', allowedTransitions: [] });
      }),
    );
    const user = userEvent.setup();
    renderRoute();

    await user.click(await screen.findByRole('button', { name: 'Reopen' }));
    const dialog = screen.getByRole('dialog');
    await user.click(within(dialog).getByRole('button', { name: 'Reopen' }));
    expect(await within(dialog).findByText('Add a note.')).toBeInTheDocument();
    expect(body).toBeUndefined();

    await user.click(within(dialog).getByRole('textbox', { name: /note/i }));
    await user.paste('Still failing after the fix');
    await user.click(within(dialog).getByRole('button', { name: 'Reopen' }));

    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    expect(body).toEqual({ to: 'Reopened', note: 'Still failing after the fix' });
  });

  it('maps a 422 onto the close reason and shows unmapped messages in an alert', async () => {
    serve({ status: 'Resolved', allowedTransitions: ['Closed'] });
    server.use(
      http.post(TRANSITIONS, () =>
        problem(422, 'Validation failed', {
          errors: { closeReason: ['This reason is not allowed.'], other: ['Something else is wrong.'] },
        }),
      ),
    );
    const user = userEvent.setup();
    const { queryClient } = renderRoute();

    await user.click(await screen.findByRole('button', { name: 'Close' }));
    const dialog = screen.getByRole('dialog');
    await user.click(within(dialog).getByRole('radio', { name: 'Fixed' }));
    await user.click(within(dialog).getByRole('button', { name: 'Close' }));

    expect(await within(dialog).findByText('This reason is not allowed.')).toBeInTheDocument();
    expect(within(dialog).getByRole('alert')).toHaveTextContent('Something else is wrong.');
    expect(detailStatus(queryClient)).toBe('Resolved');
  });

  it('maps a 422 onto the duplicate target', async () => {
    serve({ status: 'Resolved', allowedTransitions: ['Closed'] });
    const other = {
      id: '5e1a0000-0000-4000-8000-000000000012',
      number: 'INC-2012',
      title: 'Checkout twin',
      status: 'New',
      application: incidentDetail.application,
    };
    server.use(
      http.get('*/incidents/INC-2012', () => HttpResponse.json(other)),
      http.post(TRANSITIONS, () =>
        problem(422, 'Validation failed', { errors: { duplicateOfId: ['That incident cannot be a duplicate.'] } }),
      ),
    );
    const user = userEvent.setup();
    renderRoute();

    await user.click(await screen.findByRole('button', { name: 'Close' }));
    const dialog = screen.getByRole('dialog');
    await user.click(within(dialog).getByRole('radio', { name: 'Duplicate' }));
    await user.click(within(dialog).getByRole('combobox', { name: /duplicate of/i }));
    await user.paste('INC-2012');
    await user.click(await screen.findByRole('option', { name: /INC-2012/ }));
    await user.click(within(dialog).getByRole('button', { name: 'Close as duplicate' }));

    expect(await within(dialog).findByText('That incident cannot be a duplicate.')).toBeInTheDocument();
    expect(screen.getByRole('dialog')).toBeInTheDocument();
  });

  it('keeps the status buttons disabled while an assignment is in flight', async () => {
    const hold = gate();
    server.use(
      http.post(ASSIGNMENT, async () => {
        await hold.opened;
        return HttpResponse.json({ ...incidentDetail, assignee: undefined });
      }),
    );
    const user = userEvent.setup();
    renderRoute();

    await user.click(await screen.findByRole('button', { name: 'Unassign' }));

    await waitFor(() => expect(screen.getByRole('button', { name: 'Start work' })).toBeDisabled());
    hold.release();
    await waitFor(() => expect(screen.getByRole('button', { name: 'Start work' })).toBeEnabled());
  });

  it('shows the trace id on 500', async () => {
    server.use(http.post(TRANSITIONS, () => problem(500, 'Boom', { traceId: 'trace-123' })));
    const user = userEvent.setup();
    renderRoute();

    await user.click(await screen.findByRole('button', { name: 'Start work' }));
    await user.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Start work' }));

    expect(await screen.findByText(/trace-123/)).toBeInTheDocument();
  });

  it('blocks Resolve without a note, then maps a 422 onto the note field', async () => {
    serve({ status: 'InProgress', allowedTransitions: ['Resolved', 'OnHold'] });
    let calls = 0;
    server.use(
      http.post(TRANSITIONS, () => {
        calls += 1;
        return problem(422, 'Validation failed', { errors: { note: ['Note is too vague.'] } });
      }),
    );
    const user = userEvent.setup();
    const { queryClient } = renderRoute();

    await user.click(await screen.findByRole('button', { name: 'Resolve' }));
    const dialog = screen.getByRole('dialog');
    await user.click(within(dialog).getByRole('button', { name: 'Resolve' }));
    expect(await within(dialog).findByText('Add a note.')).toBeInTheDocument();
    expect(calls).toBe(0);

    await user.click(within(dialog).getByRole('textbox', { name: /note/i }));
    await user.paste('Gateway timeout raised');
    await user.click(within(dialog).getByRole('button', { name: 'Resolve' }));

    expect(await within(dialog).findByText('Note is too vague.')).toBeInTheDocument();
    expect(calls).toBe(1);
    expect(detailStatus(queryClient)).toBe('InProgress');
  });

  it('closing a New incident offers only Duplicate and Invalid, and Invalid needs no target', async () => {
    serve({ status: 'New', allowedTransitions: ['Triaged', 'Closed'] });
    let body: unknown;
    server.use(
      http.post(TRANSITIONS, async ({ request }) => {
        body = await request.json();
        return HttpResponse.json({ ...incidentDetail, status: 'Closed', allowedTransitions: [] });
      }),
    );
    const user = userEvent.setup();
    renderRoute();

    await user.click(await screen.findByRole('button', { name: 'Close' }));
    const dialog = screen.getByRole('dialog');
    expect(within(dialog).getAllByRole('radio').map((radio) => radio.getAttribute('value'))).toEqual([
      'Duplicate',
      'Invalid',
    ]);

    await user.click(within(dialog).getByRole('button', { name: 'Close' }));
    expect(await within(dialog).findByText('Choose a reason.')).toBeInTheDocument();

    await user.click(within(dialog).getByRole('radio', { name: 'Invalid' }));
    await user.click(within(dialog).getByRole('button', { name: 'Close' }));
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    expect(body).toEqual({ to: 'Closed', closeReason: 'Invalid' });
  });

  it('Close as duplicate needs a target found by INC number in the same application', async () => {
    serve({ status: 'Resolved', allowedTransitions: ['Closed', 'Reopened'] });
    const other = {
      id: '5e1a0000-0000-4000-8000-000000000009',
      number: 'INC-2009',
      title: 'Checkout error twin',
      status: 'New',
      application: incidentDetail.application,
    };
    let body: unknown;
    server.use(
      http.get('*/incidents/INC-2009', () => HttpResponse.json(other)),
      http.post(TRANSITIONS, async ({ request }) => {
        body = await request.json();
        return HttpResponse.json({ ...incidentDetail, status: 'Closed', allowedTransitions: [] });
      }),
    );
    const user = userEvent.setup();
    renderRoute();

    await user.click(await screen.findByRole('button', { name: 'Close' }));
    const dialog = screen.getByRole('dialog');
    expect(within(dialog).getAllByRole('radio')).toHaveLength(4);

    await user.click(within(dialog).getByRole('radio', { name: 'Duplicate' }));
    await user.click(within(dialog).getByRole('button', { name: 'Close as duplicate' }));
    expect(await within(dialog).findByText('Choose the incident this duplicates.')).toBeInTheDocument();

    await user.click(within(dialog).getByRole('combobox', { name: /duplicate of/i }));
    await user.paste('INC-2009');
    await user.click(await screen.findByRole('option', { name: /INC-2009/ }));
    await user.click(within(dialog).getByRole('button', { name: 'Close as duplicate' }));

    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    expect(body).toEqual({ to: 'Closed', closeReason: 'Duplicate', duplicateOfId: other.id });
  });

  it('does not offer a number from another application as a duplicate target', async () => {
    serve({ status: 'Resolved', allowedTransitions: ['Closed'] });
    server.use(
      http.get('*/incidents/INC-2010', () =>
        HttpResponse.json({
          id: '5e1a0000-0000-4000-8000-000000000010',
          number: 'INC-2010',
          title: 'Elsewhere',
          application: { id: 'other-app', name: 'Other', code: 'OTHER' },
        }),
      ),
    );
    const user = userEvent.setup();
    renderRoute();

    await user.click(await screen.findByRole('button', { name: 'Close' }));
    const dialog = screen.getByRole('dialog');
    await user.click(within(dialog).getByRole('radio', { name: 'Duplicate' }));
    await user.click(within(dialog).getByRole('combobox', { name: /duplicate of/i }));
    await user.paste('INC-2010');

    expect(await screen.findByText(/no incidents of this application match/i)).toBeInTheDocument();
    expect(screen.queryByRole('option')).not.toBeInTheDocument();
  });

  it('traps focus in the dialog and closes it with Escape', async () => {
    const user = userEvent.setup();
    renderRoute();

    await user.click(await screen.findByRole('button', { name: 'Start work' }));
    const dialog = screen.getByRole('dialog');
    expect(dialog).toContainElement(document.activeElement as HTMLElement);
    await user.tab({ shift: true });
    await user.tab({ shift: true });
    await user.tab({ shift: true });
    expect(dialog).toContainElement(document.activeElement as HTMLElement);

    await user.keyboard('{Escape}');
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
  });
});

describe('AssigneeSection', { timeout: 20_000 }, () => {
  const team = incidentDetail.assignedTeam;

  it('assigns to me with If-Match and keeps the team', async () => {
    serve({ assignee: undefined });
    let ifMatch: string | null = null;
    let body: unknown;
    server.use(
      http.post(ASSIGNMENT, async ({ request }) => {
        ifMatch = request.headers.get('If-Match');
        body = await request.json();
        return HttpResponse.json({
          ...incidentDetail,
          assignee: { id: currentUser.id, displayName: currentUser.displayName, email: currentUser.email },
          rowVersion: 'NEW=',
        });
      }),
    );
    const user = userEvent.setup();
    const { queryClient } = renderRoute();

    const button = await screen.findByRole('button', { name: 'Assign to me' });
    await waitFor(() => expect(button).toBeEnabled());
    await user.click(button);

    await waitFor(() => expect(screen.queryByRole('button', { name: 'Assign to me' })).not.toBeInTheDocument());
    expect(ifMatch).toBe(`"${incidentDetail.rowVersion}"`);
    expect(body).toEqual({ assigneeId: currentUser.id, teamId: team?.id });
    expect(screen.getByRole('button', { name: 'Unassign' })).toBeInTheDocument();
    await waitFor(() =>
      expect(queryClient.getQueryData<IncidentDetail>(incidentKeys.detail('INC-1042'))?.rowVersion).toBe('NEW='),
    );
  });

  it('unassigns and keeps the team', async () => {
    let body: unknown;
    server.use(
      http.post(ASSIGNMENT, async ({ request }) => {
        body = await request.json();
        return HttpResponse.json({ ...incidentDetail, assignee: null });
      }),
    );
    const user = userEvent.setup();
    renderRoute();

    await user.click(await screen.findByRole('button', { name: 'Unassign' }));

    expect(await screen.findByText('Unassigned')).toBeInTheDocument();
    expect(body).toEqual({ assigneeId: null, teamId: team?.id });
  });

  it('waits while a transition is in flight', async () => {
    const hold = gate();
    server.use(
      http.post(TRANSITIONS, async () => {
        await hold.opened;
        return HttpResponse.json({ ...incidentDetail, status: 'InProgress', allowedTransitions: [] });
      }),
    );
    const user = userEvent.setup();
    renderRoute();

    await user.click(await screen.findByRole('button', { name: 'Start work' }));
    await user.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Start work' }));

    // Behind the modal dialog, hence `hidden`.
    await waitFor(() => expect(screen.getByRole('button', { name: 'Unassign', hidden: true })).toBeDisabled());
    hold.release();
    await waitFor(() => expect(screen.getByRole('button', { name: 'Unassign' })).toBeEnabled());
  });

  it('shows Unassigned at once, sends If-Match, and rolls back with the team kept on 409', async () => {
    const hold = gate();
    let ifMatch: string | null = null;
    server.use(
      http.post(ASSIGNMENT, async ({ request }) => {
        ifMatch = request.headers.get('If-Match');
        await hold.opened;
        return problem(409, 'Stale');
      }),
    );
    const user = userEvent.setup();
    const { queryClient } = renderRoute();

    await user.click(await screen.findByRole('button', { name: 'Unassign' }));

    expect(await screen.findByText('Unassigned')).toBeInTheDocument();
    expect(ifMatch).toBe(`"${incidentDetail.rowVersion}"`);
    hold.release();
    await waitFor(() => expect(screen.queryByText('Unassigned')).not.toBeInTheDocument());
    expect(
      queryClient.getQueryData<IncidentDetail>(incidentKeys.detail('INC-1042'))?.assignedTeam?.id,
    ).toBe(incidentDetail.assignedTeam?.id);
  });

  it('sends one assignment request when Assign to me is double-clicked', async () => {
    serve({ assignee: undefined });
    const hold = gate();
    let calls = 0;
    server.use(
      http.post(ASSIGNMENT, async () => {
        calls += 1;
        await hold.opened;
        return HttpResponse.json(incidentDetail);
      }),
    );
    const user = userEvent.setup();
    renderRoute();

    const button = await screen.findByRole('button', { name: 'Assign to me' });
    await waitFor(() => expect(button).toBeEnabled());
    await user.dblClick(button);
    hold.release();

    await waitFor(() => expect(screen.getByRole('button', { name: 'Unassign' })).toBeEnabled());
    expect(calls).toBe(1);
  });

  it('toasts on a 403 and refetches the incident', async () => {
    let reads = 0;
    server.use(
      http.get('*/incidents/INC-1042', () => {
        reads += 1;
        return HttpResponse.json(incidentDetail);
      }),
      http.post(ASSIGNMENT, () => problem(403, 'Forbidden')),
    );
    const user = userEvent.setup();
    renderRoute();

    await user.click(await screen.findByRole('button', { name: 'Unassign' }));

    expect(await screen.findByText(/cannot make this change/i)).toBeInTheDocument();
    await waitFor(() => expect(reads).toBe(2));
  });

  it('toasts fixed copy on a 422 and rolls back', async () => {
    server.use(http.post(ASSIGNMENT, () => problem(422, 'Server wording', { errors: { assigneeId: ['Unknown.'] } })));
    const user = userEvent.setup();
    renderRoute();

    await user.click(await screen.findByRole('button', { name: 'Unassign' }));

    expect(await screen.findByText(/change was rejected/i)).toBeInTheDocument();
    expect(screen.queryByText('Unassigned')).not.toBeInTheDocument();
  });

  it('is hidden without canAssign', async () => {
    serve({ canAssign: false, assignee: undefined });
    renderRoute();
    await screen.findByText('Unassigned');
    expect(screen.queryByRole('button', { name: 'Assign to me' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Unassign' })).not.toBeInTheDocument();
  });

  it('rolls back and toasts on 409', async () => {
    server.use(http.post(ASSIGNMENT, () => problem(409, 'Stale')));
    const user = userEvent.setup();
    renderRoute();

    await user.click(await screen.findByRole('button', { name: 'Unassign' }));

    expect(await screen.findByText(/updated by someone else/i)).toBeInTheDocument();
    expect(screen.queryByText('Unassigned')).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Unassign' })).toBeInTheDocument();
  });
});
