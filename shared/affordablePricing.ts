import type { ProductRecord } from './types';

export const AFFORDABLE_MIN_NGN = 45_000;
export const AFFORDABLE_MAX_NGN = 250_000;
export const AFFORDABLE_ID_PREFIX = 'val-';
export const EXECUTIVE_ID_PREFIX = 'lwh-exec-';
export const EXECUTIVE_PRICE_THRESHOLD_NGN = 300_000;
export const LOW_BUDGET_DELIVERY_FEE_NGN = 4_500;

export function isAffordableProductId(id: string): boolean {
  return id.startsWith(AFFORDABLE_ID_PREFIX);
}

export function stripAffordablePrefix(id: string): string {
  return isAffordableProductId(id) ? id.slice(AFFORDABLE_ID_PREFIX.length) : id;
}

export function isLowBudgetWatch(params: {
  productId: string;
  unitPrice: number;
  tier?: string;
}): boolean {
  const { productId, unitPrice, tier } = params;
  if (!productId || productId.startsWith(EXECUTIVE_ID_PREFIX)) return false;
  if (!Number.isFinite(unitPrice) || unitPrice <= 0 || unitPrice >= EXECUTIVE_PRICE_THRESHOLD_NGN) {
    return false;
  }
  return (
    isAffordableProductId(productId) ||
    productId.startsWith('mvwc-aff-') ||
    productId.startsWith('ladies-') ||
    tier === 'affordable'
  );
}

export function computeLowBudgetDeliveryFee(
  items: Array<{ productId: string; unitPrice: number; quantity: number; tier?: string }>,
): { fee: number; lowBudgetCount: number } {
  let lowBudgetCount = 0;
  for (const item of items) {
    if (
      isLowBudgetWatch({
        productId: item.productId,
        unitPrice: item.unitPrice,
        tier: item.tier,
      })
    ) {
      const qty = Math.max(0, Math.floor(Number(item.quantity) || 0));
      lowBudgetCount += qty;
    }
  }
  return {
    fee: lowBudgetCount > 0 ? LOW_BUDGET_DELIVERY_FEE_NGN : 0,
    lowBudgetCount,
  };
}

export function resolveOrderDeliveryFee(
  baseShippingFee: number,
  shippingId: string,
  lowBudgetFee: number,
): number {
  const normalizedBase = Number.isFinite(baseShippingFee) ? Math.max(0, Math.round(baseShippingFee)) : 0;
  if (normalizedBase > 0) return normalizedBase;
  if (shippingId === 'private-pickup') return 0;
  return Math.max(0, Math.round(lowBudgetFee));
}

export function computeAffordableBounds(items: Array<{ price: number }>): {
  minLux: number;
  maxLux: number;
} {
  const positive = items.map((i) => i.price).filter((p) => Number.isFinite(p) && p > 0);
  if (positive.length === 0) {
    return { minLux: 45_000, maxLux: 250_000_000 };
  }
  let minLux = positive[0];
  let maxLux = positive[0];
  for (const p of positive) {
    if (p < minLux) minLux = p;
    if (p > maxLux) maxLux = p;
  }
  return { minLux, maxLux };
}

/**
 * Deterministic log-scale mapping from luxury NGN prices onto [₦45,000, ₦250,000]
 * rounded to clean ₦5,000 increments. Shared identically by frontend & server.ts
 * so checkout total verification always matches displayed prices.
 */
export function computeAffordablePrice(
  luxuryPrice: number,
  minLux: number,
  maxLux: number,
): number {
  if (!Number.isFinite(luxuryPrice) || luxuryPrice <= 0) return AFFORDABLE_MIN_NGN;

  const logMin = Math.log10(Math.max(10_000, minLux));
  const logMax = Math.log10(Math.max(minLux + 1, maxLux));
  const span = Math.max(0.001, logMax - logMin);
  const t = Math.max(0, Math.min(1, (Math.log10(Math.max(10_000, luxuryPrice)) - logMin) / span));

  const raw = AFFORDABLE_MIN_NGN + t * (AFFORDABLE_MAX_NGN - AFFORDABLE_MIN_NGN);
  const rounded = Math.round(raw / 5_000) * 5_000;
  const clamped = Math.max(AFFORDABLE_MIN_NGN, Math.min(AFFORDABLE_MAX_NGN, rounded));
  // Ensure the affordable tier never exceeds the luxury price for low-priced everyday watches
  return Math.max(AFFORDABLE_MIN_NGN, Math.min(clamped, Math.max(AFFORDABLE_MIN_NGN, Math.round(luxuryPrice))));
}

export function buildAffordableVariant(
  product: ProductRecord,
  minLux: number,
  maxLux: number,
): ProductRecord {
  const affordablePrice = computeAffordablePrice(product.price, minLux, maxLux);
  return {
    ...product,
    id: `${AFFORDABLE_ID_PREFIX}${product.id}`,
    baseProductId: product.id,
    priceTier: 'affordable',
    price: affordablePrice,
    currency: 'NGN',
    availability: 'by_request',
    stockQuantity: Math.max(5, product.stockQuantity || 5),
    description: `${product.brandName} ${product.name} — Signature Collection (${product.caseDiameter || 'Standard'} case, ${product.dialColor ? `${product.dialColor} dial, ` : ''}${product.braceletDetails || 'classic bracelet'}). Curated by Luxury Watch House (owned by Mr. Victory). Final edition grade, specifications, and availability are confirmed before bank transfer.`,
    authenticityInfo: `Luxury Watch House — Signature Collection (owned by Mr. Victory). This curated listing uses the reference watch photograph for style comparison and is not sold as a factory-certified boutique original. Final finish, movement grade, and actual unit photos are confirmed before payment.`,
    sourceCurrency: undefined,
    sourcePrice: undefined,
    sourceExchangeRate: undefined,
    sourceName: 'Luxury Watch House · Signature Collection',
  };
}

export function buildAffordableCatalog(luxuryProducts: ProductRecord[]): ProductRecord[] {
  const { minLux, maxLux } = computeAffordableBounds(luxuryProducts);
  return luxuryProducts.map((p) => buildAffordableVariant(p, minLux, maxLux));
}
