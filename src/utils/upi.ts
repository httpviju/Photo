export const DEFAULT_UPI_ID = '6352475937@okbizaxis';
export const DEFAULT_UPI_PAYEE_NAME = 'Photo 4x6 Print';
export const DEFAULT_SUPPORT_WHATSAPP = '+91 6352475937';

const UPI_ID_REGEX = /^[a-zA-Z0-9._-]{2,100}@[a-zA-Z0-9.-]{2,64}$/;

export function isValidUpiId(upiId: string): boolean {
  return UPI_ID_REGEX.test(upiId.trim());
}

export interface BuildUpiPayLinkParams {
  upiId: string;
  payeeName?: string;
  amountInr: number;
  note?: string;
}

export function buildUpiPayLink({
  upiId,
  payeeName,
  amountInr,
  note,
}: BuildUpiPayLinkParams): string {
  const cleanUpi = upiId.trim();
  if (!isValidUpiId(cleanUpi)) return '';

  const safeAmount = Math.max(0, Number(amountInr) || 0);
  const safeName = (payeeName || DEFAULT_UPI_PAYEE_NAME).trim().slice(0, 80);
  const safeNote = (note || 'Photo 4x6 Print Subscription').trim().slice(0, 80);

  const params = new URLSearchParams();
  params.set('pa', cleanUpi);
  params.set('pn', safeName);
  if (safeAmount > 0) {
    params.set('am', safeAmount.toFixed(2));
  }
  params.set('cu', 'INR');
  params.set('tn', safeNote);

  return `upi://pay?${params.toString()}`;
}

export function generatePaymentVerificationCode(): string {
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  const randomValues = new Uint8Array(6);
  crypto.getRandomValues(randomValues);
  const chars = Array.from(randomValues, (v) => alphabet[v % alphabet.length]);
  return `P4X6-${chars.join('')}`;
}

export interface ParsedPaymentInfo {
  codes: string[];
  utrs: string[];
  amounts: number[];
}

export function parsePaymentText(rawText: string): ParsedPaymentInfo {
  const text = (rawText || '').slice(0, 4000);

  const codeMatches = text.match(/P4X6-[A-Z0-9]{6}/gi) || [];
  const codes = Array.from(new Set(codeMatches.map((c) => c.toUpperCase())));

  const utrMatches = text.match(/(?<!\d)\d{12}(?!\d)/g) || [];
  const utrs = Array.from(new Set(utrMatches));

  const amounts: number[] = [];
  const amountRegex = /(?:₹|rs\.?|inr)\s*([\d,]+(?:\.\d{1,2})?)/gi;
  let match: RegExpExecArray | null;
  while ((match = amountRegex.exec(text)) !== null) {
    const val = parseFloat(match[1].replace(/,/g, ''));
    if (!Number.isNaN(val) && val > 0 && val <= 1000000) {
      amounts.push(val);
    }
  }

  return { codes, utrs, amounts };
}

