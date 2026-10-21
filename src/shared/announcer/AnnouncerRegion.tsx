import type { CSSProperties } from 'react';
import { useAnnouncerStore } from './announcerStore';

const visuallyHidden: CSSProperties = {
  position: 'absolute',
  width: 1,
  height: 1,
  margin: -1,
  padding: 0,
  overflow: 'hidden',
  clip: 'rect(0 0 0 0)',
  whiteSpace: 'nowrap',
  border: 0,
};

/** Visually hidden polite live region (no role, so it never collides with the connection banner's `status`), mounted once in the app layout. */
export function AnnouncerRegion() {
  const message = useAnnouncerStore((state) => state.message);
  const id = useAnnouncerStore((state) => state.id);

  return (
    <div aria-live="polite" aria-atomic="true" style={visuallyHidden}>
      {/* Keyed so a repeated message is re-announced. */}
      <span key={id}>{message}</span>
    </div>
  );
}
