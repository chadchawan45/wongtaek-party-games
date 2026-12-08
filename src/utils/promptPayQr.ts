/**
 * Standard Thai EMVCo PromptPay QR Payload Generator (CRC-16/CCITT-FALSE).
 * Supports:
 * - 10-digit Thai mobile number (e.g. 0812345678 -> Tag 01, 0066812345678)
 * - 13-digit National ID / Tax ID (Tag 02)
 * - 15-digit e-Wallet ID including TrueMoney Wallet 14000... (Tag 03)
 */

function tlv(tag: string, value: string): string {
  const len = String(value.length).padStart(2, '0');
  return `${tag}${len}${value}`;
}

function crc16CcittFalse(input: string): string {
  let crc = 0xffff;
  for (let i = 0; i < input.length; i++) {
    crc ^= input.charCodeAt(i) << 8;
    for (let bit = 0; bit < 8; bit++) {
      if ((crc & 0x8000) !== 0) {
        crc = ((crc << 1) ^ 0x1021) & 0xffff;
      } else {
        crc = (crc << 1) & 0xffff;
      }
    }
  }
  return crc.toString(16).toUpperCase().padStart(4, '0');
}

export function normalizePromptPayId(raw: string): string {
  return raw.replace(/\D/g, '');
}

export function detectPromptPayType(raw: string): 'ewallet' | 'mobile' | 'natid' | null {
  const digits = normalizePromptPayId(raw);
  if (digits.length === 15) return 'ewallet';
  if (digits.length === 13) return 'natid';
  if (digits.length === 10 && digits.startsWith('0')) return 'mobile';
  if (digits.length === 11 && digits.startsWith('66')) return 'mobile';
  return null;
}

export function buildPromptPayPayload(rawId: string, amountThb?: number): string | null {
  const digits = normalizePromptPayId(rawId);
  let targetSubTag = '';
  let formattedTarget = '';

  if (digits.length === 15) {
    // TrueMoney e-Wallet ID (15 digits)
    targetSubTag = '03';
    formattedTarget = digits;
  } else if (digits.length === 13) {
    // National ID / Tax ID (13 digits)
    targetSubTag = '02';
    formattedTarget = digits;
  } else if (digits.length === 10 && digits.startsWith('0')) {
    // Thai mobile number -> 0066 + 9 digits
    targetSubTag = '01';
    formattedTarget = `0066${digits.slice(1)}`;
  } else if (digits.length === 11 && digits.startsWith('66')) {
    targetSubTag = '01';
    formattedTarget = `00${digits}`;
  } else {
    return null;
  }

  const hasAmount = typeof amountThb === 'number' && Number.isFinite(amountThb) && amountThb > 0;
  const merchantAccount =
    tlv('00', 'A000000677010111') + tlv(targetSubTag, formattedTarget);

  const chunks: string[] = [
    tlv('00', '01'), // Payload Format Indicator
    tlv('01', hasAmount ? '12' : '11'), // 12 = Dynamic (locked amount), 11 = Static
    tlv('29', merchantAccount),
    tlv('58', 'TH'),
    tlv('53', '764'), // THB
  ];

  if (hasAmount) {
    chunks.push(tlv('54', amountThb.toFixed(2)));
  }

  const withoutCrc = `${chunks.join('')}6304`;
  return `${withoutCrc}${crc16CcittFalse(withoutCrc)}`;
}

export function formatPromptPayDisplay(raw: string): string {
  const d = normalizePromptPayId(raw);
  if (d.length === 15) {
    return `${d.slice(0, 5)}-${d.slice(5, 10)}-${d.slice(10)}`;
  }
  if (d.length === 10) {
    return `${d.slice(0, 3)}-${d.slice(3, 6)}-${d.slice(6)}`;
  }
  if (d.length === 13) {
    return `${d.slice(0, 1)}-${d.slice(1, 5)}-${d.slice(5, 10)}-${d.slice(10, 12)}-${d.slice(12)}`;
  }
  return raw.trim();
}
