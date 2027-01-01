import type { OrderStatusPublicItem } from '../../shared/types';

export interface RecentCustomerOrder {
  orderReference: string;
  total: number;
  currency: 'NGN';
  evidenceUrl: string;
  items: OrderStatusPublicItem[];
  createdAt: string;
}

const STORAGE_KEY = 'mvwc_recent_orders_v1';
const MAX_RECENT = 30;

export function normalizeOrderRef(raw: string): string {
  return raw.trim().toUpperCase();
}

export function isValidOrderReference(raw: string): boolean {
  return /^MVWC-\d{8}-[A-Z0-9]{5}$/.test(normalizeOrderRef(raw));
}

export function loadRecentCustomerOrders(): RecentCustomerOrder[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as RecentCustomerOrder[];
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter((item) => item && typeof item.orderReference === 'string' && isValidOrderReference(item.orderReference))
      .slice(0, MAX_RECENT);
  } catch {
    return [];
  }
}

export function saveRecentCustomerOrder(order: RecentCustomerOrder): void {
  const ref = normalizeOrderRef(order.orderReference);
  if (!isValidOrderReference(ref)) return;
  const existing = loadRecentCustomerOrders().filter((o) => normalizeOrderRef(o.orderReference) !== ref);
  const next: RecentCustomerOrder[] = [
    {
      ...order,
      orderReference: ref,
      currency: 'NGN' as const,
      evidenceUrl: order.evidenceUrl || '',
      items: Array.isArray(order.items) ? order.items.slice(0, 20) : [],
      createdAt: order.createdAt || new Date().toISOString(),
    },
    ...existing,
  ].slice(0, MAX_RECENT);
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
  } catch {
    // ignore storage quota errors
  }
}

export function updateRecentOrderEvidence(orderReference: string, evidenceUrl: string): void {
  const ref = normalizeOrderRef(orderReference);
  if (!isValidOrderReference(ref)) return;
  const existing = loadRecentCustomerOrders();
  const idx = existing.findIndex((o) => normalizeOrderRef(o.orderReference) === ref);
  if (idx < 0) return;
  existing[idx] = {
    ...existing[idx],
    evidenceUrl: evidenceUrl || existing[idx].evidenceUrl,
  };
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(existing));
  } catch {
    // ignore storage quota errors
  }
}
