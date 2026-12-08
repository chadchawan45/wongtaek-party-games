import type { IncomingMessage, ServerResponse } from 'node:http';

function getValidVipCodes(): Set<string> {
  const raw = process.env.VIP_CODES ?? 'WONGTAEKVIP';
  return new Set(
    raw
      .split(',')
      .map((s) => s.trim().toUpperCase())
      .filter(Boolean)
  );
}

export function handleVipVerifyRequest(req: IncomingMessage, res: ServerResponse): void {
  if (req.method !== 'POST') {
    res.writeHead(405, { 'Content-Type': 'application/json; charset=utf-8' });
    res.end(JSON.stringify({ valid: false, message: 'Method not allowed' }));
    return;
  }

  let body = '';
  req.on('data', (chunk) => {
    body += String(chunk);
    if (body.length > 2048) {
      req.destroy();
    }
  });

  req.on('end', () => {
    try {
      const parsed = JSON.parse(body || '{}') as { code?: unknown };
      const code = typeof parsed.code === 'string' ? parsed.code.trim().toUpperCase() : '';
      const validCodes = getValidVipCodes();

      if (code && validCodes.has(code)) {
        res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
        res.end(
          JSON.stringify({
            valid: true,
            label: 'VIP วงแตก',
          })
        );
        return;
      }

      res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
      res.end(
        JSON.stringify({
          valid: false,
          message: 'รหัส VIP ไม่ถูกต้อง ลองตรวจสอบตัวอักษรอีกครั้ง',
        })
      );
    } catch {
      res.writeHead(400, { 'Content-Type': 'application/json; charset=utf-8' });
      res.end(JSON.stringify({ valid: false, message: 'ข้อมูลไม่ถูกต้อง' }));
    }
  });
}
