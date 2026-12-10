import { ThemeProvider } from '@mui/material';
import { render, screen } from '@testing-library/react';
import { theme } from '@/app/theme';
import type { AppStatus } from '@/types/appStatus';
import { AppStatusLabel } from './AppStatusLabel';

const renderLabel = (status: AppStatus | undefined) =>
  render(
    <ThemeProvider theme={theme}>
      <AppStatusLabel status={status} />
    </ThemeProvider>,
  );

describe('AppStatusLabel', () => {
  it.each([
    ['Operational', 'CheckCircleOutlinedIcon'],
    ['Degraded', 'ChangeHistoryOutlinedIcon'],
    ['Outage', 'ReportOutlinedIcon'],
  ] as const)('shows %s as a word and a glyph', (status, glyph) => {
    renderLabel(status);
    expect(screen.getByText(status)).toBeInTheDocument();
    expect(screen.getByTestId(glyph)).toBeInTheDocument();
  });

  it.each([
    ['Maintenance', 'Maintenance'],
    ['constructor', 'constructor'],
    [undefined, 'Unknown'],
  ])('stays neutral for %s', (status, word) => {
    renderLabel(status as AppStatus | undefined);
    expect(screen.getByText(word)).toBeInTheDocument();
    expect(screen.getByTestId('HelpOutlineOutlinedIcon')).toBeInTheDocument();
  });
});
