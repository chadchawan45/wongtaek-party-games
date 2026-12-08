import { CARD_RANKS, DEFAULT_OHANA_RULES } from '../src/data/ohanaData.ts';

interface RouteSeoMeta {
  title: string;
  description: string;
  canonicalPath: string;
  robots?: string;
  bodyHtml?: string;
}

function escapeHtml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function buildGuideHtml(): string {
  const cardRows = CARD_RANKS.map((rank) => {
    const r = DEFAULT_OHANA_RULES[rank];
    return `<li><strong>ไพ่ ${escapeHtml(rank)} — ${escapeHtml(r.title)}:</strong> ${escapeHtml(r.description)}</li>`;
  }).join('');

  return `
<main style="max-width:680px;margin:0 auto;padding:24px 16px;font-family:'IBM Plex Sans Thai',sans-serif;color:#f6f3ff;background:#0b0816;line-height:1.7">
  <h1 style="color:#ffd166">วิธีเล่น &amp; กติกาครบทั้ง 7 เกม — WONG TAEK วงแตก</h1>
  <p>คู่มือกติกาเกมปาร์ตี้ภาษาไทยฉบับสมบูรณ์ เล่นได้ทั้งบนมือถือเครื่องเดียวและโหมดห้องออนไลน์ 4 หลักไม่ต้องโหลดแอป</p>
  <h2 style="color:#ffd166">1. กติกาไพ่วงแตก (King's Cup) ครบทั้ง 13 หน้าไพ่ A–K</h2>
  <ul>${cardRows}</ul>
  <h2 style="color:#ffd166">2. สายลับในวง (Find the Spy)</h2>
  <p>ทุกคนในวงจะได้รับสถานที่ลับเดียวกันยกเว้นสายลับ (SPY) ผลัดกันถามคำถามจับพิรุธเพื่อโหวตหาสายลับก่อนหมดเวลา</p>
  <h2 style="color:#ffd166">3. กล้าหรือท้า (Truth or Dare)</h2>
  <p>เลือกระดับความแรงได้ครบทั้งสายฮาเบาๆ สายปั่นวง และสายแซ่บ 18+ เลือกตอบความจริงหรือทำคำท้า หากไม่กล้าต้องรับบทลงโทษ</p>
  <h2 style="color:#ffd166">4. ไม่เคย...เลย (Never Have I Ever)</h2>
  <p>เปิดประโยค "ฉันไม่เคย..." ทีละข้อ ใครที่เคยทำต้องสารภาพและรับบทลงโทษของวง</p>
  <h2 style="color:#ffd166">5. ใครมีแนวโน้มสุด (Most Likely To)</h2>
  <p>อ่านโจทย์แล้วนับ 3-2-1 โหวตหาเพื่อนที่ตรงกับประโยคนั้นที่สุด รองรับโหมดโหวตลับบนมือถือแต่ละเครื่อง</p>
  <h2 style="color:#ffd166">6. ระเบิดเวลา (Time Bomb)</h2>
  <p>พูดคำที่ตรงกับหมวดหมู่ห้ามซ้ำแล้วรีบส่งต่อก่อนระเบิดเวลาจะดัง ใครถือคามือตอนระเบิดแพ้ทันที</p>
  <h2 style="color:#ffd166">7. วงล้อวัดดวง (Party Wheel)</h2>
  <p>หมุนวงล้อสุ่มบทลงโทษ สุ่มชื่อเพื่อน หรือกำหนดช่องเองได้สูงสุด 14 ช่อง</p>
  <nav style="margin-top:20px;display:flex;gap:16px;flex-wrap:wrap">
    <a href="/" style="color:#ffd166">กลับหน้าแรก</a>
    <a href="/privacy" style="color:#ffd166">นโยบายความเป็นส่วนตัว</a>
    <a href="/about" style="color:#ffd166">เกี่ยวกับเรา</a>
  </nav>
</main>`;
}

function buildPrivacyHtml(): string {
  return `
<main style="max-width:680px;margin:0 auto;padding:24px 16px;font-family:'IBM Plex Sans Thai',sans-serif;color:#f6f3ff;background:#0b0816;line-height:1.7">
  <h1 style="color:#ffd166">นโยบายความเป็นส่วนตัว (Privacy Policy) — WONG TAEK วงแตก</h1>
  <p>เว็บไซต์ WONG TAEK (วงแตก) ให้ความสำคัญกับความเป็นส่วนตัวของผู้ใช้งาน เอกสารนี้อธิบายการจัดเก็บและใช้งานข้อมูลเมื่อท่านเข้าเล่นเกมบนเว็บไซต์</p>
  <h2 style="color:#ffd166">1. ข้อมูลที่จัดเก็บ</h2>
  <p>เว็บไซต์ไม่บังคับสมัครสมาชิก ไม่เก็บอีเมลหรือข้อมูลระบุตัวตน การตั้งค่ารายชื่อผู้เล่นและสถานะ VIP เก็บไว้ใน Local Storage บนอุปกรณ์ของท่าน ส่วนห้องออนไลน์ 4 หลักเก็บข้อมูลในหน่วยความจำชั่วคราวและลบออกเมื่อจบห้อง</p>
  <h2 style="color:#ffd166">2. คุกกี้และโฆษณา (Google AdSense)</h2>
  <p>เว็บไซต์อาจแสดงโฆษณาผ่านผู้ให้บริการบุคคลที่สาม เช่น Google AdSense ซึ่งอาจใช้คุกกี้เพื่อแสดงโฆษณาที่เหมาะสม ท่านสามารถจัดการการตั้งค่าโฆษณาได้ที่ Google Ads Settings</p>
  <h2 style="color:#ffd166">3. การเล่นอย่างรับผิดชอบ</h2>
  <p>เกมทั้งหมดออกแบบเพื่อความบันเทิงและรองรับบทลงโทษปลอดแอลกอฮอล์ เช่น ดื่มน้ำเปล่า วิดพื้น หรือตอบคำถาม โปรดสังสรรค์อย่างรับผิดชอบและไม่ขับขี่ขณะมึนเมา</p>
  <nav style="margin-top:20px;display:flex;gap:16px;flex-wrap:wrap">
    <a href="/" style="color:#ffd166">กลับหน้าแรก</a>
    <a href="/guide" style="color:#ffd166">วิธีเล่น &amp; กติกา</a>
    <a href="/about" style="color:#ffd166">เกี่ยวกับเรา</a>
  </nav>
</main>`;
}

function buildTermsHtml(): string {
  return `
<main style="max-width:680px;margin:0 auto;padding:24px 16px;font-family:'IBM Plex Sans Thai',sans-serif;color:#f6f3ff;background:#0b0816;line-height:1.7">
  <h1 style="color:#ffd166">ข้อกำหนดการใช้งาน (Terms of Service) — WONG TAEK วงแตก</h1>
  <p>เกมทั้งหมดบนเว็บไซต์ WONG TAEK (วงแตก) จัดทำขึ้นเพื่อความบันเทิงเท่านั้น โปรดสังสรรค์อย่างรับผิดชอบและปฏิบัติตามกฎหมาย</p>
  <h2 style="color:#ffd166">เงื่อนไขแพ็กเกจ VIP</h2>
  <p>รหัส VIP สามารถย้ายเครื่องได้ตลอดเวลาโดยใช้งานพร้อมกันได้ทีละ 1 เครื่อง เมื่อกรอกรหัสบนเครื่องใหม่ เครื่องเดิมจะถูกตัดสิทธิ์อัตโนมัติ แพ็กเกจแบบจำกัดวันจะนับเวลาตั้งแต่เปิดใช้งานครั้งแรก</p>
  <nav style="margin-top:20px;display:flex;gap:16px;flex-wrap:wrap">
    <a href="/" style="color:#ffd166">กลับหน้าแรก</a>
    <a href="/privacy" style="color:#ffd166">นโยบายความเป็นส่วนตัว</a>
    <a href="/about" style="color:#ffd166">เกี่ยวกับเรา</a>
  </nav>
</main>`;
}

function buildAboutHtml(): string {
  return `
<main style="max-width:680px;margin:0 auto;padding:24px 16px;font-family:'IBM Plex Sans Thai',sans-serif;color:#f6f3ff;background:#0b0816;line-height:1.7">
  <h1 style="color:#ffd166">เกี่ยวกับ WONG TAEK (วงแตก)</h1>
  <p>WONG TAEK (วงแตก) คือเว็บแอปเกมปาร์ตี้ภาษาไทยที่สร้างขึ้นเพื่อให้กลุ่มเพื่อนเปิดเล่นได้ทันทีบนมือถือโดยไม่ต้องโหลดแอป รวม 7 เกมยอดฮิตพร้อมระบบห้อง 4 หลักซิงก์สดทุกหน้าจอ</p>
  <p>รองรับการเล่นฟรีทุกหมวดเกม พร้อมแพ็กเกจ VIP ที่ขยายคลังคำถาม เพิ่มสมาชิกได้สูงสุด 16 คน และซ่อนโฆษณาทั้งหมด</p>
  <nav style="margin-top:20px;display:flex;gap:16px;flex-wrap:wrap">
    <a href="/" style="color:#ffd166">กลับหน้าแรก</a>
    <a href="/guide" style="color:#ffd166">วิธีเล่น &amp; กติกา</a>
    <a href="/privacy" style="color:#ffd166">นโยบายความเป็นส่วนตัว</a>
  </nav>
</main>`;
}

function buildVipHtml(): string {
  return `
<main style="max-width:680px;margin:0 auto;padding:24px 16px;font-family:'IBM Plex Sans Thai',sans-serif;color:#f6f3ff;background:#0b0816;line-height:1.7">
  <h1 style="color:#ffd166">อัปเกรด VIP วงแตก — เริ่มต้น 20 บาท</h1>
  <p>ปลดล็อกคลังคำถาม 50 ข้อต่อรอบ เพิ่มสมาชิกได้สูงสุด 16 คน เพิ่มโจทย์ลงกองเองได้ไม่จำกัด และปิดโฆษณาทั้งหมด</p>
  <ul>
    <li>VIP 1 วัน — 20 บาท</li>
    <li>VIP 7 วัน — 49 บาท</li>
    <li>VIP 30 วัน — 89 บาท</li>
    <li>VIP ถาวร — 199 บาท</li>
  </ul>
  <p><a href="/" style="color:#ffd166">กลับหน้าแรก</a></p>
</main>`;
}

const ROUTE_META: Record<string, RouteSeoMeta> = {
  '/guide': {
    title: 'วิธีเล่น & กติกาเกมไพ่วงแตก (King’s Cup) และ 7 เกมปาร์ตี้ | WONG TAEK วงแตก',
    description:
      'คู่มือกติกาไพ่วงแตก (King’s Cup) ครบทั้ง 13 ใบ A–K พร้อมวิธีเล่นสายลับในวง กล้าหรือท้า ไม่เคย...เลย ใครมีแนวโน้มสุด ระเบิดเวลา และวงล้อวัดดวง',
    canonicalPath: '/guide',
    bodyHtml: buildGuideHtml(),
  },
  '/privacy': {
    title: 'นโยบายความเป็นส่วนตัว (Privacy Policy) | WONG TAEK วงแตก',
    description:
      'นโยบายความเป็นส่วนตัว การจัดเก็บข้อมูล Local Storage ห้องออนไลน์ชั่วคราว และการใช้งานคุกกี้ของเว็บไซต์ WONG TAEK วงแตก',
    canonicalPath: '/privacy',
    bodyHtml: buildPrivacyHtml(),
  },
  '/terms': {
    title: 'ข้อกำหนดการใช้งาน (Terms of Service) | WONG TAEK วงแตก',
    description:
      'ข้อกำหนดการใช้งาน เงื่อนไขแพ็กเกจ VIP 1 เครื่องพร้อมกัน นโยบายการคืนเงิน และการเล่นอย่างรับผิดชอบของ WONG TAEK วงแตก',
    canonicalPath: '/terms',
    bodyHtml: buildTermsHtml(),
  },
  '/about': {
    title: 'เกี่ยวกับเรา | WONG TAEK วงแตก — รวม 7 เกมปาร์ตี้เล่นบนมือถือ',
    description:
      'ทำความรู้จัก WONG TAEK วงแตก เว็บเกมปาร์ตี้ภาษาไทยเล่นฟรีบนมือถือไม่ต้องโหลดแอป พร้อมโหมดห้อง 4 หลักซิงก์สด',
    canonicalPath: '/about',
    bodyHtml: buildAboutHtml(),
  },
  '/vip': {
    title: 'แพ็กเกจ VIP วงแตก เริ่มต้น 20 บาท | WONG TAEK วงแตก',
    description:
      'อัปเกรด VIP วงแตก 1 วัน 20.- / 7 วัน 49.- / 30 วัน 89.- / ถาวร 199.- ขยายคำถาม 50 ข้อ รองรับ 16 คน และซ่อนโฆษณา',
    canonicalPath: '/vip',
    bodyHtml: buildVipHtml(),
  },
  '/admin': {
    title: 'ระบบหลังบ้าน | WONG TAEK วงแตก',
    description: 'ระบบจัดการหลังบ้าน WONG TAEK',
    canonicalPath: '/admin',
    robots: 'noindex, nofollow',
    bodyHtml:
      '<main style="max-width:480px;margin:40px auto;padding:16px;color:#f6f3ff;background:#0b0816;font-family:sans-serif"><h1>ระบบหลังบ้าน WONG TAEK</h1></main>',
  },
};

export function renderSeoHtml(templateHtml: string, rawPathname: string, origin: string): string {
  const cleanOrigin = origin.replace(/\/+$/, '');
  const cleanPath = rawPathname.replace(/\/+$/, '') || '/';
  const meta = ROUTE_META[cleanPath];

  let html = templateHtml.replaceAll('https://wongtaek-party-games.onrender.com', cleanOrigin);

  if (!meta) {
    return html;
  }

  const fullUrl = `${cleanOrigin}${meta.canonicalPath}`;
  html = html.replace(/<title>[\s\S]*?<\/title>/, `<title>${escapeHtml(meta.title)}</title>`);
  html = html.replace(
    /<meta\s+name="description"\s+content="[^"]*"\s*\/>/,
    `<meta name="description" content="${escapeHtml(meta.description)}" />`
  );
  html = html.replace(
    /<link\s+rel="canonical"\s+href="[^"]*"\s*\/>/,
    `<link rel="canonical" href="${escapeHtml(fullUrl)}" />`
  );
  html = html.replace(
    /<meta\s+property="og:url"\s+content="[^"]*"\s*\/>/,
    `<meta property="og:url" content="${escapeHtml(fullUrl)}" />`
  );
  html = html.replace(
    /<meta\s+property="og:title"\s+content="[^"]*"\s*\/>/,
    `<meta property="og:title" content="${escapeHtml(meta.title)}" />`
  );
  html = html.replace(
    /<meta\s+property="og:description"\s+content="[^"]*"\s*\/>/,
    `<meta property="og:description" content="${escapeHtml(meta.description)}" />`
  );
  html = html.replace(
    /<meta\s+name="twitter:title"\s+content="[^"]*"\s*\/>/,
    `<meta name="twitter:title" content="${escapeHtml(meta.title)}" />`
  );
  html = html.replace(
    /<meta\s+name="twitter:description"\s+content="[^"]*"\s*\/>/,
    `<meta name="twitter:description" content="${escapeHtml(meta.description)}" />`
  );

  if (meta.robots) {
    html = html.replace(
      /<meta\s+name="robots"\s+content="[^"]*"\s*\/>/,
      `<meta name="robots" content="${escapeHtml(meta.robots)}" />`
    );
  }

  if (meta.bodyHtml) {
    html = html.replace(
      /<!--SSR_CONTENT_START-->[\s\S]*?<!--SSR_CONTENT_END-->/,
      `<!--SSR_CONTENT_START-->${meta.bodyHtml}<!--SSR_CONTENT_END-->`
    );
  }

  return html;
}
