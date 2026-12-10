import * as client from '@/api/client';
import { config } from '@/app/config';
import { createConnection } from './createConnection';

// The real builder can't resolve a relative hub URL outside a browser, so record the calls on a fake.
const builder = vi.hoisted(() => ({
  withUrl: vi.fn(),
  withAutomaticReconnect: vi.fn(),
  configureLogging: vi.fn(),
  build: vi.fn(() => ({ fake: true })),
}));
vi.mock('@microsoft/signalr', () => ({
  LogLevel: { Information: 2, Warning: 3 },
  HubConnectionBuilder: class {
    withUrl(...args: unknown[]) {
      builder.withUrl(...args);
      return this;
    }
    withAutomaticReconnect() {
      builder.withAutomaticReconnect();
      return this;
    }
    configureLogging(level: unknown) {
      builder.configureLogging(level);
      return this;
    }
    build() {
      return builder.build();
    }
  },
}));

describe('createConnection', () => {
  it('logs warnings and above only, so the token-bearing URL is never printed', () => {
    createConnection();
    expect(builder.configureLogging).toHaveBeenCalledWith(3); // LogLevel.Warning
  });

  it('targets the hub with automatic reconnect and the MSAL token factory', async () => {
    vi.spyOn(client, 'getToken').mockResolvedValue('token-1');

    const connection = createConnection();

    expect(connection).toEqual({ fake: true });
    expect(builder.withAutomaticReconnect).toHaveBeenCalledTimes(1);
    const [url, options] = builder.withUrl.mock.calls[0] as [
      string,
      { accessTokenFactory: () => Promise<string> },
    ];
    expect(url).toBe(config.hubUrl);
    await expect(options.accessTokenFactory()).resolves.toBe('token-1');
  });
});
