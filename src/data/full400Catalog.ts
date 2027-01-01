import type { PriceTier, ProductRecord } from '../../shared/types';
import {
  buildAffordableVariant,
  computeAffordableBounds,
  stripAffordablePrefix,
} from '../../shared/affordablePricing';
import rawCatalog400 from '../../shared/catalog400.json';
import { STUDIO_PREVIEW_PRODUCTS } from '../lib/catalogData';
import { EXECUTIVE_SIGNATURE_PRODUCTS } from './executiveSignatureCatalog';
import { LADIES_AFFORDABLE_PRODUCTS } from './ladiesCatalog';
import { OWNER_AFFORDABLE_PRODUCTS, OWNER_SHOWCASE_VIDEOS } from './ownerAffordableCatalog';
import { mergeProductImages } from './catalogImages';

export {
  EXECUTIVE_SIGNATURE_PRODUCTS,
  LADIES_AFFORDABLE_PRODUCTS,
  OWNER_AFFORDABLE_PRODUCTS,
  OWNER_SHOWCASE_VIDEOS,
};

export const FULL_400_CATALOG: ProductRecord[] = rawCatalog400 as ProductRecord[];

export const ALL_DEFAULT_PRODUCTS: ProductRecord[] = [
  ...STUDIO_PREVIEW_PRODUCTS,
  ...FULL_400_CATALOG,
];

/**
 * Fixed baseline min/max bounds so frontend and server.ts always agree
 * on every curated Signature Collection watch price.
 */
export const DEFAULT_AFFORDABLE_BOUNDS = computeAffordableBounds(ALL_DEFAULT_PRODUCTS);

/**
 * Merges Firestore published records on top of the built-in curated catalog.
 * Any product edited/published by Mr. Victory in Firestore overrides the default with the same ID.
 */
export function mergeCatalogWithFirestore(firestoreDocs: ProductRecord[]): ProductRecord[] {
  if (!firestoreDocs.length) return ALL_DEFAULT_PRODUCTS;
  const byId = new Map<string, ProductRecord>();
  for (const item of ALL_DEFAULT_PRODUCTS) {
    byId.set(item.id, item);
  }
  for (const doc of firestoreDocs) {
    const defaultProduct = byId.get(doc.id);
    byId.set(doc.id, {
      ...doc,
      images: mergeProductImages(doc.images, defaultProduct?.images),
    });
  }
  return Array.from(byId.values());
}

export function getAffordableVariant(product: ProductRecord): ProductRecord {
  if (product.priceTier === 'affordable' || product.affordableOnly) return product;
  return buildAffordableVariant(
    product,
    DEFAULT_AFFORDABLE_BOUNDS.minLux,
    DEFAULT_AFFORDABLE_BOUNDS.maxLux,
  );
}

export function getProductsForTier(
  baseProducts: ProductRecord[],
  _tier: PriceTier = 'affordable',
): ProductRecord[] {
  const catalogBase = baseProducts.filter(
    (p) => p.priceTier !== 'affordable' && !p.affordableOnly,
  );
  return [
    ...EXECUTIVE_SIGNATURE_PRODUCTS,
    ...OWNER_AFFORDABLE_PRODUCTS,
    ...LADIES_AFFORDABLE_PRODUCTS,
    ...catalogBase.map((p) => getAffordableVariant(p)),
  ];
}

export function findCounterpartProduct(
  baseProducts: ProductRecord[],
  product: ProductRecord,
  targetTier: PriceTier,
): ProductRecord {
  const baseId = stripAffordablePrefix(product.baseProductId || product.id);
  const luxuryBase =
    baseProducts.find((p) => p.id === baseId) ||
    (product.priceTier !== 'affordable' ? product : undefined);
  if (!luxuryBase) return product;
  if (targetTier === 'luxury') {
    return { ...luxuryBase, priceTier: 'luxury', baseProductId: luxuryBase.id };
  }
  return getAffordableVariant(luxuryBase);
}

export function getBrandPriceSummary(products: ProductRecord[], brandId: string): {
  count: number;
  minPrice: number;
  maxPrice: number;
} {
  const list = products.filter((p) => p.brandId === brandId && p.price > 0);
  if (list.length === 0) return { count: 0, minPrice: 0, maxPrice: 0 };
  let minPrice = list[0].price;
  let maxPrice = list[0].price;
  for (const p of list) {
    if (p.price < minPrice) minPrice = p.price;
    if (p.price > maxPrice) maxPrice = p.price;
  }
  return { count: list.length, minPrice, maxPrice };
}
