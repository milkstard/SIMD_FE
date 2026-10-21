import { Box, Tab, Tabs } from '@mui/material';
import { useState } from 'react';
import { EmptyState } from '@/shared/EmptyState';
import { CommentsTab } from './CommentsTab';
import { HistoryTab } from './HistoryTab';
import type { IncidentDetail } from './useIncident';

const TABS = [
  { id: 'comments', label: 'Comments' },
  { id: 'history', label: 'History' },
  { id: 'attachments', label: 'Attachments' },
] as const;

type TabId = (typeof TABS)[number]['id'];

/** Tab container; 07_03 / 07_04 replace the placeholder panels (they receive `incident` for its id and rowVersion). */
export function IncidentTabs({ incident }: { incident: IncidentDetail }) {
  const [active, setActive] = useState<TabId>('comments');
  const prefix = `incident-${incident.id ?? 'detail'}`;

  return (
    <Box>
      <Tabs
        value={active}
        onChange={(_event, value: TabId) => setActive(value)}
        aria-label="Incident details"
      >
        {TABS.map((tab) => (
          <Tab
            key={tab.id}
            value={tab.id}
            label={tab.label}
            id={`${prefix}-tab-${tab.id}`}
            aria-controls={`${prefix}-panel-${tab.id}`}
          />
        ))}
      </Tabs>
      {TABS.map((tab) => (
        <Box
          key={tab.id}
          role="tabpanel"
          hidden={active !== tab.id}
          id={`${prefix}-panel-${tab.id}`}
          aria-labelledby={`${prefix}-tab-${tab.id}`}
          sx={{ pt: 3 }}
        >
          {active === tab.id && tab.id === 'comments' && <CommentsTab incidentId={incident.id} />}
          {active === tab.id && tab.id === 'history' && <HistoryTab incidentId={incident.id} />}
          {active === tab.id && tab.id === 'attachments' && (
            <EmptyState title={tab.label} description="Attachments arrive with FE-07.04." />
          )}
        </Box>
      ))}
    </Box>
  );
}
