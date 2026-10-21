import { QueryClient } from '@tanstack/react-query';
import { incidentKeys } from '@/api/keys';
import { incidentDetail } from '@/test/msw/fixtures';
import { ifMatchFor, patchIncident, restoreIncident, settleIncident, snapshotIncident } from './incidentCache';

const row = { id: incidentDetail.id, number: 'INC-1042', status: 'Triaged', title: 'T' };
const other = { id: 'other', number: 'INC-1', status: 'New', title: 'O' };
const infinite = { pages: [{ items: [row, other], nextCursor: null }], pageParams: [null] };
const single = { items: [row, other], nextCursor: null, totalCount: null };

function setup() {
  const queryClient = new QueryClient();
  queryClient.setQueryData(incidentKeys.detail('INC-1042'), incidentDetail);
  queryClient.setQueryData(incidentKeys.list({ a: 1 }), infinite);
  queryClient.setQueryData(incidentKeys.list({ a: 2 }), single);
  return queryClient;
}

type Row = { status: string };
const infiniteStatuses = (queryClient: QueryClient) =>
  queryClient.getQueryData<{ pages: { items: Row[] }[] }>(incidentKeys.list({ a: 1 }))?.pages[0]?.items.map((i) => i.status);
const singleStatuses = (queryClient: QueryClient) =>
  queryClient.getQueryData<{ items: Row[] }>(incidentKeys.list({ a: 2 }))?.items.map((i) => i.status);

describe('incidentCache', () => {
  it('patches the detail and only this incident in infinite and single-page lists', () => {
    const queryClient = setup();
    patchIncident(queryClient, incidentDetail, { status: 'InProgress', allowedTransitions: [] });

    expect(queryClient.getQueryData<typeof incidentDetail>(incidentKeys.detail('INC-1042'))).toMatchObject({
      status: 'InProgress',
      allowedTransitions: [],
    });
    expect(infiniteStatuses(queryClient)).toEqual(['InProgress', 'New']);
    expect(singleStatuses(queryClient)).toEqual(['InProgress', 'New']);
    // List rows have no `allowedTransitions`.
    expect(
      queryClient.getQueryData<{ pages: { items: object[] }[] }>(incidentKeys.list({ a: 1 }))?.pages[0]?.items[0],
    ).not.toHaveProperty('allowedTransitions');
  });

  it('restores what the snapshot held', async () => {
    const queryClient = setup();
    const snapshot = await snapshotIncident(queryClient, 'INC-1042');
    patchIncident(queryClient, incidentDetail, { status: 'Closed' });
    restoreIncident(queryClient, 'INC-1042', snapshot);

    expect(queryClient.getQueryData<typeof incidentDetail>(incidentKeys.detail('INC-1042'))?.status).toBe('Triaged');
    expect(infiniteStatuses(queryClient)).toEqual(['Triaged', 'New']);
  });

  it('settles with the server detail and its rowVersion', () => {
    const queryClient = setup();
    settleIncident(queryClient, { ...incidentDetail, status: 'Resolved', rowVersion: 'NEW=' });

    expect(queryClient.getQueryData<typeof incidentDetail>(incidentKeys.detail('INC-1042'))?.rowVersion).toBe('NEW=');
    expect(singleStatuses(queryClient)).toEqual(['Resolved', 'New']);
  });

  it('refuses to build If-Match without a rowVersion', () => {
    expect(() => ifMatchFor(new QueryClient(), { ...incidentDetail, rowVersion: undefined })).toThrow(/rowVersion/);
  });

  it('builds If-Match from the cached rowVersion, falling back to the prop', () => {
    const queryClient = setup();
    queryClient.setQueryData(incidentKeys.detail('INC-1042'), { ...incidentDetail, rowVersion: 'CACHED=' });
    expect(ifMatchFor(queryClient, incidentDetail)).toBe('"CACHED="');
    expect(ifMatchFor(new QueryClient(), incidentDetail)).toBe(`"${incidentDetail.rowVersion}"`);
  });
});
