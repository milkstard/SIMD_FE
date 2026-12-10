import { HubConnectionBuilder, LogLevel, type HubConnection } from '@microsoft/signalr';
import { getToken } from '@/api/client';
import { config } from '@/app/config';

/** Builds the app's one hub connection. Kept separate so tests can replace it. */
export function createConnection(): HubConnection {
  return (
    new HubConnectionBuilder()
      .withUrl(config.hubUrl, { accessTokenFactory: () => getToken() })
      .withAutomaticReconnect()
      // The default level logs the WebSocket URL, access token included, to the browser console.
      .configureLogging(LogLevel.Warning)
      .build()
  );
}
