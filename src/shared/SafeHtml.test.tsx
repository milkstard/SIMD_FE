import { render, screen } from '@testing-library/react';
import { SafeHtml } from './SafeHtml';
import { sanitizeHtml } from './sanitizeHtml';

describe('SafeHtml', () => {
  it('keeps allowed formatting', () => {
    render(<SafeHtml html="<p>Hello <strong>world</strong></p>" />);
    expect(screen.getByText('world').tagName).toBe('STRONG');
  });

  it('strips scripts, handlers and unsafe links', () => {
    const out = sanitizeHtml(
      '<p onclick="x()">a</p><script>alert(1)</script><img src=x onerror="alert(1)"><a href="javascript:alert(1)">bad</a><iframe src="//e"></iframe>',
    );
    expect(out).not.toMatch(/script|onclick|onerror|img|javascript|iframe/i);
    expect(out).toContain('bad');
  });

  it('opens http links safely', () => {
    render(<SafeHtml html='<a href="https://example.com">docs</a>' />);
    const link = screen.getByRole('link', { name: 'docs' });
    expect(link).toHaveAttribute('rel', 'noopener noreferrer');
    expect(link).toHaveAttribute('target', '_blank');
  });
});
