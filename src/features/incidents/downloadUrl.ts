import { config } from '@/app/config';

/**
 * Plain link target for `GET /attachments/{id}/download` (302 to a short-lived SAS URL). The browser navigates
 * there itself, so the file is never fetched or buffered by the app.
 */
export const downloadUrl = (id: string) =>
  `${config.apiBaseUrl}/attachments/${encodeURIComponent(id)}/download`;
