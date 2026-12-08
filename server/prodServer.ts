import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { WebSocketServer } from 'ws';
import { getLanIpv4Addresses, RoomEngine } from './roomEngine.ts';
import { adminStore } from './adminStore.ts';
import { handleBackendApi } from './adminApi.ts';
import { renderSeoHtml } from './seoRenderer.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const distDir = path.resolve(__dirname, '..', 'dist');
const indexHtmlPath = path.join(distDir, 'index.html');
const PORT = Number(process.env.PORT ?? 3000);
const DEFAULT_PUBLIC_ORIGIN = 'https://wongtaek-party-games.onrender.com';

const MIME_TYPES: Record<string, string> = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.ico': 'image/x-icon',
  '.woff2': 'font/woff2',
  '.txt': 'text/plain; charset=utf-8',
  '.xml': 'application/xml; charset=utf-8',
  '.webmanifest': 'application/manifest+json; charset=utf-8',
};

let cachedIndexHtml: string | null = null;

function readIndexTemplate(): string | null {
  if (cachedIndexHtml) return cachedIndexHtml;
  if (!fs.existsSync(indexHtmlPath)) return null;
  cachedIndexHtml = fs.readFileSync(indexHtmlPath, 'utf8');
  return cachedIndexHtml;
}

function resolvePublicOrigin(req: http.IncomingMessage): string {
  const envOrigin = process.env.PUBLIC_ORIGIN?.trim();
  if (envOrigin) return envOrigin.replace(/\/+$/, '');
  const host = req.headers.host?.trim();
  if (host && !host.startsWith('localhost') && !host.startsWith('127.0.0.1')) {
    const protoHeader = req.headers['x-forwarded-proto'];
    const proto =
      typeof protoHeader === 'string' && protoHeader.split(',')[0].trim() === 'http'
        ? 'http'
        : 'https';
    return `${proto}://${host}`;
  }
  return DEFAULT_PUBLIC_ORIGIN;
}

void adminStore.ready();

const engine = new RoomEngine();
const wss = new WebSocketServer({ noServer: true });
wss.on('connection', (ws) => engine.handleConnection(ws));

const server = http.createServer((req, res) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'DENY');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');

  const reqUrl = new URL(req.url ?? '/', `http://${req.headers.host ?? 'localhost'}`);
  const method = (req.method ?? 'GET').toUpperCase();

  // Lightweight health endpoint for UptimeRobot / cron keep-alive pings
  if (reqUrl.pathname === '/api/health' || reqUrl.pathname === '/healthz') {
    res.writeHead(200, {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store',
    });
    if (method === 'HEAD') {
      res.end();
      return;
    }
    res.end(
      JSON.stringify({
        ok: true,
        uptimeSec: Math.round(process.uptime()),
        liveRooms: engine.getLiveRoomsSummary().length,
        storageMode: adminStore.storageMode,
      })
    );
    return;
  }

  if (reqUrl.pathname === '/api/network-info') {
    const lanIps = getLanIpv4Addresses();
    res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
    res.end(
      JSON.stringify({
        port: PORT,
        lanUrls: lanIps.map((ip) => `http://${ip}:${PORT}`),
      })
    );
    return;
  }

  if (handleBackendApi(req, res, engine, reqUrl.pathname)) {
    return;
  }

  // Static files inside dist/
  const candidatePath = path.join(distDir, reqUrl.pathname === '/' ? '' : reqUrl.pathname);
  const isStaticAsset =
    reqUrl.pathname !== '/' &&
    candidatePath.startsWith(distDir) &&
    fs.existsSync(candidatePath) &&
    !fs.statSync(candidatePath).isDirectory();

  if (isStaticAsset) {
    const ext = path.extname(candidatePath).toLowerCase();
    const cacheControl = reqUrl.pathname.startsWith('/assets/')
      ? 'public, max-age=31536000, immutable'
      : reqUrl.pathname.startsWith('/art/')
        ? 'public, max-age=86400'
        : 'public, max-age=3600';
    res.writeHead(200, {
      'Content-Type': MIME_TYPES[ext] ?? 'application/octet-stream',
      'Cache-Control': cacheControl,
    });
    if (method === 'HEAD') {
      res.end();
      return;
    }
    fs.createReadStream(candidatePath).pipe(res);
    return;
  }

  // SPA HTML routes with pre-rendered SEO content & absolute Open Graph metadata
  const template = readIndexTemplate();
  if (!template) {
    res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.end('Run "npm run build" first to generate dist/.');
    return;
  }

  const origin = resolvePublicOrigin(req);
  const renderedHtml = renderSeoHtml(template, reqUrl.pathname, origin);
  res.writeHead(200, {
    'Content-Type': 'text/html; charset=utf-8',
    'Cache-Control': 'no-cache',
  });
  if (method === 'HEAD') {
    res.end();
    return;
  }
  res.end(renderedHtml);
});

server.on('upgrade', (req, socket, head) => {
  if (!(req.url ?? '').startsWith('/ws')) {
    socket.destroy();
    return;
  }
  wss.handleUpgrade(req, socket, head, (ws) => {
    wss.emit('connection', ws, req);
  });
});

server.listen(PORT, '0.0.0.0', () => {
  console.log(`\n🍻 WONG TAEK Party Server running on:`);
  console.log(`   Local:   http://localhost:${PORT}`);
  console.log(`   Admin:   http://localhost:${PORT}/admin`);
  console.log(`   Health:  http://localhost:${PORT}/api/health`);
  for (const ip of getLanIpv4Addresses()) {
    console.log(`   Network: http://${ip}:${PORT}`);
  }
});
