import { downloadUrl } from './downloadUrl';

describe('downloadUrl', () => {
  it('targets the API download route', () => {
    expect(downloadUrl('a91c0000-0000-4000-8000-000000000002')).toBe(
      '/api/v1/attachments/a91c0000-0000-4000-8000-000000000002/download',
    );
  });

  it('encodes the id so it cannot change the path', () => {
    expect(downloadUrl('../me')).toBe('/api/v1/attachments/..%2Fme/download');
  });
});
