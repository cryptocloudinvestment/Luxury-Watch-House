import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
  type Unsubscribe,
} from 'firebase/firestore';
import type {
  AnalyticsEventRecord,
  BrandRecord,
  BuyerDeviceInfo,
  CategoryRecord,
  CurrencyCode,
  FinanceEntryRecord,
  FinanceEntryType,
  OrderHistoryRecord,
  OrderItem,
  OrderRecord,
  OrderStatus,
  OrderStatusPublicItem,
  OrderStatusPublicRecord,
  PaymentStatus,
  PaymentSubmissionRecord,
  PriceVerificationStatus,
  ProductAvailability,
  ProductImage,
  ProductRecord,
  ResearchedWatchEntry,
  VisitorDeviceRecord,
  WatchCondition,
  WebsiteSettings,
} from '../../shared/types';
import {
  parseReceiptVerificationResponse,
  RECEIPT_SCREENING_MESSAGES,
} from '../../shared/receiptScreening';
import type { ReceiptVerificationResponse as SharedReceiptVerificationResponse } from '../../shared/receiptScreening';
import { DEFAULT_BRANDS, DEFAULT_CATEGORIES, DEFAULT_SETTINGS, STUDIO_PREVIEW_PRODUCTS } from './catalogData';
import { ALL_DEFAULT_PRODUCTS, mergeCatalogWithFirestore } from '../data/full400Catalog';
import { auth, db, handleFirestoreError, OperationType } from './firebase';
import { generateOrderReference, safeUrl, slugify } from './format';

function clampStr(v: string | undefined, max: number): string {
  return (v ?? '').toString().trim().slice(0, max);
}

function clampId(v: string, fallback = 'item'): string {
  const cleaned = v.replace(/[^a-zA-Z0-9_-]/g, '-').replace(/-+/g, '-').slice(0, 120);
  return cleaned || fallback;
}

// ================= Public Read Queries =================

export async function fetchPublicSettings(): Promise<WebsiteSettings> {
  try {
    const snap = await getDoc(doc(db, 'settings', 'public'));
    if (!snap.exists()) return DEFAULT_SETTINGS;
    const raw = snap.data() as Partial<WebsiteSettings>;
    const normalizedBankName = raw.bankName?.trim() || 'Access Bank';
    const normalizedBankVerified = raw.bankName?.trim() ? Boolean(raw.bankNameVerified) : true;
    const normalizedPhone = raw.contactPhone?.trim() || DEFAULT_SETTINGS.contactPhone;
    const normalizedWhatsapp = raw.whatsappNumber?.trim() || DEFAULT_SETTINGS.whatsappNumber;
    const rawBusinessName = raw.businessName?.trim() || '';
    const isLegacyName =
      !rawBusinessName ||
      rawBusinessName.toUpperCase() === 'MR. VICTORY WATCH COLLECTION';
    const rawShortName = raw.shortName?.trim() || '';
    const isLegacyShort = !rawShortName || rawShortName.toUpperCase() === 'MVWC';
    const rawTagline = raw.tagline?.trim() || '';
    const isLegacyTagline =
      !rawTagline || rawTagline.toUpperCase() === 'TIMELESS ELEGANCE. EXCEPTIONAL STYLE.';
    const rawHeroSubtitle = raw.heroSubtitle?.trim() || '';
    const isLegacyHeroSub =
      !rawHeroSubtitle || rawHeroSubtitle.includes('40 international watch brands');
    const rawPromo = raw.promoBanner?.trim() || '';
    const isLegacyPromo = !rawPromo || rawPromo.includes('Independent Verification');
    const rawAboutBody = raw.aboutBody?.trim() || '';
    const isLegacyAbout =
      !rawAboutBody || rawAboutBody.includes('MR. VICTORY WATCH COLLECTION');

    return {
      ...DEFAULT_SETTINGS,
      ...raw,
      businessName: isLegacyName ? DEFAULT_SETTINGS.businessName : rawBusinessName,
      shortName: isLegacyShort ? DEFAULT_SETTINGS.shortName : rawShortName,
      tagline: isLegacyTagline ? DEFAULT_SETTINGS.tagline : rawTagline,
      heroSubtitle: isLegacyHeroSub ? DEFAULT_SETTINGS.heroSubtitle : rawHeroSubtitle,
      promoBanner: isLegacyPromo ? DEFAULT_SETTINGS.promoBanner : rawPromo,
      aboutBody: isLegacyAbout ? DEFAULT_SETTINGS.aboutBody : rawAboutBody,
      contactPhone: normalizedPhone,
      whatsappNumber: normalizedWhatsapp,
      bankName: normalizedBankName,
      bankNameVerified: normalizedBankVerified,
      defaultCurrency: 'NGN',
      supportedCurrencies: ['NGN'],
    };
  } catch (err) {
    console.warn('Using default settings fallback:', err);
    return DEFAULT_SETTINGS;
  }
}

export async function fetchPublicBrands(): Promise<BrandRecord[]> {
  try {
    const q = query(collection(db, 'brands'), limit(150));
    const snap = await getDocs(q);
    if (snap.empty) return DEFAULT_BRANDS;
    const rows = snap.docs
      .map((d) => ({ id: d.id, ...(d.data() as Omit<BrandRecord, 'id'>) }))
      .filter((b) => b.active !== false)
      .sort((a, b) => (a.sortOrder ?? 999) - (b.sortOrder ?? 999) || a.name.localeCompare(b.name));
    return rows.length > 0 ? rows : DEFAULT_BRANDS;
  } catch (err) {
    console.warn('Using default 40-brand directory fallback:', err);
    return DEFAULT_BRANDS;
  }
}

export async function fetchPublicCategories(): Promise<CategoryRecord[]> {
  try {
    const q = query(collection(db, 'categories'), limit(50));
    const snap = await getDocs(q);
    if (snap.empty) return DEFAULT_CATEGORIES;
    const rows = snap.docs
      .map((d) => ({ id: d.id, ...(d.data() as Omit<CategoryRecord, 'id'>) }))
      .filter((c) => c.active !== false)
      .sort((a, b) => (a.sortOrder ?? 999) - (b.sortOrder ?? 999));
    return rows.length > 0 ? rows : DEFAULT_CATEGORIES;
  } catch (err) {
    console.warn('Using default categories fallback:', err);
    return DEFAULT_CATEGORIES;
  }
}

export async function fetchPublishedProducts(): Promise<ProductRecord[]> {
  try {
    const q = query(
      collection(db, 'products'),
      where('published', '==', true),
      where('archived', '==', false),
      limit(600),
    );
    const snap = await getDocs(q);
    if (snap.empty) return ALL_DEFAULT_PRODUCTS;
    const docs = snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<ProductRecord, 'id'>) }));
    return mergeCatalogWithFirestore(docs);
  } catch (err) {
    console.warn('Using built-in 400-watch catalog fallback:', err);
    return ALL_DEFAULT_PRODUCTS;
  }
}

// ================= Server-Side Total Verification & Guest Order Creation =================

export interface VerifiedTotalsResponse {
  currency: 'NGN';
  items: Array<{
    productId: string;
    unitPrice: number;
    quantity: number;
    lineTotal: number;
    source: 'firestore' | 'studio_preview';
  }>;
  subtotal: number;
  deliveryFee: number;
  lowBudgetDeliveryFee?: number;
  lowBudgetCount?: number;
  total: number;
  deliveryMethod: string;
  verifiedAt: string;
}

export async function verifyOrderTotalsOnServer(
  items: Array<{ productId: string; quantity: number }>,
  shippingId: string,
): Promise<VerifiedTotalsResponse> {
  const resp = await fetch('/api/orders/verify-totals', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ items, shippingId }),
  });
  const body = (await resp.json()) as VerifiedTotalsResponse & { error?: string };
  if (!resp.ok || !Array.isArray(body.items)) {
    throw new Error(body.error || 'Could not verify order totals with the server.');
  }
  return body;
}

export interface CreateGuestOrderInput {
  idempotencyKey: string;
  orderReference?: string;
  customerName: string;
  customerEmail: string;
  customerPhone: string;
  deliveryAddress: string;
  deliveryCity: string;
  deliveryState: string;
  deliveryCountry: string;
  deliveryMethod: string;
  customerNotes: string;
  items: OrderItem[];
  currency: CurrencyCode;
  subtotal: number;
  deliveryFee: number;
  total: number;
  evidenceUrl: string;
  senderName: string;
  transferNote: string;
  deviceInfo: BuyerDeviceInfo;
}

const RECEIPT_IMG_REGEX = /^\/uploads\/evidence\/[a-zA-Z0-9._-]{8,120}\.(jpg|jpeg|png|webp)$/;

export function sanitizeDeviceInfo(raw: BuyerDeviceInfo): BuyerDeviceInfo {
  const validCat =
    raw.deviceCategory === 'Mobile' || raw.deviceCategory === 'Tablet' || raw.deviceCategory === 'Desktop'
      ? raw.deviceCategory
      : 'Desktop';
  return {
    deviceCategory: validCat,
    browserCategory: clampStr(raw.browserCategory || 'Other', 40),
    osCategory: clampStr(raw.osCategory || 'Other', 40),
    screenSize: clampStr(raw.screenSize || 'Unknown', 32),
    userAgentShort: clampStr(raw.userAgentShort || '', 180),
  };
}

export async function submitGuestOrder(
  input: CreateGuestOrderInput,
): Promise<{ orderId: string; orderReference: string }> {
  const orderId = clampId(input.idempotencyKey, `ord-${Date.now()}`);
  const orderReference =
    input.orderReference && /^MVWC-\d{8}-[A-Z0-9]{5}$/.test(input.orderReference.trim().toUpperCase())
      ? input.orderReference.trim().toUpperCase()
      : generateOrderReference();
  const safeEvidenceUrl = safeUrl(input.evidenceUrl).slice(0, 500);
  if (!RECEIPT_IMG_REGEX.test(safeEvidenceUrl)) {
    throw new Error('A valid payment receipt image (JPEG, PNG, or WebP) is required before submitting your order.');
  }

  const cleanSenderName = clampStr(input.senderName || input.customerName, 120);
  const cleanTransferNote = clampStr(input.transferNote, 400);
  const cleanDevice = sanitizeDeviceInfo(input.deviceInfo);

  const safeItems = input.items.slice(0, 20).map((item) => ({
    productId: clampStr(item.productId, 128),
    brandName: clampStr(item.brandName, 80),
    name: clampStr(item.name, 140),
    referenceNumber: clampStr(item.referenceNumber, 80),
    color: clampStr(item.color, 60),
    unitPrice: Number.isFinite(item.unitPrice) && item.unitPrice >= 0 ? Math.round(item.unitPrice) : 0,
    currency: 'NGN' as CurrencyCode,
    quantity: Math.max(1, Math.min(20, Math.floor(item.quantity))),
    imageUrl: safeUrl(item.imageUrl).slice(0, 500),
  }));

  const safeTotal = Math.max(0, Math.round(Number(input.total) || 0));

  const payload = {
    orderReference,
    idempotencyKey: orderId,
    customerName: clampStr(input.customerName, 120),
    customerEmail: clampStr(input.customerEmail, 160),
    customerPhone: clampStr(input.customerPhone, 40),
    deliveryAddress: clampStr(input.deliveryAddress, 400),
    deliveryCity: clampStr(input.deliveryCity, 100),
    deliveryState: clampStr(input.deliveryState, 100),
    deliveryCountry: 'Nigeria',
    deliveryMethod: clampStr(input.deliveryMethod, 100),
    customerNotes: clampStr(input.customerNotes, 600),
    items: safeItems,
    currency: 'NGN' as CurrencyCode,
    subtotal: Math.max(0, Math.round(Number(input.subtotal) || 0)),
    deliveryFee: Math.max(0, Math.round(Number(input.deliveryFee) || 0)),
    total: safeTotal,
    status: 'pending_review' as OrderStatus,
    paymentStatus: 'payment_evidence_submitted' as PaymentStatus,
    paymentMethod: 'bank_transfer' as const,
    paymentNotes: '',
    paymentVerifiedAt: '',
    evidenceUrl: safeEvidenceUrl,
    senderName: cleanSenderName,
    transferNote: cleanTransferNote,
    deviceInfo: cleanDevice,
    internalNotes: '',
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  const publicItems: OrderStatusPublicItem[] = safeItems.map((item) => ({
    productId: item.productId,
    brandName: item.brandName,
    name: item.name,
    color: item.color,
    quantity: item.quantity,
    imageUrl: item.imageUrl,
  }));

  const subId = clampId(`pay_${Date.now().toString(36)}_${crypto.randomUUID().slice(0, 8)}`);
  const path = `orders/${orderId}`;
  try {
    const batch = writeBatch(db);
    batch.set(doc(db, 'orders', orderId), payload);
    batch.set(doc(db, 'payment_submissions', subId), {
      orderReference,
      idempotencyKey: subId,
      paymentMethod: 'bank_transfer',
      amount: Math.max(1, safeTotal),
      currency: 'NGN',
      senderName: cleanSenderName,
      transferNote: cleanTransferNote,
      evidenceUrl: safeEvidenceUrl,
      deviceInfo: cleanDevice,
      status: 'payment_evidence_submitted' as PaymentStatus,
      adminNotes: '',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    if (publicItems.length >= 1) {
      batch.set(doc(db, 'order_status', orderReference), {
        orderReference,
        status: 'pending_review' as OrderStatus,
        paymentStatus: 'payment_evidence_submitted' as PaymentStatus,
        total: safeTotal,
        currency: 'NGN' as CurrencyCode,
        evidenceUrl: safeEvidenceUrl,
        items: publicItems,
        updatedAt: serverTimestamp(),
      });
    }
    await batch.commit();
    return { orderId, orderReference };
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

export type ReceiptVerificationResponse = SharedReceiptVerificationResponse;

function readFileAsDataUrl(file: File): Promise<string> {
  return new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(new Error('Could not read the selected receipt image.'));
    reader.readAsDataURL(file);
  });
}

export async function verifyPaymentReceiptImage(file: File): Promise<ReceiptVerificationResponse> {
  const dataUrl = await readFileAsDataUrl(file);
  let resp: Response;
  try {
    resp = await fetch('/api/orders/verify-receipt', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ dataUrl }),
    });
  } catch {
    throw new Error(RECEIPT_SCREENING_MESSAGES.temporaryError);
  }

  let body: unknown;
  try {
    body = await resp.json();
  } catch {
    body = null;
  }
  return parseReceiptVerificationResponse(resp.status, body);
}

export async function uploadPaymentEvidenceFile(
  orderReference: string,
  file: File,
  verificationToken?: string,
): Promise<string> {
  const dataUrl = await readFileAsDataUrl(file);

  const resp = await fetch('/api/orders/payment-evidence', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ orderReference, dataUrl, verificationToken }),
  });

  const body = (await resp.json()) as { url?: string; error?: string };
  if (!resp.ok || !body.url) {
    throw new Error(body.error || 'Could not upload payment receipt image.');
  }
  return body.url;
}

export async function submitPaymentEvidenceRecord(params: {
  orderReference: string;
  amount: number;
  senderName: string;
  transferNote: string;
  evidenceUrl: string;
  deviceInfo?: BuyerDeviceInfo;
}): Promise<string> {
  const normalizedRef = clampStr(params.orderReference, 40).toUpperCase();
  const safeEvidenceUrl = safeUrl(params.evidenceUrl).slice(0, 500);
  if (!RECEIPT_IMG_REGEX.test(safeEvidenceUrl)) {
    throw new Error('A valid payment receipt image (JPEG, PNG, or WebP) is required.');
  }
  const subId = clampId(`pay_${Date.now().toString(36)}_${crypto.randomUUID().slice(0, 8)}`);
  const path = `payment_submissions/${subId}`;
  try {
    await setDoc(doc(db, 'payment_submissions', subId), {
      orderReference: normalizedRef,
      idempotencyKey: subId,
      paymentMethod: 'bank_transfer',
      amount: Math.max(1, Math.round(Number(params.amount) || 0)),
      currency: 'NGN',
      senderName: clampStr(params.senderName, 120),
      transferNote: clampStr(params.transferNote, 400),
      evidenceUrl: safeEvidenceUrl,
      ...(params.deviceInfo ? { deviceInfo: sanitizeDeviceInfo(params.deviceInfo) } : {}),
      status: 'payment_evidence_submitted',
      adminNotes: '',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }

  // Sync non-PII status tracker if the order_status record exists and is still awaiting_payment
  if (/^MVWC-\d{8}-[A-Z0-9]{5}$/.test(normalizedRef)) {
    try {
      const statusRef = doc(db, 'order_status', normalizedRef);
      const guestEvidenceUrl = /^\/uploads\/evidence\/[a-zA-Z0-9._-]+$/.test(safeEvidenceUrl)
        ? safeEvidenceUrl
        : '';
      await updateDoc(statusRef, {
        paymentStatus: 'payment_evidence_submitted' as PaymentStatus,
        evidenceUrl: guestEvidenceUrl,
        updatedAt: serverTimestamp(),
      });
    } catch {
      // Non-fatal: older orders or repeat submissions stay recorded in payment_submissions
    }
  }
  return subId;
}

export async function fetchOrderStatusByReference(
  orderReference: string,
): Promise<OrderStatusPublicRecord | null> {
  const normalizedRef = orderReference.trim().toUpperCase();
  if (!/^MVWC-\d{8}-[A-Z0-9]{5}$/.test(normalizedRef)) return null;
  const path = `order_status/${normalizedRef}`;
  try {
    const snap = await getDoc(doc(db, 'order_status', normalizedRef));
    if (!snap.exists()) return null;
    const raw = snap.data() as Partial<OrderStatusPublicRecord>;
    return {
      orderReference: raw.orderReference || normalizedRef,
      status: raw.status || 'pending_review',
      paymentStatus: raw.paymentStatus || 'awaiting_payment',
      total: Number(raw.total) || 0,
      currency: 'NGN',
      evidenceUrl: raw.evidenceUrl || '',
      items: Array.isArray(raw.items) ? raw.items : [],
      updatedAt: raw.updatedAt,
    };
  } catch (err) {
    handleFirestoreError(err, OperationType.GET, path);
  }
}

// ================= Admin Auth Bootstrap =================

let ensuredAdminUid: string | null = null;
let ensuringAdminPromise: Promise<void> | null = null;
let ensuringAdminUid: string | null = null;

export async function ensureAdminRecord(): Promise<void> {
  const user = auth.currentUser;
  if (!user || !user.email) return;

  // Skip redundant reads/writes once confirmed for this signed-in admin UID
  if (ensuredAdminUid === user.uid) return;
  if (ensuringAdminPromise && ensuringAdminUid === user.uid) {
    return ensuringAdminPromise;
  }

  const uid = user.uid;
  const email = user.email;
  const displayName = clampStr((user.displayName || '').trim() || 'Mr. Victory', 120);
  const path = `admins/${uid}`;

  ensuringAdminUid = uid;
  ensuringAdminPromise = (async () => {
    let exists = false;
    try {
      const snap = await getDoc(doc(db, 'admins', uid));
      exists = snap.exists();
    } catch (err) {
      handleFirestoreError(err, OperationType.GET, path);
    }

    if (exists) {
      ensuredAdminUid = uid;
      return;
    }

    try {
      await setDoc(doc(db, 'admins', uid), {
        email,
        displayName,
        role: 'admin',
        createdAt: serverTimestamp(),
      });
      ensuredAdminUid = uid;
    } catch (err) {
      // If another tab or concurrent bootstrap already created admins/{uid},
      // setDoc falls back to an update (denied by rules). Re-check before throwing.
      try {
        const recheck = await getDoc(doc(db, 'admins', uid));
        if (recheck.exists()) {
          ensuredAdminUid = uid;
          return;
        }
      } catch {
        // Fall through to report the original create error
      }
      handleFirestoreError(err, OperationType.CREATE, path);
    }
  })();

  try {
    await ensuringAdminPromise;
  } finally {
    if (ensuringAdminUid === uid) {
      ensuringAdminPromise = null;
      ensuringAdminUid = null;
    }
  }
}

// ================= Admin Queries & Mutations =================

export async function adminFetchAllProducts(): Promise<ProductRecord[]> {
  const path = 'products';
  try {
    const q = query(collection(db, path), limit(500));
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<ProductRecord, 'id'>) }));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path);
  }
}

export async function adminFetchAllBrands(): Promise<BrandRecord[]> {
  const path = 'brands';
  try {
    const q = query(collection(db, path), limit(200));
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => ({ id: d.id, ...(d.data() as Omit<BrandRecord, 'id'>) }))
      .sort((a, b) => (a.sortOrder ?? 999) - (b.sortOrder ?? 999) || a.name.localeCompare(b.name));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path);
  }
}

export async function adminFetchAllCategories(): Promise<CategoryRecord[]> {
  const path = 'categories';
  try {
    const q = query(collection(db, path), limit(100));
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => ({ id: d.id, ...(d.data() as Omit<CategoryRecord, 'id'>) }))
      .sort((a, b) => (a.sortOrder ?? 999) - (b.sortOrder ?? 999));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path);
  }
}

export async function adminFetchOrders(): Promise<OrderRecord[]> {
  const path = 'orders';
  try {
    const q = query(collection(db, path), orderBy('createdAt', 'desc'), limit(250));
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<OrderRecord, 'id'>) }));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path);
  }
}

export async function adminFetchPaymentSubmissions(): Promise<PaymentSubmissionRecord[]> {
  const path = 'payment_submissions';
  try {
    const q = query(collection(db, path), orderBy('createdAt', 'desc'), limit(250));
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({
      id: d.id,
      ...(d.data() as Omit<PaymentSubmissionRecord, 'id'>),
    }));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path);
  }
}

export async function adminFetchOrderHistory(orderId: string): Promise<OrderHistoryRecord[]> {
  const path = `orders/${orderId}/history`;
  try {
    const q = query(collection(db, 'orders', orderId, 'history'), orderBy('createdAt', 'desc'), limit(50));
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<OrderHistoryRecord, 'id'>) }));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path);
  }
}

function toPublicStatusItems(items: OrderItem[] | undefined): OrderStatusPublicItem[] {
  return (items || []).slice(0, 20).map((item) => ({
    productId: clampStr(item.productId, 128),
    brandName: clampStr(item.brandName, 80),
    name: clampStr(item.name, 140),
    color: clampStr(item.color, 60),
    quantity: Math.max(1, Math.min(20, Math.floor(item.quantity || 1))),
    imageUrl: safeUrl(item.imageUrl).slice(0, 500),
  }));
}

export async function adminUpdateOrderStatus(params: {
  order: OrderRecord;
  newStatus: OrderStatus;
  internalNotes: string;
  historyNote: string;
  evidenceUrl?: string;
}): Promise<void> {
  const path = `orders/${params.order.id}`;
  const actorEmail = auth.currentUser?.email || 'admin';
  const normalizedRef = params.order.orderReference.trim().toUpperCase();
  const publicItems = toPublicStatusItems(params.order.items);
  try {
    const batch = writeBatch(db);
    const orderRef = doc(db, 'orders', params.order.id);
    batch.update(orderRef, {
      status: params.newStatus,
      internalNotes: clampStr(params.internalNotes, 1500),
      updatedAt: serverTimestamp(),
    });
    if (params.newStatus !== params.order.status || params.historyNote.trim()) {
      const historyId = `hist-${Date.now()}`;
      batch.set(doc(db, 'orders', params.order.id, 'history', historyId), {
        orderId: params.order.id,
        fromStatus: params.order.status,
        toStatus: params.newStatus,
        note: clampStr(params.historyNote || `Status updated to ${params.newStatus}`, 600),
        actorEmail: clampStr(actorEmail, 160),
        createdAt: serverTimestamp(),
      });
    }
    if (/^MVWC-\d{8}-[A-Z0-9]{5}$/.test(normalizedRef) && publicItems.length >= 1) {
      batch.set(doc(db, 'order_status', normalizedRef), {
        orderReference: normalizedRef,
        status: params.newStatus,
        paymentStatus: params.order.paymentStatus || 'awaiting_payment',
        total: Math.max(0, Math.round(Number(params.order.total) || 0)),
        currency: 'NGN' as CurrencyCode,
        evidenceUrl: safeUrl(params.evidenceUrl ?? params.order.evidenceUrl).slice(0, 500),
        items: publicItems,
        updatedAt: serverTimestamp(),
      });
    }
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function adminUpdateOrderPaymentStatus(params: {
  order: OrderRecord;
  newPaymentStatus: PaymentStatus;
  paymentNotes: string;
  submissionId?: string;
  evidenceUrl?: string;
  newOrderStatus?: OrderStatus;
  historyNote?: string;
}): Promise<void> {
  const path = `orders/${params.order.id}`;
  const actorEmail = auth.currentUser?.email || 'admin';
  const normalizedRef = params.order.orderReference.trim().toUpperCase();
  const publicItems = toPublicStatusItems(params.order.items);
  try {
    const batch = writeBatch(db);
    const verifiedAt =
      params.newPaymentStatus === 'payment_confirmed'
        ? new Date().toISOString()
        : params.order.paymentVerifiedAt || '';

    const resolvedEvidenceUrl = safeUrl(params.evidenceUrl ?? params.order.evidenceUrl).slice(0, 500);
    const nextOrderStatus: OrderStatus =
      params.newOrderStatus ??
      (params.newPaymentStatus === 'payment_confirmed' && params.order.status === 'pending_review'
        ? 'approved'
        : params.order.status);

    const orderUpdates: Record<string, unknown> = {
      paymentStatus: params.newPaymentStatus,
      paymentNotes: clampStr(params.paymentNotes, 1000),
      paymentVerifiedAt: verifiedAt,
      status: nextOrderStatus,
      updatedAt: serverTimestamp(),
    };
    if (resolvedEvidenceUrl) {
      orderUpdates.evidenceUrl = resolvedEvidenceUrl;
    }

    batch.update(doc(db, 'orders', params.order.id), orderUpdates);

    if (params.submissionId) {
      batch.update(doc(db, 'payment_submissions', params.submissionId), {
        status: params.newPaymentStatus,
        adminNotes: clampStr(params.paymentNotes, 1000),
        updatedAt: serverTimestamp(),
      });
    }

    if (
      nextOrderStatus !== params.order.status ||
      params.newPaymentStatus === 'payment_confirmed' ||
      params.newPaymentStatus === 'payment_rejected'
    ) {
      const historyId = `hist-${Date.now()}`;
      batch.set(doc(db, 'orders', params.order.id, 'history', historyId), {
        orderId: params.order.id,
        fromStatus: params.order.status,
        toStatus: nextOrderStatus,
        note: clampStr(
          params.historyNote ||
            (params.newPaymentStatus === 'payment_confirmed'
              ? 'Payment verified and order approved. Step 2 WhatsApp verification unlocked.'
              : params.newPaymentStatus === 'payment_rejected'
                ? `Payment rejected. ${params.paymentNotes}`.trim()
                : `Payment status updated to ${params.newPaymentStatus}`),
          600,
        ),
        actorEmail: clampStr(actorEmail, 160),
        createdAt: serverTimestamp(),
      });
    }

    if (/^MVWC-\d{8}-[A-Z0-9]{5}$/.test(normalizedRef) && publicItems.length >= 1) {
      batch.set(doc(db, 'order_status', normalizedRef), {
        orderReference: normalizedRef,
        status: nextOrderStatus,
        paymentStatus: params.newPaymentStatus,
        total: Math.max(0, Math.round(Number(params.order.total) || 0)),
        currency: 'NGN' as CurrencyCode,
        evidenceUrl: resolvedEvidenceUrl,
        items: publicItems,
        updatedAt: serverTimestamp(),
      });
    }

    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export interface SaveProductInput {
  id?: string;
  brandId: string;
  brandName: string;
  name: string;
  model: string;
  collectionName?: string;
  referenceNumber: string;
  description: string;
  categoryIds: string[];
  images: ProductImage[];
  caseMaterial: string;
  caseDiameter: string;
  dialColor?: string;
  movementType: string;
  waterResistance: string;
  braceletDetails: string;
  availableColors: string[];
  condition: WatchCondition;
  price: number;
  currency: CurrencyCode;
  stockQuantity: number;
  availability: ProductAvailability;
  warrantyInfo: string;
  authenticityInfo: string;
  deliveryInfo: string;
  featured: boolean;
  published: boolean;
  archived: boolean;
  isStudioPreview: boolean;
  priceVerificationStatus?: PriceVerificationStatus;
  sourceCurrency?: string;
  sourcePrice?: number;
  sourceExchangeRate?: number;
  sourceName?: string;
  researchDate?: string;
  imageNeedsVerification?: boolean;
}

export async function adminSaveProduct(input: SaveProductInput): Promise<string> {
  const isNew = !input.id;
  const productId = input.id
    ? clampId(input.id)
    : clampId(`${input.brandName}-${input.name}-${Date.now().toString(36)}`);
  const path = `products/${productId}`;

  const safeImages = input.images
    .filter((img) => safeUrl(img.url))
    .slice(0, 10)
    .map((img) => ({
      url: safeUrl(img.url).slice(0, 500),
      label: clampStr(img.label || 'Product photo', 100),
      view: img.view || 'front',
    }));

  const cleanColors = input.availableColors
    .map((c) => clampStr(c, 50))
    .filter(Boolean)
    .slice(0, 10);

  const cleanCats = input.categoryIds
    .map((c) => clampStr(c, 80))
    .filter(Boolean)
    .slice(0, 8);

  const data: Record<string, unknown> = {
    brandId: clampId(input.brandId || slugify(input.brandName), 'mvwc-studio'),
    brandName: clampStr(input.brandName || 'MVWC', 80),
    name: clampStr(input.name, 140),
    model: clampStr(input.model, 120),
    collectionName: clampStr(input.collectionName, 120),
    referenceNumber: clampStr(input.referenceNumber, 80),
    description: clampStr(input.description, 3000),
    categoryIds: cleanCats,
    images: safeImages,
    caseMaterial: clampStr(input.caseMaterial, 80),
    caseDiameter: clampStr(input.caseDiameter, 40),
    dialColor: clampStr(input.dialColor, 80),
    movementType: clampStr(input.movementType, 100),
    waterResistance: clampStr(input.waterResistance, 60),
    braceletDetails: clampStr(input.braceletDetails, 180),
    availableColors: cleanColors,
    condition: input.condition,
    price: Math.max(0, Math.min(5_000_000_000, Math.round(Number(input.price) || 0))),
    currency: 'NGN',
    stockQuantity: Math.max(0, Math.min(100_000, Math.floor(Number(input.stockQuantity) || 0))),
    availability: input.availability,
    warrantyInfo: clampStr(input.warrantyInfo, 600),
    authenticityInfo: clampStr(input.authenticityInfo, 600),
    deliveryInfo: clampStr(input.deliveryInfo, 600),
    featured: Boolean(input.featured),
    published: Boolean(input.published),
    archived: Boolean(input.archived),
    isStudioPreview: Boolean(input.isStudioPreview),
    priceVerificationStatus: input.priceVerificationStatus || (Number(input.price) > 0 ? 'approved' : 'missing_price'),
    sourceCurrency: clampStr(input.sourceCurrency, 10),
    sourcePrice: Math.max(0, Number(input.sourcePrice) || 0),
    sourceExchangeRate: Math.max(0, Number(input.sourceExchangeRate) || 0),
    sourceName: clampStr(input.sourceName, 200),
    researchDate: clampStr(input.researchDate, 40),
    imageNeedsVerification: Boolean(input.imageNeedsVerification ?? safeImages.length === 0),
    updatedAt: serverTimestamp(),
  };

  try {
    if (isNew) {
      await setDoc(doc(db, 'products', productId), {
        ...data,
        createdAt: serverTimestamp(),
      });
    } else {
      await updateDoc(doc(db, 'products', productId), data);
    }
    return productId;
  } catch (err) {
    handleFirestoreError(err, isNew ? OperationType.CREATE : OperationType.UPDATE, path);
  }
}

export async function adminApproveProductPrice(params: {
  productId: string;
  priceNgn: number;
  status: PriceVerificationStatus;
  publishIfReady?: boolean;
  hasVerifiedImage?: boolean;
}): Promise<void> {
  const path = `products/${params.productId}`;
  try {
    const updates: Record<string, unknown> = {
      price: Math.max(0, Math.min(5_000_000_000, Math.round(params.priceNgn))),
      currency: 'NGN',
      priceVerificationStatus: params.status,
      updatedAt: serverTimestamp(),
    };
    if (params.status === 'rejected' || params.status === 'missing_price' || params.priceNgn <= 0) {
      updates.published = false;
    } else if (params.publishIfReady && params.hasVerifiedImage) {
      updates.published = true;
    }
    await updateDoc(doc(db, 'products', params.productId), updates);
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function adminImportResearchedDrafts(
  entries: ResearchedWatchEntry[],
  existingProducts: ProductRecord[],
): Promise<{ imported: number; skippedDuplicates: number }> {
  const existingKeys = new Set(
    existingProducts.map((p) => `${p.brandId}::${p.referenceNumber.trim().toLowerCase()}`),
  );
  const batch = writeBatch(db);
  let imported = 0;
  let skippedDuplicates = 0;

  for (const e of entries) {
    const key = `${e.brandId}::${e.referenceNumber.trim().toLowerCase()}`;
    if (existingKeys.has(key)) {
      skippedDuplicates += 1;
      continue;
    }
    existingKeys.add(key);
    const id = clampId(e.id);
    batch.set(doc(db, 'products', id), {
      brandId: e.brandId,
      brandName: e.brandName,
      name: e.name,
      model: e.model,
      collectionName: e.collectionName,
      referenceNumber: e.referenceNumber,
      description: e.description,
      categoryIds: e.categoryIds,
      images: [],
      caseMaterial: e.caseMaterial,
      caseDiameter: e.caseDiameter,
      dialColor: e.dialColor,
      movementType: e.movementType,
      waterResistance: e.waterResistance,
      braceletDetails: e.braceletDetails,
      availableColors: e.dialColor ? [e.dialColor] : [],
      condition: 'New',
      price: e.estimatedNgn,
      currency: 'NGN',
      stockQuantity: 0,
      availability: 'by_request',
      warrantyInfo: '',
      authenticityInfo: 'Pending verification before publication.',
      deliveryInfo: 'Insured nationwide delivery across Nigeria once stock is confirmed.',
      featured: false,
      published: false,
      archived: false,
      isStudioPreview: false,
      priceVerificationStatus: 'draft_pending_approval',
      sourceCurrency: e.sourceCurrency,
      sourcePrice: e.sourcePriceUsd,
      sourceExchangeRate: e.exchangeRateNgn,
      sourceName: e.sourceName,
      researchDate: e.researchDate,
      imageNeedsVerification: true,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    imported += 1;
    // Stay safely inside Firestore batch size limit
    if (imported >= 120) break;
  }

  if (imported > 0) {
    try {
      await batch.commit();
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, 'products-import-drafts');
    }
  }
  return { imported, skippedDuplicates };
}

export async function adminDeleteProduct(productId: string): Promise<void> {
  const path = `products/${productId}`;
  try {
    await deleteDoc(doc(db, 'products', productId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}

export async function adminSaveBrand(
  brand: Omit<BrandRecord, 'id' | 'updatedAt'> & { id?: string },
): Promise<void> {
  const id = brand.id ? clampId(brand.id) : clampId(slugify(brand.name) || `brand-${Date.now()}`);
  const path = `brands/${id}`;
  try {
    await setDoc(doc(db, 'brands', id), {
      name: clampStr(brand.name, 80),
      slug: slugify(brand.slug || brand.name) || 'brand',
      origin: clampStr(brand.origin, 80),
      description: clampStr(brand.description, 400),
      collections: (brand.collections || []).map((c) => clampStr(c, 60)).filter(Boolean).slice(0, 20),
      featured: Boolean(brand.featured),
      sortOrder: Math.max(0, Math.min(10000, Math.floor(Number(brand.sortOrder) || 1))),
      active: Boolean(brand.active),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

export async function adminDeleteBrand(brandId: string): Promise<void> {
  const path = `brands/${brandId}`;
  try {
    await deleteDoc(doc(db, 'brands', brandId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}

export async function adminSaveCategory(
  category: Omit<CategoryRecord, 'id' | 'updatedAt'> & { id?: string },
): Promise<void> {
  const id = category.id ? clampId(category.id) : clampId(slugify(category.name) || `cat-${Date.now()}`);
  const path = `categories/${id}`;
  try {
    await setDoc(doc(db, 'categories', id), {
      name: clampStr(category.name, 80),
      slug: slugify(category.slug || category.name) || 'collection',
      description: clampStr(category.description, 400),
      imageUrl: safeUrl(category.imageUrl).slice(0, 500),
      sortOrder: Math.max(0, Math.min(10000, Math.floor(Number(category.sortOrder) || 1))),
      active: Boolean(category.active),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

export async function adminSaveSettings(settings: WebsiteSettings): Promise<void> {
  const path = 'settings/public';
  try {
    await setDoc(doc(db, 'settings', 'public'), {
      businessName: clampStr(settings.businessName || 'LUXURY WATCH HOUSE', 120),
      shortName: clampStr(settings.shortName || 'LWH', 20),
      tagline: clampStr(settings.tagline, 140),
      heroHeadline: clampStr(settings.heroHeadline, 120),
      heroSubtitle: clampStr(settings.heroSubtitle, 400),
      promoBanner: clampStr(settings.promoBanner, 220),
      promoBannerEnabled: Boolean(settings.promoBannerEnabled),
      aboutHeading: clampStr(settings.aboutHeading, 140),
      aboutBody: clampStr(settings.aboutBody, 2000),
      contactEmail: clampStr(settings.contactEmail, 160),
      contactPhone: clampStr(settings.contactPhone, 40),
      whatsappNumber: clampStr(settings.whatsappNumber, 40),
      showroomLocation: clampStr(settings.showroomLocation, 200),
      businessHours: clampStr(settings.businessHours, 160),
      defaultCurrency: 'NGN',
      supportedCurrencies: ['NGN'],
      deliveryInfo: clampStr(settings.deliveryInfo, 800),
      shippingOptions: (settings.shippingOptions || []).slice(0, 10).map((opt) => ({
        id: clampId(opt.id || slugify(opt.label)),
        label: clampStr(opt.label, 80),
        region: clampStr(opt.region, 80),
        feeUsd: Math.max(0, Number(opt.feeUsd) || 0),
        estimatedDays: clampStr(opt.estimatedDays, 60),
      })),
      privacyNotice: clampStr(settings.privacyNotice, 1500),
      paymentNotice: clampStr(settings.paymentNotice, 500),
      introAnimationEnabled: Boolean(settings.introAnimationEnabled),
      bankTransferEnabled: Boolean(settings.bankTransferEnabled ?? true),
      bankAccountNumber: clampStr(settings.bankAccountNumber || '1631801080', 30),
      bankAccountName: clampStr(settings.bankAccountName || 'CHIEMELIE VICTORY MBANUGO', 120),
      bankName: clampStr(settings.bankName, 120),
      bankNameVerified: Boolean(settings.bankNameVerified),
      paymentInstructions: clampStr(settings.paymentInstructions, 800),
      evidenceUploadEnabled: Boolean(settings.evidenceUploadEnabled ?? true),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

export async function adminFetchFinanceEntries(): Promise<FinanceEntryRecord[]> {
  const path = 'finance_entries';
  try {
    const q = query(collection(db, path), orderBy('entryDate', 'desc'), limit(500));
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({
      id: d.id,
      ...(d.data() as Omit<FinanceEntryRecord, 'id'>),
    }));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path);
  }
}

export async function adminCreateFinanceEntry(input: {
  type: FinanceEntryType;
  category: string;
  amount: number;
  description: string;
  entryDate: string;
  orderReference?: string;
}): Promise<string> {
  const entryId = clampId(`fin_${Date.now().toString(36)}_${crypto.randomUUID().slice(0, 8)}`);
  const path = `finance_entries/${entryId}`;
  const cleanDate = /^\d{4}-\d{2}-\d{2}$/.test(input.entryDate.trim())
    ? input.entryDate.trim()
    : new Date().toISOString().slice(0, 10);
  const cleanAmount = Math.max(1, Math.min(100_000_000_000, Math.round(Number(input.amount) || 0)));
  try {
    await setDoc(doc(db, 'finance_entries', entryId), {
      type: input.type === 'outflow' ? 'outflow' : 'inflow',
      category: clampStr(input.category || (input.type === 'outflow' ? 'Other Expense' : 'Other Income'), 60),
      amount: cleanAmount,
      currency: 'NGN' as CurrencyCode,
      description: clampStr(input.description, 240),
      entryDate: cleanDate,
      orderReference: clampStr(input.orderReference, 40).toUpperCase(),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return entryId;
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

export async function adminDeleteFinanceEntry(entryId: string): Promise<void> {
  const path = `finance_entries/${entryId}`;
  try {
    await deleteDoc(doc(db, 'finance_entries', entryId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}

export async function adminFetchAnalyticsEvents(): Promise<AnalyticsEventRecord[]> {
  const path = 'analytics_events';
  try {
    const q = query(collection(db, path), orderBy('createdAt', 'desc'), limit(400));
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({
      id: d.id,
      ...(d.data() as Omit<AnalyticsEventRecord, 'id'>),
    }));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path);
  }
}

export async function adminFetchVisitorDevices(): Promise<VisitorDeviceRecord[]> {
  const path = 'visitor_devices';
  try {
    const q = query(collection(db, path), orderBy('lastSeenAt', 'desc'), limit(300));
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({
      id: d.id,
      ...(d.data() as Omit<VisitorDeviceRecord, 'id'>),
    }));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path);
  }
}

function logListenerError(error: unknown, path: string): void {
  const errInfo = {
    error: error instanceof Error ? error.message : String(error),
    operationType: OperationType.LIST,
    path,
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
    },
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
}

export function subscribeAdminOrders(
  onData: (rows: OrderRecord[]) => void,
  onError?: (err: unknown) => void,
): Unsubscribe {
  const path = 'orders';
  const q = query(collection(db, path), orderBy('createdAt', 'desc'), limit(250));
  return onSnapshot(
    q,
    (snap) => {
      onData(snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<OrderRecord, 'id'>) })));
    },
    (err) => {
      logListenerError(err, path);
      onError?.(err);
    },
  );
}

export function subscribeAdminPaymentSubmissions(
  onData: (rows: PaymentSubmissionRecord[]) => void,
  onError?: (err: unknown) => void,
): Unsubscribe {
  const path = 'payment_submissions';
  const q = query(collection(db, path), orderBy('createdAt', 'desc'), limit(250));
  return onSnapshot(
    q,
    (snap) => {
      onData(
        snap.docs.map((d) => ({
          id: d.id,
          ...(d.data() as Omit<PaymentSubmissionRecord, 'id'>),
        })),
      );
    },
    (err) => {
      logListenerError(err, path);
      onError?.(err);
    },
  );
}

export function subscribeAdminFinanceEntries(
  onData: (rows: FinanceEntryRecord[]) => void,
  onError?: (err: unknown) => void,
): Unsubscribe {
  const path = 'finance_entries';
  const q = query(collection(db, path), orderBy('entryDate', 'desc'), limit(500));
  return onSnapshot(
    q,
    (snap) => {
      onData(
        snap.docs.map((d) => ({
          id: d.id,
          ...(d.data() as Omit<FinanceEntryRecord, 'id'>),
        })),
      );
    },
    (err) => {
      logListenerError(err, path);
      onError?.(err);
    },
  );
}

export function subscribeAdminAnalyticsEvents(
  onData: (rows: AnalyticsEventRecord[]) => void,
  onError?: (err: unknown) => void,
): Unsubscribe {
  const path = 'analytics_events';
  const q = query(collection(db, path), orderBy('createdAt', 'desc'), limit(400));
  return onSnapshot(
    q,
    (snap) => {
      onData(
        snap.docs.map((d) => ({
          id: d.id,
          ...(d.data() as Omit<AnalyticsEventRecord, 'id'>),
        })),
      );
    },
    (err) => {
      logListenerError(err, path);
      onError?.(err);
    },
  );
}

export function subscribeAdminVisitorDevices(
  onData: (rows: VisitorDeviceRecord[]) => void,
  onError?: (err: unknown) => void,
): Unsubscribe {
  const path = 'visitor_devices';
  const q = query(collection(db, path), orderBy('lastSeenAt', 'desc'), limit(300));
  return onSnapshot(
    q,
    (snap) => {
      onData(
        snap.docs.map((d) => ({
          id: d.id,
          ...(d.data() as Omit<VisitorDeviceRecord, 'id'>),
        })),
      );
    },
    (err) => {
      logListenerError(err, path);
      onError?.(err);
    },
  );
}

export async function adminSeedCatalogueDefaults(): Promise<{
  seededBrands: number;
  seededCategories: number;
  seededPreviews: number;
}> {
  try {
    const batch = writeBatch(db);

    for (const b of DEFAULT_BRANDS) {
      batch.set(
        doc(db, 'brands', b.id),
        {
          name: b.name,
          slug: b.slug,
          origin: b.origin,
          description: b.description,
          collections: b.collections || [],
          featured: b.featured,
          sortOrder: b.sortOrder,
          active: b.active,
          updatedAt: serverTimestamp(),
        },
        { merge: false },
      );
    }

    for (const c of DEFAULT_CATEGORIES) {
      batch.set(
        doc(db, 'categories', c.id),
        {
          name: c.name,
          slug: c.slug,
          description: c.description,
          imageUrl: c.imageUrl,
          sortOrder: c.sortOrder,
          active: c.active,
          updatedAt: serverTimestamp(),
        },
        { merge: false },
      );
    }

    batch.set(doc(db, 'settings', 'public'), {
      ...DEFAULT_SETTINGS,
      updatedAt: serverTimestamp(),
    });

    for (const p of STUDIO_PREVIEW_PRODUCTS) {
      batch.set(doc(db, 'products', p.id), {
        brandId: p.brandId,
        brandName: p.brandName,
        name: p.name,
        model: p.model,
        collectionName: p.collectionName || '',
        referenceNumber: p.referenceNumber,
        description: p.description,
        categoryIds: p.categoryIds,
        images: p.images,
        caseMaterial: p.caseMaterial,
        caseDiameter: p.caseDiameter,
        dialColor: p.dialColor || '',
        movementType: p.movementType,
        waterResistance: p.waterResistance,
        braceletDetails: p.braceletDetails,
        availableColors: p.availableColors,
        condition: p.condition,
        price: p.price,
        currency: 'NGN',
        stockQuantity: p.stockQuantity,
        availability: p.availability,
        warrantyInfo: p.warrantyInfo,
        authenticityInfo: p.authenticityInfo,
        deliveryInfo: p.deliveryInfo,
        featured: p.featured,
        published: p.published,
        archived: p.archived,
        isStudioPreview: p.isStudioPreview,
        priceVerificationStatus: 'approved',
        sourceCurrency: '',
        sourcePrice: 0,
        sourceExchangeRate: 0,
        sourceName: '',
        researchDate: '',
        imageNeedsVerification: false,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }

    await batch.commit();
    return {
      seededBrands: DEFAULT_BRANDS.length,
      seededCategories: DEFAULT_CATEGORIES.length,
      seededPreviews: STUDIO_PREVIEW_PRODUCTS.length,
    };
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, 'batch-seed');
  }
}

export async function adminUploadProductImage(file: File): Promise<string> {
  const user = auth.currentUser;
  if (!user) throw new Error('Please sign in as administrator before uploading images.');
  const token = await user.getIdToken();

  const dataUrl = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(new Error('Could not read the selected image file.'));
    reader.readAsDataURL(file);
  });

  const resp = await fetch('/api/admin/upload', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify({ dataUrl }),
  });

  const body = (await resp.json()) as { url?: string; error?: string };
  if (!resp.ok || !body.url) {
    throw new Error(body.error || 'Image upload failed.');
  }
  return body.url;
}

export { addDoc };
