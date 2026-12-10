import type { components } from '@/api/generated/schema';

export const checkoutApp: components['schemas']['ApplicationDto'] = {
  id: 'b3f1c1f0-0000-4000-8000-000000000001',
  name: 'Checkout',
  code: 'CHECKOUT',
  environments: ['Production', 'UAT'],
  isActive: true,
};

export const catalogApp: components['schemas']['ApplicationDto'] = {
  id: 'b3f1c1f0-0000-4000-8000-000000000002',
  name: 'Catalog',
  code: 'CATALOG',
  environments: ['Development'],
  isActive: true,
};

export const createdIncident: components['schemas']['IncidentDetailDto'] = {
  id: '8f2c0000-0000-4000-8000-000000000001',
  number: 'INC-1042',
  title: 'Checkout fails with 500 after payment',
  status: 'New',
  rowVersion: 'AAAAAAAAB9E=',
};

export const pendingAttachment: components['schemas']['AttachmentDto'] = {
  id: 'a91c0000-0000-4000-8000-000000000001',
  fileName: 'screenshot.png',
  contentType: 'image/png',
  sizeBytes: 2048,
  scanStatus: 'Pending',
  uploadedBy: {
    id: 'f00d0000-0000-4000-8000-000000000001',
    displayName: 'Rita Reporter',
    email: 'rita@example.com',
  },
  uploadedAt: '2026-10-18T09:40:00Z',
};

export const cleanAttachment: components['schemas']['AttachmentDto'] = {
  ...pendingAttachment,
  id: 'a91c0000-0000-4000-8000-000000000002',
  fileName: 'server.log',
  contentType: 'text/plain',
  sizeBytes: 5 * 1024 * 1024,
  scanStatus: 'Clean',
};

export const infectedAttachment: components['schemas']['AttachmentDto'] = {
  ...pendingAttachment,
  id: 'a91c0000-0000-4000-8000-000000000003',
  fileName: 'payload.json',
  contentType: 'application/json',
  scanStatus: 'Infected',
};

const similarStatuses = ['New', 'Triaged', 'InProgress', 'OnHold', 'Reopened', 'New'] as const;

/** Six matches: the hints cap the list at five. */
export const similarIncidents: components['schemas']['IncidentSummaryDto'][] = similarStatuses.map(
  (status, index) => ({
    id: `5e1a0000-0000-4000-8000-00000000000${index + 1}`,
    number: `INC-${2001 + index}`,
    title: `Checkout error variant ${index + 1}`,
    status,
  }),
);

export const currentUser: components['schemas']['CurrentUserDto'] = {
  id: 'c0de0000-0000-4000-8000-000000000001',
  displayName: 'Ada Responder',
  email: 'ada@example.com',
  roles: ['Responder'],
  teamIds: ['7ea40000-0000-4000-8000-000000000001'],
};

/** Full detail for INC-1042, served by `GET /incidents/INC-1042`. Spread it to vary a field in a test. */
export const incidentDetail: components['schemas']['IncidentDetailDto'] = {
  ...createdIncident,
  application: { id: checkoutApp.id, name: checkoutApp.name, code: checkoutApp.code },
  environment: 'Production',
  severity: 'High',
  priority: 'P2',
  status: 'Triaged',
  source: 'Manual',
  reporter: {
    id: 'f00d0000-0000-4000-8000-000000000001',
    displayName: 'Rita Reporter',
    email: 'rita@example.com',
  },
  assignee: { id: currentUser.id, displayName: currentUser.displayName, email: currentUser.email },
  assignedTeam: { id: 'ea400000-0000-4000-8000-000000000001', name: 'Payments' },
  createdAt: '2026-10-18T09:40:00Z',
  updatedAt: '2026-10-18T10:15:00Z',
  ackDueAt: '2026-10-18T10:40:00Z',
  resolveDueAt: '2026-10-18T13:40:00Z',
  isSlaBreached: false,
  commentCount: 0,
  description: '<p>Since 09:40 users see an <strong>error page</strong> after paying.</p>',
  stepsToReproduce: '1. Add item\n2. Pay with card\n3. Error page',
  attachments: [],
  allowedTransitions: ['InProgress', 'OnHold'],
  canEdit: true,
  canAssign: true,
};

const listSeverities = ['Critical', 'High', 'Medium', 'Low'] as const;
const listStatuses = [
  'New',
  'Triaged',
  'InProgress',
  'OnHold',
  'Resolved',
  'Reopened',
  'Closed',
] as const;

/** Deterministic list row `index` (0-based): number INC-3001, INC-3002, ... newest first. */
export function incidentSummary(index: number): components['schemas']['IncidentSummaryDto'] {
  return {
    id: `1c1d0000-0000-4000-8000-${String(index + 1).padStart(12, '0')}`,
    number: `INC-${3001 + index}`,
    title: `List incident ${index + 1}`,
    severity: listSeverities[index % listSeverities.length],
    status: listStatuses[index % listStatuses.length],
    isSlaBreached: index % 5 === 0,
    application:
      index % 2 === 0
        ? { id: checkoutApp.id, name: checkoutApp.name, code: checkoutApp.code }
        : { id: catalogApp.id, name: catalogApp.name, code: catalogApp.code },
    assignee:
      index % 3 === 0
        ? undefined
        : { id: currentUser.id, displayName: currentUser.displayName, email: currentUser.email },
    createdAt: new Date(Date.UTC(2026, 9, 18, 12, 0, 0) - index * 60_000).toISOString(),
    resolveDueAt: new Date(Date.UTC(2026, 9, 18, 16, 0, 0) - index * 60_000).toISOString(),
    updatedAt: new Date(Date.UTC(2026, 9, 18, 12, 0, 0) - index * 60_000).toISOString(),
  };
}

export const LIST_TOTAL = 60;
export const listIncidents = Array.from({ length: LIST_TOTAL }, (_, index) =>
  incidentSummary(index),
);

/** `count` deterministic rows (INC-3001 ...) for tests that need more than the default list. */
export const manyIncidents = (count: number) =>
  Array.from({ length: count }, (_, index) => incidentSummary(index));

const rita = incidentDetail.reporter;

/** Comments of INC-1042, oldest first: one public (HTML body), one internal. */
export const publicComment: components['schemas']['CommentDto'] = {
  id: 'c0aa0000-0000-4000-8000-000000000001',
  incidentId: incidentDetail.id,
  author: rita,
  body: '<p>Still failing for <strong>card</strong> payments.</p>',
  isInternal: false,
  attachments: [],
  createdAt: '2026-10-18T09:50:00Z',
  editedAt: null,
};

export const internalComment: components['schemas']['CommentDto'] = {
  id: 'c0aa0000-0000-4000-8000-000000000002',
  incidentId: incidentDetail.id,
  author: { id: currentUser.id, displayName: currentUser.displayName, email: currentUser.email },
  body: '<p>Gateway timeout suspected, do not share.</p>',
  isInternal: true,
  attachments: [],
  createdAt: '2026-10-18T10:00:00Z',
  editedAt: null,
};

export const incidentComments = [publicComment, internalComment];

/** Newest first; the second entry is made by the system (no actor). */
export const historyEntries: components['schemas']['HistoryEntryDto'][] = [
  {
    id: 'f1570000-0000-4000-8000-000000000002',
    actor: { id: currentUser.id, displayName: currentUser.displayName, email: currentUser.email },
    field: 'Status',
    oldValue: 'New',
    newValue: 'Triaged',
    note: null,
    at: '2026-10-18T10:15:00Z',
  },
  {
    id: 'f1570000-0000-4000-8000-000000000001',
    actor: undefined,
    field: 'SLA breached',
    oldValue: null,
    newValue: 'No',
    note: 'Checked by the SLA job',
    at: '2026-10-18T09:41:00Z',
  },
];

export const dashboardSummary: components['schemas']['DashboardSummaryDto'] = {
  range: '7d',
  generatedAt: '2026-10-19T09:40:00Z',
  openTotal: 42,
  unassigned: 7,
  slaBreached: 3,
  openBySeverity: { Critical: 2, High: 8, Medium: 20, Low: 12 },
  openByApplication: [
    {
      application: { id: checkoutApp.id, name: 'Checkout', code: 'CHECKOUT' },
      open: 30,
      critical: 2,
    },
    { application: { id: catalogApp.id, name: 'Catalog', code: 'CATALOG' }, open: 12, critical: 0 },
  ],
  mttaMinutes: 12.5,
  mttrMinutes: 102.4,
  trend: Array.from({ length: 7 }, (_, day) => ({
    date: `2026-10-${13 + day}`,
    reported: day + 1,
    resolved: day,
  })),
};

export const appStatusItems: components['schemas']['AppStatusItemDto'][] = [
  {
    application: { id: checkoutApp.id, name: 'Checkout', code: 'CHECKOUT' },
    status: 'Outage',
    openIncidents: 30,
    worstOpenSeverity: 'Critical',
    since: '2026-10-19T08:00:00Z',
  },
  {
    application: { id: catalogApp.id, name: 'Catalog', code: 'CATALOG' },
    status: 'Degraded',
    openIncidents: 12,
    worstOpenSeverity: 'High',
    since: '2026-10-18T22:15:00Z',
  },
  {
    application: { id: 'b3f1c1f0-0000-4000-8000-000000000003', name: 'Search', code: 'SEARCH' },
    status: 'Operational',
    openIncidents: 0,
    worstOpenSeverity: undefined,
    since: null,
  },
];

/** Headline numbers differ from the 7-day summary, so a 30d value leaking into the KPIs would show. */
export const dashboardSummary30d: components['schemas']['DashboardSummaryDto'] = {
  ...dashboardSummary,
  range: '30d',
  openTotal: 99,
  unassigned: 88,
  slaBreached: 77,
  openBySeverity: { Critical: 9, High: 19, Medium: 29, Low: 39 },
  trend: Array.from({ length: 30 }, (_, day) => ({
    date: new Date(Date.UTC(2026, 8, 20 + day)).toISOString().slice(0, 10),
    reported: (day % 5) + 1,
    resolved: day % 4,
  })),
};
