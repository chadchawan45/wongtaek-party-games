import type { PaymentSecretsConfig } from '../src/types/admin.ts';

export interface SlipVerifyResult {
  ok: boolean;
  transRef?: string;
  amount?: number;
  senderName?: string;
  receiverName?: string;
  errorMessage?: string;
}

function decodeDataUrlToBuffer(dataUrl: string): { buffer: Buffer; mime: string; ext: string } | null {
  const match = dataUrl.match(/^data:(image\/(?:jpeg|jpg|png|webp));base64,([A-Za-z0-9+/=]+)$/);
  if (!match) return null;
  const mime = match[1] === 'image/jpg' ? 'image/jpeg' : match[1];
  const ext = mime === 'image/png' ? 'png' : mime === 'image/webp' ? 'webp' : 'jpg';
  const buffer = Buffer.from(match[2], 'base64');
  if (buffer.length === 0 || buffer.length > 4 * 1024 * 1024) return null;
  return { buffer, mime, ext };
}

function normalizeNameForMatch(s: string): string {
  return s
    .toLowerCase()
    .replace(/^(นาย|นางสาว|นาง|น\.ส\.|ด\.ช\.|ด\.ญ\.|mr\.?|mrs\.?|ms\.?|miss)\s*/gi, '')
    .replace(/[\s.\-_]+/g, '');
}

function receiverMatches(expectedName: string, actualNames: (string | undefined | null)[]): boolean {
  const normExpected = normalizeNameForMatch(expectedName);
  if (!normExpected || normExpected.length < 2) return true;
  const expectedParts = expectedName
    .trim()
    .split(/\s+/)
    .map((p) => normalizeNameForMatch(p))
    .filter((p) => p.length >= 2);

  for (const actual of actualNames) {
    if (!actual) continue;
    const normActual = normalizeNameForMatch(actual);
    if (!normActual) continue;
    if (normActual.includes(normExpected) || normExpected.includes(normActual)) {
      return true;
    }
    // Match first name token (bank slips often mask surname like "นาย สมชาย พ***")
    if (expectedParts.length > 0 && normActual.includes(expectedParts[0])) {
      return true;
    }
  }
  return false;
}

export async function verifyThaiPaymentSlip(params: {
  slipDataUrl: string;
  expectedAmount: number;
  expectedReceiverName: string;
  secrets: PaymentSecretsConfig;
}): Promise<SlipVerifyResult> {
  const { slipDataUrl, expectedAmount, expectedReceiverName, secrets } = params;
  const decoded = decodeDataUrlToBuffer(slipDataUrl);
  if (!decoded) {
    return { ok: false, errorMessage: 'ไฟล์รูปสลิปไม่ถูกต้อง (รองรับ JPG / PNG / WEBP ขนาดไม่เกิน 4MB)' };
  }

  const apiKey = secrets.slipApiKey.trim();
  if (!apiKey) {
    return { ok: false, errorMessage: 'ยังไม่ได้ตั้งค่า API Key สำหรับตรวจสลิปอัตโนมัติ' };
  }

  const blob = new Blob([new Uint8Array(decoded.buffer)], { type: decoded.mime });

  // ==================== EASYSLIP ====================
  if (secrets.slipProvider === 'easyslip') {
    const form = new FormData();
    form.append('file', blob, `slip.${decoded.ext}`);

    const res = await fetch('https://developer.easyslip.com/api/v1/verify', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${apiKey}`,
      },
      body: form,
    });

    const json = (await res.json().catch(() => ({}))) as {
      status?: number;
      message?: string;
      data?: {
        transRef?: string;
        amount?: { amount?: number };
        sender?: { account?: { name?: { th?: string; en?: string } } };
        receiver?: { account?: { name?: { th?: string; en?: string } } };
      };
    };

    if (!res.ok || json.status !== 200 || !json.data) {
      if (json.message === 'duplicate_slip') {
        return { ok: false, errorMessage: 'สลิปนี้ถูกใช้งานไปแล้ว ไม่สามารถใช้ซ้ำได้' };
      }
      return {
        ok: false,
        errorMessage: 'ไม่พบข้อมูล QR บนสลิป กรุณาอัปโหลดรูปสลิปเต็มใบที่ชัดเจน',
      };
    }

    const amount = Number(json.data.amount?.amount ?? 0);
    const transRef = String(json.data.transRef ?? '').trim();
    const senderName =
      json.data.sender?.account?.name?.th || json.data.sender?.account?.name?.en || undefined;
    const recvTh = json.data.receiver?.account?.name?.th;
    const recvEn = json.data.receiver?.account?.name?.en;

    if (!transRef) {
      return { ok: false, errorMessage: 'ไม่พบรหัสอ้างอิงธุรกรรมบนสลิป' };
    }
    if (amount + 0.001 < expectedAmount) {
      return {
        ok: false,
        errorMessage: `ยอดโอนบนสลิป (${amount.toFixed(2)} บาท) น้อยกว่าราคาแพ็กเกจ (${expectedAmount} บาท)`,
      };
    }
    if (
      secrets.verifyReceiverName &&
      expectedReceiverName.trim() &&
      !receiverMatches(expectedReceiverName, [recvTh, recvEn])
    ) {
      return {
        ok: false,
        errorMessage: 'ชื่อบัญชีผู้รับบนสลิปไม่ตรงกับบัญชีของร้าน กรุณาตรวจสอบอีกครั้ง',
      };
    }

    return {
      ok: true,
      transRef,
      amount,
      senderName,
      receiverName: recvTh || recvEn,
    };
  }

  // ==================== SLIPOK ====================
  if (secrets.slipProvider === 'slipok') {
    const branchId = secrets.slipOkBranchId.trim();
    if (!branchId) {
      return { ok: false, errorMessage: 'ยังไม่ได้ตั้งค่า SlipOK Branch ID ในระบบหลังบ้าน' };
    }

    const form = new FormData();
    form.append('files', blob, `slip.${decoded.ext}`);
    form.append('log', 'true');
    form.append('amount', String(expectedAmount));

    const res = await fetch(
      `https://api.slipok.com/api/line/apikey/${encodeURIComponent(branchId)}`,
      {
        method: 'POST',
        headers: {
          'x-authorization': apiKey,
        },
        body: form,
      }
    );

    const json = (await res.json().catch(() => ({}))) as {
      success?: boolean;
      code?: number;
      message?: string;
      data?: {
        transRef?: string;
        amount?: number;
        sender?: { displayName?: string; name?: string };
        receiver?: { displayName?: string; name?: string };
      };
    };

    if (!res.ok || !json.success || !json.data) {
      if (json.code === 1012) {
        return { ok: false, errorMessage: 'สลิปนี้ถูกใช้งานไปแล้ว ไม่สามารถใช้ซ้ำได้' };
      }
      if (json.code === 1013) {
        return {
          ok: false,
          errorMessage: `ยอดเงินบนสลิปไม่ตรงกับราคาแพ็กเกจ (${expectedAmount} บาท)`,
        };
      }
      if (json.code === 1014) {
        return { ok: false, errorMessage: 'บัญชีผู้รับบนสลิปไม่ตรงกับบัญชีของร้าน' };
      }
      return {
        ok: false,
        errorMessage: json.message || 'ตรวจสอบสลิปไม่ผ่าน กรุณาใช้รูปสลิปเต็มใบที่มี QR Code ชัดเจน',
      };
    }

    const amount = Number(json.data.amount ?? 0);
    const transRef = String(json.data.transRef ?? '').trim();
    const senderName = json.data.sender?.displayName || json.data.sender?.name || undefined;
    const recvDisplay = json.data.receiver?.displayName;
    const recvName = json.data.receiver?.name;

    if (!transRef) {
      return { ok: false, errorMessage: 'ไม่พบรหัสอ้างอิงธุรกรรมบนสลิป' };
    }
    if (amount + 0.001 < expectedAmount) {
      return {
        ok: false,
        errorMessage: `ยอดโอนบนสลิป (${amount.toFixed(2)} บาท) น้อยกว่าราคาแพ็กเกจ (${expectedAmount} บาท)`,
      };
    }
    if (
      secrets.verifyReceiverName &&
      expectedReceiverName.trim() &&
      !receiverMatches(expectedReceiverName, [recvDisplay, recvName])
    ) {
      return {
        ok: false,
        errorMessage: 'ชื่อบัญชีผู้รับบนสลิปไม่ตรงกับบัญชีของร้าน กรุณาตรวจสอบอีกครั้ง',
      };
    }

    return {
      ok: true,
      transRef,
      amount,
      senderName,
      receiverName: recvDisplay || recvName,
    };
  }

  return { ok: false, errorMessage: 'โหมดตรวจสลิปไม่รองรับ' };
}
