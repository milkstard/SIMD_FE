import { act, render, screen } from '@testing-library/react';
import { AnnouncerRegion } from './AnnouncerRegion';
import { useAnnouncerStore } from './announcerStore';

describe('AnnouncerRegion', () => {
  it('is an empty polite live region until something is announced', () => {
    render(<AnnouncerRegion />);
    const region = document.querySelector('[aria-live]');
    expect(region).toHaveAttribute('aria-live', 'polite');
    expect(region).toHaveTextContent('');
  });

  it('shows announcements and re-announces identical text', () => {
    render(<AnnouncerRegion />);
    act(() => useAnnouncerStore.getState().announce('Critical'));
    const first = screen.getByText('Critical');
    act(() => useAnnouncerStore.getState().announce('Critical'));
    expect(screen.getByText('Critical')).not.toBe(first);
  });
});
