import { EmptyState } from '@/shared/EmptyState';
import { AttachmentList } from './AttachmentList';
import type { IncidentDetail } from './useIncident';

/** The report's files. Scan status updates when the incident is refetched; there is no polling. */
export function AttachmentsTab({ incident }: { incident: IncidentDetail }) {
  const attachments = incident.attachments ?? [];

  if (attachments.length === 0) {
    return <EmptyState title="No attachments" description="This incident was reported without files." />;
  }
  return <AttachmentList attachments={attachments} label="Report attachments" />;
}
