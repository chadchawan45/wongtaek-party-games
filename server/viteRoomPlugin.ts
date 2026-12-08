import type { IncomingMessage, Server as HttpServer } from 'node:http';
import type { Duplex } from 'node:stream';
import type { Plugin } from 'vite';
import { WebSocketServer } from 'ws';
import { getLanIpv4Addresses, RoomEngine } from './roomEngine.ts';
import { adminStore } from './adminStore.ts';
import { handleBackendApi } from './adminApi.ts';

function attachRoomServer(httpServer: HttpServer | null, portFallback: number) {
  if (!httpServer) return null;
  void adminStore.ready();
  const engine = new RoomEngine();
  const wss = new WebSocketServer({ noServer: true });

  wss.on('connection', (ws) => {
    engine.handleConnection(ws);
  });

  const handleUpgrade = (req: IncomingMessage, socket: Duplex, head: Buffer) => {
    const url = req.url ?? '';
    if (!url.startsWith('/ws')) return;
    wss.handleUpgrade(req, socket, head, (ws) => {
      wss.emit('connection', ws, req);
    });
  };

  httpServer.on('upgrade', handleUpgrade);
  httpServer.on('close', () => {
    engine.destroy();
    wss.close();
  });

  const getNetInfo = (req: IncomingMessage) => {
    const addr = httpServer.address();
    const port = typeof addr === 'object' && addr ? addr.port : portFallback;
    const hostHeader = req.headers.host ?? `localhost:${port}`;
    const lanIps = getLanIpv4Addresses();
    return {
      port,
      hostHeader,
      lanUrls: lanIps.map((ip) => `http://${ip}:${port}`),
    };
  };

  return { engine, getNetInfo };
}

export function roomServerPlugin(): Plugin {
  return {
    name: 'wongtaek-room-ws',
    configureServer(server) {
      const attached = attachRoomServer(server.httpServer as HttpServer | null, 5173);
      server.middlewares.use('/api/network-info', (req, res) => {
        res.setHeader('Content-Type', 'application/json');
        res.end(JSON.stringify(attached ? attached.getNetInfo(req) : { lanUrls: [] }));
      });
      server.middlewares.use((req, res, next) => {
        if (attached && handleBackendApi(req, res, attached.engine)) {
          return;
        }
        next();
      });
    },
    configurePreviewServer(server) {
      const attached = attachRoomServer(server.httpServer as HttpServer | null, 4173);
      server.middlewares.use('/api/network-info', (req, res) => {
        res.setHeader('Content-Type', 'application/json');
        res.end(JSON.stringify(attached ? attached.getNetInfo(req) : { lanUrls: [] }));
      });
      server.middlewares.use((req, res, next) => {
        if (attached && handleBackendApi(req, res, attached.engine)) {
          return;
        }
        next();
      });
    },
  };
}
