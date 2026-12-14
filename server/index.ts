import { createApp, startServer, type StartedServer } from './app';
import { RoomStore } from './roomStore';
import { attachWsHub, type WsHubHandle } from './wsHub';

export { createApp, startServer, RoomStore, attachWsHub };
export type { StartedServer, WsHubHandle };

if (require.main === module) {
  const port = Number(process.env.PORT) || 3000;
  const host = process.env.HOST || '0.0.0.0';

  startServer(port, host)
    .then((started) => {
      console.log(`[Sip & Spill] Server listening on http://${host}:${started.port}`);

      const shutdown = async (signal: string) => {
        console.log(`[Sip & Spill] Received ${signal}, shutting down...`);
        try {
          await started.close();
        } finally {
          process.exit(0);
        }
      };

      process.once('SIGINT', () => {
        void shutdown('SIGINT');
      });
      process.once('SIGTERM', () => {
        void shutdown('SIGTERM');
      });
    })
    .catch((err) => {
      console.error('[Sip & Spill] Failed to start server:', err);
      process.exit(1);
    });
}
