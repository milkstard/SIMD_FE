import { QueryClient, type InfiniteData } from '@tanstack/react-query';
import type { components } from '@/api/generated/schema';
import { createFakeConnection } from '@/test/fakeConnection';
import { dashboardKeys, incidentKeys, notificationKeys } from '@/api/keys';
import { HUB_EVENTS, registerHandlers } from './handlers';

describe('registerHandlers', () => {
  it('registers one handler per server event', () => {
    const { fake, connection } = createFakeConnection();
    registerHandlers(connection, new QueryClient());
    expect(fake.on.mock.calls.map(([event]) => event).sort()).toEqual([...HUB_EVENTS].sort());
  });

  it('removes every handler it registered', () => {
    const { fake, connection } = createFakeConnection();
    const unregister = registerHandlers(connection, new QueryClient());
    unregister();
    expect(fake.off).toHaveBeenCalledTimes(HUB_EVENTS.length);
    for (const [event, handler] of fake.on.mock.calls) {
      expect(fake.off).toHaveBeenCalledWith(event, handler);
    }
  });

  it('does not create cache entries for events with no cached data', () => {
    const { connection, emit } = createFakeConnection();
    const queryClient = new QueryClient();
    registerHandlers(connection, queryClient);
    HUB_EVENTS.forEach((event) => emit(event, {}));
    expect(queryClient.getQueryCache().getAll()).toHaveLength(0);
  });
});

type Summary = components['schemas']['IncidentSummaryDto'];
type Paged = components['schemas']['IncidentSummaryDtoPaged'];
type AppStatus = components['schemas']['AppStatusItemDto'];

const summary = (over: Summary = {}): Summary => ({
  id: 'id-1',
  number: 'INC-1',
  title: 'Old title',
  status: 'New',
  updatedAt: '2026-10-12T10:00:00Z',
  rowVersion: 'v1',
  ...over,
});

function setup() {
  const { connection, emit } = createFakeConnection();
  const queryClient = new QueryClient();
  registerHandlers(connection, queryClient);
  return { queryClient, emit };
}

describe('IncidentUpdated', () => {
  it('merges the summary into the detail entry, keeping detail-only fields, without fetching', () => {
    const { queryClient, emit } = setup();
    queryClient.setQueryData(incidentKeys.detail('INC-1'), {
      ...summary(),
      description: '<p>kept</p>',
    });
    const fetchSpy = vi.spyOn(queryClient, 'fetchQuery');
    emit('IncidentUpdated', summary({ status: 'Triaged', updatedAt: '2026-10-12T11:00:00Z' }));
    expect(queryClient.getQueryData(incidentKeys.detail('INC-1'))).toMatchObject({
      status: 'Triaged',
      description: '<p>kept</p>',
    });
    expect(fetchSpy).not.toHaveBeenCalled();
    expect(queryClient.isFetching()).toBe(0);
  });

  it('patches the incident in a single-page list and in infinite-query pages', () => {
    const { queryClient, emit } = setup();
    const other = summary({ id: 'id-2', number: 'INC-2' });
    queryClient.setQueryData<Paged>(incidentKeys.list({ a: 1 }), { items: [summary(), other] });
    queryClient.setQueryData<InfiniteData<Paged>>(incidentKeys.list({ a: 2 }), {
      pages: [{ items: [summary()] }, { items: [other] }],
      pageParams: [undefined, 'c'],
    });
    emit('IncidentUpdated', summary({ title: 'New title', updatedAt: '2026-10-12T11:00:00Z' }));
    expect(queryClient.getQueryData<Paged>(incidentKeys.list({ a: 1 }))?.items).toEqual([
      expect.objectContaining({ title: 'New title' }),
      other,
    ]);
    const infinite = queryClient.getQueryData<InfiniteData<Paged>>(incidentKeys.list({ a: 2 }));
    expect(infinite?.pages[0].items?.[0].title).toBe('New title');
    expect(infinite?.pages[1].items).toEqual([other]);
    // Unrelated items keep their object identity, so the grid can skip re-rendering their rows.
    expect(infinite?.pages[1].items?.[0]).toBe(other);
  });

  it('ignores an event older than the cached incident', () => {
    const { queryClient, emit } = setup();
    queryClient.setQueryData(incidentKeys.detail('INC-1'), summary({ title: 'Newer' }));
    emit('IncidentUpdated', summary({ title: 'Stale', updatedAt: '2026-10-12T09:00:00Z' }));
    expect(queryClient.getQueryData<Summary>(incidentKeys.detail('INC-1'))?.title).toBe('Newer');
  });

  it('creates no entries when nothing is cached', () => {
    const { queryClient, emit } = setup();
    emit('IncidentUpdated', summary());
    expect(queryClient.getQueryCache().getAll()).toHaveLength(0);
  });
});

describe('IncidentCreated and DashboardChanged', () => {
  it('invalidate lists and summaries on IncidentCreated, leaving other queries alone', () => {
    const { queryClient, emit } = setup();
    const invalidate = vi.spyOn(queryClient, 'invalidateQueries');
    emit('IncidentCreated', summary());
    expect(invalidate).toHaveBeenCalledWith({ queryKey: incidentKeys.lists() });
    expect(invalidate).toHaveBeenCalledWith({ queryKey: dashboardKeys.summaries() });
    expect(invalidate).toHaveBeenCalledTimes(2);
  });

  it('refetches the summary for every range instead of replacing it with the payload', () => {
    const { queryClient, emit } = setup();
    queryClient.setQueryData(dashboardKeys.summary('30d'), { range: '30d', openTotal: 1 });
    emit('DashboardChanged', { range: '7d', openTotal: 99 });
    expect(queryClient.getQueryState(dashboardKeys.summary('30d'))?.isInvalidated).toBe(true);
    expect(queryClient.getQueryData(dashboardKeys.summary('30d'))).toEqual({
      range: '30d',
      openTotal: 1,
    });
    expect(queryClient.getQueryData(dashboardKeys.summary('7d'))).toBeUndefined();
  });
});

describe('DashboardChanged and app status', () => {
  it('marks the app status list stale so tile counts refresh', () => {
    const { queryClient, emit } = setup();
    queryClient.setQueryData(dashboardKeys.appStatus(), []);
    emit('DashboardChanged', {});
    expect(queryClient.getQueryState(dashboardKeys.appStatus())?.isInvalidated).toBe(true);
  });

  it('marks the SLA breach list stale but leaves the other incident lists alone', () => {
    const { queryClient, emit } = setup();
    queryClient.setQueryData(incidentKeys.slaBreaches(), { pages: [], pageParams: [] });
    queryClient.setQueryData(incidentKeys.list({}), { pages: [], pageParams: [] });
    emit('DashboardChanged', {});
    expect(queryClient.getQueryState(incidentKeys.slaBreaches())?.isInvalidated).toBe(true);
    expect(queryClient.getQueryState(incidentKeys.list({}))?.isInvalidated).toBe(false);
  });
});

describe('AppStatusChanged', () => {
  const item = (status: AppStatus['status'], id = 'app-1'): AppStatus => ({
    application: { id },
    status,
  });

  it('replaces the matching item in the app-status cache', () => {
    const { queryClient, emit } = setup();
    queryClient.setQueryData(dashboardKeys.appStatus(), [
      item('Operational'),
      item('Operational', 'app-2'),
    ]);
    emit('AppStatusChanged', item('Outage'));
    expect(queryClient.getQueryData(dashboardKeys.appStatus())).toEqual([
      item('Outage'),
      item('Operational', 'app-2'),
    ]);
  });

  it('ignores a payload without an application id', () => {
    const { queryClient, emit } = setup();
    const cached = [{ status: 'Operational' }, item('Operational', 'app-2')];
    queryClient.setQueryData(dashboardKeys.appStatus(), cached);
    emit('AppStatusChanged', { status: 'Outage' });
    expect(queryClient.getQueryData(dashboardKeys.appStatus())).toEqual(cached);
  });

  it('does nothing without a cached list', () => {
    const { queryClient, emit } = setup();
    emit('AppStatusChanged', item('Outage'));
    expect(queryClient.getQueryData(dashboardKeys.appStatus())).toBeUndefined();
  });
});

describe('CommentAdded', () => {
  type CommentPage = components['schemas']['CommentDtoPaged'];
  const comment = (id: string, isInternal = false) => ({
    id,
    incidentId: 'id-1',
    body: id,
    isInternal,
  });
  const cachePages = (queryClient: QueryClient, pages: CommentPage[]) =>
    queryClient.setQueryData<InfiniteData<CommentPage>>(incidentKeys.comments('id-1'), {
      pages,
      pageParams: pages.map(() => null),
    });
  const ids = (queryClient: QueryClient) =>
    queryClient
      .getQueryData<InfiniteData<CommentPage>>(incidentKeys.comments('id-1'))
      ?.pages.flatMap((page) => page.items?.map((item) => item.id));

  it('appends the comment to the last page of a cached list', () => {
    const { queryClient, emit } = setup();
    cachePages(queryClient, [{ items: [comment('a')], nextCursor: null }]);
    emit('CommentAdded', { incidentId: 'id-1', comment: comment('b') });
    expect(ids(queryClient)).toEqual(['a', 'b']);
  });

  it('dedupes by comment id when the event repeats or follows our own 201', () => {
    const { queryClient, emit } = setup();
    cachePages(queryClient, [{ items: [comment('a')], nextCursor: null }]);
    emit('CommentAdded', { incidentId: 'id-1', comment: comment('a') });
    emit('CommentAdded', { incidentId: 'id-1', comment: comment('b') });
    emit('CommentAdded', { incidentId: 'id-1', comment: comment('b') });
    expect(ids(queryClient)).toEqual(['a', 'b']);
  });

  it('leaves an uncached list alone but still counts a public comment', () => {
    const { queryClient, emit } = setup();
    queryClient.setQueryData(incidentKeys.detail('INC-1'), summary({ commentCount: 2 }));
    queryClient.setQueryData<Paged>(incidentKeys.list({ a: 1 }), {
      items: [summary({ commentCount: 2 })],
    });
    emit('CommentAdded', { incidentId: 'id-1', comment: comment('a') });
    expect(queryClient.getQueryData(incidentKeys.comments('id-1'))).toBeUndefined();
    expect(queryClient.getQueryData<Summary>(incidentKeys.detail('INC-1'))?.commentCount).toBe(3);
    expect(
      queryClient.getQueryData<Paged>(incidentKeys.list({ a: 1 }))?.items?.[0].commentCount,
    ).toBe(3);
  });

  it('bumps the count once per comment, not again for a duplicate', () => {
    const { queryClient, emit } = setup();
    queryClient.setQueryData(incidentKeys.detail('INC-1'), summary({ commentCount: 0 }));
    cachePages(queryClient, [{ items: [], nextCursor: null }]);
    emit('CommentAdded', { incidentId: 'id-1', comment: comment('a') });
    emit('CommentAdded', { incidentId: 'id-1', comment: comment('a') });
    expect(queryClient.getQueryData<Summary>(incidentKeys.detail('INC-1'))?.commentCount).toBe(1);
  });

  it('does not count an internal comment', () => {
    const { queryClient, emit } = setup();
    queryClient.setQueryData(incidentKeys.detail('INC-1'), summary({ commentCount: 4 }));
    emit('CommentAdded', { incidentId: 'id-1', comment: comment('a', true) });
    expect(queryClient.getQueryData<Summary>(incidentKeys.detail('INC-1'))?.commentCount).toBe(4);
  });

  it('leaves the pages alone while more are still to load, but counts the comment', () => {
    const { queryClient, emit } = setup();
    queryClient.setQueryData(incidentKeys.detail('INC-1'), summary({ commentCount: 30 }));
    cachePages(queryClient, [{ items: [comment('a')], nextCursor: 'next' }]);
    emit('CommentAdded', { incidentId: 'id-1', comment: comment('z') });
    expect(ids(queryClient)).toEqual(['a']);
    expect(queryClient.getQueryData<Summary>(incidentKeys.detail('INC-1'))?.commentCount).toBe(31);
  });

  it.each([
    [
      'a comment filed under another incident',
      { incidentId: 'id-1', comment: { ...comment('x'), incidentId: 'id-2' } },
    ],
    ['a non-string incident id', { incidentId: 7, comment: comment('x') }],
    ['a comment without an id', { incidentId: 'id-1', comment: { body: 'x', isInternal: false } }],
    ['a comment that is not an object', { incidentId: 'id-1', comment: 'x' }],
  ])('ignores %s', (_name, payload) => {
    const { queryClient, emit } = setup();
    queryClient.setQueryData(incidentKeys.detail('INC-1'), summary({ commentCount: 1 }));
    cachePages(queryClient, [{ items: [], nextCursor: null }]);
    const invalidate = vi.spyOn(queryClient, 'invalidateQueries');
    emit('CommentAdded', payload);
    expect(ids(queryClient)).toEqual([]);
    expect(queryClient.getQueryData<Summary>(incidentKeys.detail('INC-1'))?.commentCount).toBe(1);
    expect(invalidate).not.toHaveBeenCalled();
  });

  it('does not count a comment without isInternal', () => {
    const { queryClient, emit } = setup();
    queryClient.setQueryData(incidentKeys.detail('INC-1'), summary({ commentCount: 1 }));
    emit('CommentAdded', { incidentId: 'id-1', comment: { id: 'a', body: 'a' } });
    expect(queryClient.getQueryData<Summary>(incidentKeys.detail('INC-1'))?.commentCount).toBe(1);
  });

  it('invalidates the history and ignores a payload without an incident or comment', () => {
    const { queryClient, emit } = setup();
    const invalidate = vi.spyOn(queryClient, 'invalidateQueries');
    emit('CommentAdded', { incidentId: 'id-1' });
    emit('CommentAdded', undefined);
    expect(invalidate).not.toHaveBeenCalled();
    emit('CommentAdded', { incidentId: 'id-1', comment: comment('a') });
    expect(invalidate).toHaveBeenCalledWith({ queryKey: incidentKeys.history('id-1') });
  });
});

describe('query key factories', () => {
  it('nest detail and list keys under their prefixes so setQueriesData can match them', () => {
    expect(incidentKeys.detail('INC-1')).toEqual([...incidentKeys.details(), 'INC-1']);
    expect(incidentKeys.list({ status: 'New' }).slice(0, 2)).toEqual([...incidentKeys.lists()]);
    expect(dashboardKeys.summary('7d').slice(0, 2)).toEqual([...dashboardKeys.summaries()]);
    expect(dashboardKeys.appStatus()[0]).toBe('dashboard');
    expect(notificationKeys.list({ unreadOnly: true }).slice(0, 2)).toEqual([
      ...notificationKeys.lists(),
    ]);
  });
});
