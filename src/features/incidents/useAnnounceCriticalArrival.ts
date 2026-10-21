import { useEffect, useRef } from 'react';
import { useAnnouncerStore } from '@/shared/announcer/announcerStore';
import type { IncidentDetail } from './useIncident';

/**
 * Announces once when the open incident becomes a Critical `New` one through a live update. The first value seen
 * (initial load, or navigating to the incident) is only remembered, never announced.
 */
export function useAnnounceCriticalArrival(incident: IncidentDetail | undefined) {
  const seen = useRef<{ id: string | undefined; arrived: boolean } | null>(null);
  const announce = useAnnouncerStore((state) => state.announce);

  const loaded = incident !== undefined;
  const id = incident?.id;
  const arrived = incident?.severity === 'Critical' && incident.status === 'New';
  const text = `New critical incident ${incident?.number ?? ''}: ${incident?.title ?? ''}`;

  useEffect(() => {
    if (!loaded) return;
    const previous = seen.current;
    seen.current = { id, arrived };
    if (previous && previous.id === id && !previous.arrived && arrived) announce(text);
    // `text` changes with the title; only a change of the id or the derived flag may announce.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [loaded, id, arrived, announce]);
}
