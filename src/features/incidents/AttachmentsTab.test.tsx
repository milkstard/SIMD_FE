import { fireEvent, screen, within } from '@testing-library/react';
import { useQuery } from '@tanstack/react-query';
import { act } from 'react';
import { incidentKeys } from '@/api/keys';
import {
  cleanAttachment,
  incidentDetail,
  infectedAttachment,
  pendingAttachment,
} from '@/test/msw/fixtures';
import { renderAtIncidentDetail } from '@/test/renderAtIncidentDetail';
import { AttachmentsTab } from './AttachmentsTab';
import type { IncidentDetail } from './useIncident';

afterEach(() => vi.restoreAllMocks());

const withFiles: IncidentDetail = {
  ...incidentDetail,
  attachments: [pendingAttachment, cleanAttachment, infectedAttachment],
};

const row = (name: string) => screen.getByText(name).closest('li') as HTMLElement;
const downloadHref = `/api/v1/attachments/${cleanAttachment.id}/download`;

describe('AttachmentsTab', () => {
  it('lists name, type, size, uploader, time and scan status, in server order', () => {
    renderAtIncidentDetail(<AttachmentsTab incident={withFiles} />);

    const items = screen.getAllByRole('listitem');
    expect(items).toHaveLength(3);
    expect(items[0]).toHaveTextContent('screenshot.png');
    const clean = within(row('server.log'));
    expect(row('server.log')).toHaveTextContent('text/plain · 5.0 MB · Rita Reporter ·');
    expect(row('server.log').querySelector('time')).toHaveAttribute(
      'dateTime',
      cleanAttachment.uploadedAt,
    );
    expect(clean.getByText('Clean')).toBeInTheDocument();
    expect(within(row('screenshot.png')).getByText('Pending')).toBeInTheDocument();
    expect(within(row('payload.json')).getByText('Infected')).toBeInTheDocument();
  });

  it('offers a download link for a Clean file only', () => {
    renderAtIncidentDetail(<AttachmentsTab incident={withFiles} />);

    const links = screen.getAllByRole('link');
    expect(links).toHaveLength(1);
    expect(links[0]).toHaveAccessibleName('Download server.log');
    expect(links[0]).toHaveAttribute('href', downloadHref);
    expect(links[0]).toHaveAttribute('download');
  });

  it('disables the download of a Pending file and says why', () => {
    renderAtIncidentDetail(<AttachmentsTab incident={withFiles} />);

    const button = within(row('screenshot.png')).getByRole('button', {
      name: 'Download screenshot.png',
    });
    expect(button).toBeDisabled();
    expect(button).toHaveAccessibleDescription('Available once the virus scan finishes.');
  });

  it('never offers a download for an Infected file and flags it', () => {
    renderAtIncidentDetail(<AttachmentsTab incident={withFiles} />);

    const infected = within(row('payload.json'));
    expect(infected.queryByRole('link')).not.toBeInTheDocument();
    expect(infected.queryByRole('button')).not.toBeInTheDocument();
    expect(
      infected.getByText('This file failed the virus scan and cannot be downloaded.'),
    ).toBeInTheDocument();
  });

  it('offers no download without a scan status', () => {
    renderAtIncidentDetail(
      <AttachmentsTab
        incident={{ ...incidentDetail, attachments: [{ ...cleanAttachment, scanStatus: undefined }] }}
      />,
    );

    expect(screen.queryByRole('link')).not.toBeInTheDocument();
    expect(screen.queryByRole('button')).not.toBeInTheDocument();
  });

  it('leaves the download to the browser: no fetch and no blob', () => {
    const fetchSpy = vi.spyOn(globalThis, 'fetch');
    const blobSpy = vi.spyOn(Response.prototype, 'blob');
    renderAtIncidentDetail(<AttachmentsTab incident={withFiles} />);
    const link = screen.getByRole('link', { name: 'Download server.log' });
    // jsdom cannot navigate; stop the default action after React has seen the click.
    link.addEventListener('click', (event) => event.preventDefault());

    fireEvent.click(link);

    expect(fetchSpy).not.toHaveBeenCalled();
    expect(blobSpy).not.toHaveBeenCalled();
  });

  it('enables the link when a refetched incident reports the file Clean, without polling', async () => {
    const fetchSpy = vi.spyOn(globalThis, 'fetch');
    function Cached() {
      const { data } = useQuery<IncidentDetail>({
        queryKey: incidentKeys.detail('INC-1042'),
        queryFn: () => Promise.reject(new Error('not requested')),
        enabled: false,
        initialData: { ...incidentDetail, attachments: [pendingAttachment] },
      });
      return <AttachmentsTab incident={data} />;
    }
    const { queryClient } = renderAtIncidentDetail(<Cached />);
    expect(screen.queryByRole('link')).not.toBeInTheDocument();

    await act(async () => {
      queryClient.setQueryData(incidentKeys.detail('INC-1042'), {
        ...incidentDetail,
        attachments: [{ ...pendingAttachment, scanStatus: 'Clean' }],
      });
    });

    expect(await screen.findByRole('link', { name: 'Download screenshot.png' })).toBeInTheDocument();
    expect(fetchSpy).not.toHaveBeenCalled();
  });

  it('shows an empty state without attachments', () => {
    renderAtIncidentDetail(<AttachmentsTab incident={incidentDetail} />);

    expect(screen.getByText('No attachments')).toBeInTheDocument();
    expect(screen.queryByRole('list')).not.toBeInTheDocument();
  });
});
