import type {
  CurrencyCode,
  OrderStatus,
  PaymentStatus,
  PriceRangeBucket,
  PriceVerificationStatus,
  ProductAvailability,
} from '../../shared/types';

export const CURRENCY_META: Record<CurrencyCode, { symbol: string; label: string; locale: string }> = {
  NGN: { symbol: '₦', label: 'Nigerian Naira (NGN)', locale: 'en-NG' },
};

export function formatMoney(amount: number, _currency: CurrencyCode = 'NGN'): string {
  const safe = Number.isFinite(amount) ? Math.round(amount) : 0;
  return `₦${safe.toLocaleString('en-NG')}`;
}

export function formatNaira(amount: number): string {
  return formatMoney(amount, 'NGN');
}

export const NAIRA_PRICE_RANGES: PriceRangeBucket[] = [
  { id: 'under-100k', label: 'Under ₦100,000', min: 0, max: 99999 },
  { id: '100k-500k', label: '₦100,000–₦500,000', min: 100000, max: 500000 },
  { id: '500k-1m', label: '₦500,000–₦1,000,000', min: 500000, max: 1000000 },
  { id: '1m-5m', label: '₦1,000,000–₦5,000,000', min: 1000000, max: 5000000 },
  { id: '5m-20m', label: '₦5,000,000–₦20,000,000', min: 5000000, max: 20000000 },
  { id: 'above-20m', label: 'Above ₦20,000,000', min: 20000001, max: null },
];

export const AFFORDABLE_PRICE_RANGES: PriceRangeBucket[] = [
  { id: 'aff-35k-55k', label: '₦35,000–₦55,000', min: 35000, max: 55000 },
  { id: 'aff-55k-100k', label: '₦55,000–₦100,000', min: 55000, max: 100000 },
  { id: 'aff-100k-150k', label: '₦100,000–₦150,000', min: 100000, max: 150000 },
  { id: 'aff-150k-250k', label: '₦150,000–₦250,000', min: 150000, max: 250000 },
  { id: 'aff-250k-400k', label: '₦250,000–₦400,000', min: 250000, max: 400000 },
];

export function isValidNigerianPhone(phone: string): boolean {
  const cleaned = phone.replace(/[\s\-()]/g, '');
  // Matches 080/081/070/090/091/071 + 8 digits OR +234 / 234 + 10 digits
  return /^(?:0[789][01]\d{8}|(?:\+?234)[789][01]\d{8})$/.test(cleaned);
}

export function availabilityLabel(status: ProductAvailability): string {
  switch (status) {
    case 'in_stock':
      return 'Available';
    case 'low_stock':
      return 'Limited Stock';
    case 'reserved':
      return 'Reserved';
    case 'out_of_stock':
      return 'Sold Out';
    case 'by_request':
      return 'Available on Order';
    default:
      return 'Available';
  }
}

export function availabilityColorClass(status: ProductAvailability): string {
  switch (status) {
    case 'in_stock':
      return 'text-[#D4AF37]';
    case 'low_stock':
      return 'text-[#E8CF87]';
    case 'reserved':
      return 'text-[#B8BDC6]';
    case 'out_of_stock':
      return 'text-[#D97777]';
    case 'by_request':
      return 'text-[#B8BDC6]';
    default:
      return 'text-[#B8BDC6]';
  }
}

export function orderStatusLabel(status: OrderStatus): string {
  switch (status) {
    case 'pending_review':
      return 'Pending Review';
    case 'approved':
      return 'Approved';
    case 'rejected':
      return 'Rejected';
    case 'processing':
      return 'Processing';
    case 'dispatched':
      return 'Dispatched';
    case 'delivered':
      return 'Delivered';
    default:
      return status;
  }
}

export function orderStatusTone(status: OrderStatus): string {
  switch (status) {
    case 'pending_review':
      return 'text-[#E8CF87] border-[#D4AF37]/30 bg-[#D4AF37]/10';
    case 'approved':
      return 'text-[#89D6A5] border-[#4CA66E]/30 bg-[#4CA66E]/10';
    case 'rejected':
      return 'text-[#E88B8B] border-[#C95C5C]/30 bg-[#C95C5C]/10';
    case 'processing':
      return 'text-[#A7C5EB] border-[#5D8BC4]/30 bg-[#5D8BC4]/10';
    case 'dispatched':
      return 'text-[#D4AF37] border-[#D4AF37]/40 bg-[#D4AF37]/12';
    case 'delivered':
      return 'text-[#89D6A5] border-[#4CA66E]/40 bg-[#4CA66E]/12';
    default:
      return 'text-[#B8BDC6] border-white/15 bg-white/5';
  }
}

export function paymentStatusLabel(status: PaymentStatus): string {
  switch (status) {
    case 'awaiting_payment':
    case 'awaiting_payment_integration':
      return 'Awaiting Payment';
    case 'payment_evidence_submitted':
    case 'pending_verification':
      return 'Payment Evidence Submitted';
    case 'payment_under_review':
      return 'Payment Under Review';
    case 'payment_confirmed':
      return 'Payment Confirmed';
    case 'payment_rejected':
      return 'Payment Rejected';
    case 'refund_pending':
      return 'Refund Pending';
    case 'refunded':
      return 'Refunded';
    default:
      return 'Awaiting Payment';
  }
}

export function paymentStatusTone(status: PaymentStatus): string {
  switch (status) {
    case 'payment_confirmed':
      return 'text-[#89D6A5] border-[#4CA66E]/40 bg-[#4CA66E]/12';
    case 'payment_evidence_submitted':
    case 'pending_verification':
    case 'payment_under_review':
      return 'text-[#A7C5EB] border-[#5D8BC4]/35 bg-[#5D8BC4]/10';
    case 'payment_rejected':
      return 'text-[#E88B8B] border-[#C95C5C]/40 bg-[#C95C5C]/10';
    case 'refund_pending':
    case 'refunded':
      return 'text-[#D2C2E8] border-[#9673C2]/35 bg-[#9673C2]/10';
    default:
      return 'text-[#E8CF87] border-[#D4AF37]/30 bg-[#D4AF37]/10';
  }
}

export function priceStatusLabel(status?: PriceVerificationStatus): string {
  switch (status) {
    case 'approved':
      return 'Approved Selling Price';
    case 'draft_pending_approval':
      return 'Draft — Needs Approval';
    case 'rejected':
      return 'Rejected';
    case 'missing_price':
      return 'Missing Price';
    default:
      return 'Approved';
  }
}

export function generateOrderReference(): string {
  const d = new Date();
  const y = d.getUTCFullYear();
  const m = String(d.getUTCMonth() + 1).padStart(2, '0');
  const day = String(d.getUTCDate()).padStart(2, '0');
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  const rand = new Uint8Array(5);
  crypto.getRandomValues(rand);
  let suffix = '';
  for (let i = 0; i < 5; i++) {
    suffix += chars[rand[i] % chars.length];
  }
  return `MVWC-${y}${m}${day}-${suffix}`;
}

export function safeUrl(url: string): string {
  const trimmed = (url || '').trim();
  if (!trimmed) return '';
  if (trimmed.startsWith('/')) return trimmed;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') return trimmed;
    return '';
  } catch {
    return '';
  }
}

const DEFAULT_RECEIPT_STORAGE_ORIGIN =
  'https://luxury-watch-house-production-9ccb6084.up.railway.app';

export function resolveReceiptImageUrl(url: string, backendOrigin?: string): string {
  const safe = safeUrl(url);
  if (!safe.startsWith('/uploads/evidence/')) return safe;

  const configuredOrigin =
    backendOrigin?.trim() ||
    import.meta.env.VITE_RECEIPT_STORAGE_ORIGIN?.trim() ||
    DEFAULT_RECEIPT_STORAGE_ORIGIN;
  const parsedOrigin = new URL(configuredOrigin);
  if (parsedOrigin.protocol !== 'https:' && parsedOrigin.protocol !== 'http:') {
    throw new Error('VITE_RECEIPT_STORAGE_ORIGIN must use HTTP or HTTPS.');
  }
  return new URL(safe, parsedOrigin.origin).toString();
}

export function slugify(input: string): string {
  return input
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 80);
}

export const NIGERIA_TIMEZONE = 'Africa/Lagos';

export function toDateObject(ts: unknown): Date | null {
  if (!ts) return null;
  if (ts instanceof Date) {
    return Number.isNaN(ts.getTime()) ? null : ts;
  }
  if (typeof ts === 'string' || typeof ts === 'number') {
    const d = new Date(ts);
    return Number.isNaN(d.getTime()) ? null : d;
  }
  if (typeof ts === 'object' && ts !== null) {
    if ('toDate' in ts && typeof (ts as { toDate: () => Date }).toDate === 'function') {
      const d = (ts as { toDate: () => Date }).toDate();
      return Number.isNaN(d.getTime()) ? null : d;
    }
    if ('seconds' in ts && typeof (ts as { seconds: unknown }).seconds === 'number') {
      const secs = (ts as { seconds: number }).seconds;
      const nanos =
        'nanoseconds' in ts && typeof (ts as { nanoseconds: unknown }).nanoseconds === 'number'
          ? (ts as { nanoseconds: number }).nanoseconds
          : 0;
      const d = new Date(secs * 1000 + Math.floor(nanos / 1_000_000));
      return Number.isNaN(d.getTime()) ? null : d;
    }
  }
  return null;
}

export function formatTimestamp(ts: unknown, fallback = 'Just now'): string {
  const d = toDateObject(ts);
  if (!d) return fallback;
  return d.toLocaleString('en-NG', {
    timeZone: NIGERIA_TIMEZONE,
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: true,
  });
}

export function formatLiveClockLagos(nowMs: number): string {
  const d = new Date(nowMs);
  return `${d.toLocaleString('en-NG', {
    timeZone: NIGERIA_TIMEZONE,
    weekday: 'short',
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: true,
  })} WAT`;
}

export function formatDateKeyLagos(ts?: unknown): string {
  const d = ts !== undefined ? toDateObject(ts) : new Date();
  const safe = d || new Date();
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: NIGERIA_TIMEZONE,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(safe);
  const y = parts.find((p) => p.type === 'year')?.value || '2026';
  const m = parts.find((p) => p.type === 'month')?.value || '01';
  const day = parts.find((p) => p.type === 'day')?.value || '01';
  return `${y}-${m}-${day}`;
}

export function formatRelativeTime(ts: unknown, nowMs: number): string {
  const d = toDateObject(ts);
  if (!d) return '—';
  const diffSec = Math.max(0, Math.floor((nowMs - d.getTime()) / 1000));
  if (diffSec < 10) return 'just now';
  if (diffSec < 60) return `${diffSec}s ago`;
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin}m ago`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr}h ago`;
  const diffDay = Math.floor(diffHr / 24);
  return `${diffDay}d ago`;
}

export function timestampToMs(ts: unknown): number {
  const d = toDateObject(ts);
  return d ? d.getTime() : 0;
}

export const NIGERIAN_STATES = [
  'Abia', 'Adamawa', 'Akwa Ibom', 'Anambra', 'Bauchi', 'Bayelsa', 'Benue', 'Borno',
  'Cross River', 'Delta', 'Ebonyi', 'Edo', 'Ekiti', 'Enugu', 'FCT Abuja', 'Gombe',
  'Imo', 'Jigawa', 'Kaduna', 'Kano', 'Katsina', 'Kebbi', 'Kogi', 'Kwara', 'Lagos',
  'Nasarawa', 'Niger', 'Ogun', 'Ondo', 'Osun', 'Oyo', 'Plateau', 'Rivers', 'Sokoto',
  'Taraba', 'Yobe', 'Zamfara',
];
