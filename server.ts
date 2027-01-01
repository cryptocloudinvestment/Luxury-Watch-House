import dotenv from 'dotenv';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import express, { type Request, type Response } from 'express';
import { GoogleGenAI } from '@google/genai';
import {
  AFFORDABLE_ID_PREFIX,
  computeAffordableBounds,
  computeAffordablePrice,
  computeLowBudgetDeliveryFee,
  resolveOrderDeliveryFee,
} from './shared/affordablePricing.ts';
import {
  parseReceiptScreeningOutput,
  RECEIPT_SCREENING_MESSAGES,
} from './shared/receiptScreening.ts';
import type {
  ReceiptScreeningResult,
} from './shared/receiptScreening.ts';

dotenv.config({ path: ['.env.local', '.env'] });

const ai = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
});
const RECEIPT_SIGNING_SECRET =
  process.env.RECEIPT_SIGNING_SECRET || crypto.randomBytes(32).toString('hex');

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const ADMIN_EMAIL = (process.env.ADMIN_EMAIL || 'convickystore9@gmail.com').trim().toLowerCase();
const UPLOADS_DIR = path.resolve(__dirname, 'public', 'uploads');
const EVIDENCE_DIR = path.resolve(UPLOADS_DIR, 'evidence');

for (const dir of [UPLOADS_DIR, EVIDENCE_DIR]) {
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }
}

// Read Firebase projectId and firestoreDatabaseId strictly from firebase-applet-config.json
let FIREBASE_PROJECT_ID = '';
let FIRESTORE_DATABASE_ID = '(default)';
try {
  const cfgPath = path.resolve(__dirname, 'firebase-applet-config.json');
  const raw = JSON.parse(fs.readFileSync(cfgPath, 'utf8'));
  if (typeof raw?.projectId === 'string') {
    FIREBASE_PROJECT_ID = raw.projectId;
  }
  if (typeof raw?.firestoreDatabaseId === 'string' && raw.firestoreDatabaseId.trim()) {
    FIRESTORE_DATABASE_ID = raw.firestoreDatabaseId.trim();
  }
} catch {
  // Missing config handled safely at auth verification time
}

const app = express();
app.set('trust proxy', 1);
app.use(express.json({ limit: '8mb' }));

// Security headers suitable for iframe preview & production
app.use((_req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  next();
});

// Simple sliding-window in-memory rate limiter
const rateBuckets = new Map<string, { count: number; resetAt: number }>();
function checkRateLimit(key: string, maxRequests: number, windowMs: number): boolean {
  const now = Date.now();
  const entry = rateBuckets.get(key);
  if (!entry || entry.resetAt <= now) {
    rateBuckets.set(key, { count: 1, resetAt: now + windowMs });
    return true;
  }
  if (entry.count >= maxRequests) return false;
  entry.count += 1;
  return true;
}

function getClientIp(req: Request): string {
  const fwd = req.headers['x-forwarded-for'];
  if (typeof fwd === 'string' && fwd.length > 0) return fwd.split(',')[0].trim();
  return req.ip || '127.0.0.1';
}

// ================= Firebase ID Token Verification (RS256 via Google Public Certs) =================
let cachedCerts: { certs: Record<string, string>; expiresAt: number } | null = null;

async function getGooglePublicCerts(): Promise<Record<string, string>> {
  const now = Date.now();
  if (cachedCerts && cachedCerts.expiresAt > now) {
    return cachedCerts.certs;
  }
  const resp = await fetch(
    'https://www.googleapis.com/robot/v1/metadata/x509/securetoken@system.gserviceaccount.com',
    { signal: AbortSignal.timeout(5000) },
  );
  if (!resp.ok) {
    throw new Error('Unable to fetch token signing certificates.');
  }
  const certs = (await resp.json()) as Record<string, string>;
  cachedCerts = { certs, expiresAt: now + 60 * 60 * 1000 };
  return certs;
}

interface VerifiedFirebaseToken {
  uid: string;
  email: string;
  emailVerified: boolean;
}

async function verifyAdminIdToken(authHeader: string | undefined): Promise<VerifiedFirebaseToken | null> {
  if (!authHeader || !authHeader.startsWith('Bearer ') || !FIREBASE_PROJECT_ID) return null;
  const token = authHeader.slice(7).trim();
  const parts = token.split('.');
  if (parts.length !== 3) return null;

  try {
    const header = JSON.parse(Buffer.from(parts[0], 'base64url').toString('utf8')) as {
      alg?: string;
      kid?: string;
    };
    const payload = JSON.parse(Buffer.from(parts[1], 'base64url').toString('utf8')) as {
      aud?: string;
      iss?: string;
      sub?: string;
      exp?: number;
      iat?: number;
      email?: string;
      email_verified?: boolean;
    };
    if (header.alg !== 'RS256' || !header.kid) return null;
    const nowSec = Math.floor(Date.now() / 1000);
    if (!payload.exp || payload.exp <= nowSec) return null;
    if (payload.aud !== FIREBASE_PROJECT_ID) return null;
    if (payload.iss !== `https://securetoken.google.com/${FIREBASE_PROJECT_ID}`) return null;
    if (!payload.sub || typeof payload.sub !== 'string') return null;

    const certs = await getGooglePublicCerts();
    const cert = certs[header.kid];
    if (!cert) return null;

    const verifier = crypto.createVerify('RSA-SHA256');
    verifier.update(`${parts[0]}.${parts[1]}`);
    verifier.end();
    const sig = Buffer.from(parts[2], 'base64url');
    if (!verifier.verify(cert, sig)) return null;

    const email = typeof payload.email === 'string' ? payload.email.trim().toLowerCase() : '';
    if (email !== ADMIN_EMAIL) return null;

    return { uid: payload.sub, email, emailVerified: payload.email_verified === true };
  } catch {
    return null;
  }
}

// ================= Health Endpoint =================
app.get('/api/health', (_req: Request, res: Response) => {
  res.json({
    ok: true,
    brand: 'LUXURY WATCH HOUSE',
    shortName: 'LWH',
    owner: 'Mr. Victory',
    currency: 'NGN',
    market: 'Nigeria',
    paymentMethods: ['bank_transfer'],
  });
});

// ================= File Type Magic-Byte Detection =================
function detectUploadType(
  buf: Buffer,
  allowPdf: boolean,
): { ext: string; mime: string } | null {
  if (buf.length < 12) return null;
  // JPEG FF D8 FF
  if (buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) {
    return { ext: '.jpg', mime: 'image/jpeg' };
  }
  // PNG 89 50 4E 47 0D 0A 1A 0A
  if (
    buf[0] === 0x89 &&
    buf[1] === 0x50 &&
    buf[2] === 0x4e &&
    buf[3] === 0x47 &&
    buf[4] === 0x0d &&
    buf[5] === 0x0a &&
    buf[6] === 0x1a &&
    buf[7] === 0x0a
  ) {
    return { ext: '.png', mime: 'image/png' };
  }
  // WEBP RIFF....WEBP
  if (buf.toString('ascii', 0, 4) === 'RIFF' && buf.toString('ascii', 8, 12) === 'WEBP') {
    return { ext: '.webp', mime: 'image/webp' };
  }
  // PDF %PDF- (only allowed for payment transfer receipts)
  if (allowPdf && buf.toString('ascii', 0, 5) === '%PDF-') {
    return { ext: '.pdf', mime: 'application/pdf' };
  }
  return null;
}

// ================= Server-Side Order Total Recalculation =================
// Reads authoritative public product prices and shipping fees from Firestore REST API
// so browser-tampered unit prices or totals are never trusted.
interface FirestoreNumberField {
  integerValue?: string;
  doubleValue?: number;
}
interface FirestoreValue {
  stringValue?: string;
  booleanValue?: boolean;
  integerValue?: string;
  doubleValue?: number;
  arrayValue?: { values?: FirestoreValue[] };
  mapValue?: { fields?: Record<string, FirestoreValue> };
}

function readNum(field: FirestoreNumberField | undefined): number {
  if (!field) return 0;
  if (typeof field.doubleValue === 'number' && Number.isFinite(field.doubleValue)) {
    return field.doubleValue;
  }
  if (typeof field.integerValue === 'string') {
    const n = Number(field.integerValue);
    return Number.isFinite(n) ? n : 0;
  }
  return 0;
}

// Fallback baseline Naira prices for built-in studio preview & 400-watch brand catalog items
const STUDIO_PREVIEW_PRICES: Record<string, { name: string; price: number; maxStock: number }> = {
  'mvwc-classic-midnight-001': { name: 'Classic Midnight Leather', price: 45000, maxStock: 12 },
  'mvwc-obsidian-octagon-002': { name: 'Obsidian Octagon Tactical', price: 65000, maxStock: 10 },
  'mvwc-meridian-diver-003': { name: 'Meridian Steel Diver', price: 115000, maxStock: 8 },
  'mvwc-sovereign-chrono-004': { name: 'Sovereign Gold Chronograph', price: 165000, maxStock: 6 },
  'mvwc-aurelia-twotone-005': { name: 'Aurelia Two-Tone Fluted', price: 210000, maxStock: 5 },
  'mvwc-emerald-prestige-006': { name: 'Emerald Date Two-Tone', price: 265000, maxStock: 4 },
  'mvwc-rosegold-skeleton-007': { name: 'Rose Gold Skeleton Atelier', price: 320000, maxStock: 3 },
  'mvwc-imperial-fullgold-008': { name: 'Imperial Full Gold Fluted', price: 385000, maxStock: 3 },
  'mvwc-glacier-iced-009': { name: 'Glacier Iced-Out Pavé', price: 480000, maxStock: 2 },
};

try {
  const catPath = path.resolve(__dirname, 'shared', 'catalog400.json');
  const catList = JSON.parse(fs.readFileSync(catPath, 'utf8')) as Array<{
    id?: string;
    name?: string;
    brandName?: string;
    price?: number;
  }>;
  if (Array.isArray(catList)) {
    for (const item of catList) {
      if (item && typeof item.id === 'string' && typeof item.price === 'number' && item.price > 0) {
        STUDIO_PREVIEW_PRICES[item.id] = {
          name: `${item.brandName || ''} ${item.name || item.id}`.trim(),
          price: Math.round(item.price),
          maxStock: 5,
        };
      }
    }
  }
} catch (err) {
  console.warn('Could not preload shared/catalog400.json pricing:', err);
}

// Preload matching Affordable Edition (₦45,000–₦250,000) authoritative prices
const luxuryEntriesForBounds = Object.entries(STUDIO_PREVIEW_PRICES);
const { minLux: AFF_MIN_LUX, maxLux: AFF_MAX_LUX } = computeAffordableBounds(
  luxuryEntriesForBounds.map(([, v]) => ({ price: v.price })),
);
for (const [luxId, info] of luxuryEntriesForBounds) {
  STUDIO_PREVIEW_PRICES[`${AFFORDABLE_ID_PREFIX}${luxId}`] = {
    name: `${info.name} (Affordable Edition)`,
    price: computeAffordablePrice(info.price, AFF_MIN_LUX, AFF_MAX_LUX),
    maxStock: Math.max(5, info.maxStock),
  };
}

// Preload Affordable-Only Ladies Fashion Watches (beaded, gold-tone, iced CZ/rhinestone)
const LADIES_AFFORDABLE_PRICES: Record<string, { name: string; price: number; maxStock: number }> = {
  'ladies-bead-pearl-001': { name: 'Pearl Strand Beaded Watch (Ladies Fashion)', price: 48000, maxStock: 10 },
  'ladies-bead-crystal-002': { name: 'Emerald Obsidian Bead Wrap (Ladies Fashion)', price: 55000, maxStock: 9 },
  'ladies-gold-bangle-003': { name: 'Aurelia Gold-Tone Cuff Bangle (Ladies Fashion)', price: 65000, maxStock: 8 },
  'ladies-gold-chain-004': { name: 'Sovereign Woven Gold-Tone (Ladies Fashion)', price: 72000, maxStock: 8 },
  'ladies-iced-rosegold-005': { name: 'Rose Blush Halo Iced (Ladies Fashion)', price: 95000, maxStock: 6 },
  'ladies-iced-silver-006': { name: 'Diamond-Look Full Iced Pavé (Ladies Fashion)', price: 115000, maxStock: 6 },
};
Object.assign(STUDIO_PREVIEW_PRICES, LADIES_AFFORDABLE_PRICES);

// Preload Mr. Victory Uploaded Ready Stock (Affordable Dashboard ONLY: ₦35,000–₦150,000)
const OWNER_AFFORDABLE_PRICES: Record<string, { name: string; price: number; maxStock: number }> = {
  'mvwc-aff-iced-pave-silver-001': { name: 'Full Iced Pavé Silver-Tone (Green Box)', price: 150000, maxStock: 4 },
  'mvwc-aff-baguette-square-002': { name: 'Baguette Iced Square Roman Silver (Red Box)', price: 150000, maxStock: 4 },
  'mvwc-aff-honeycomb-gold-003': { name: 'Honeycomb Gold-Tone Fluted Calendar (Green Box)', price: 145000, maxStock: 5 },
  'mvwc-aff-octagon-panda-gold-004': { name: 'Brushed Gold-Tone Octagon Panda Chrono (Box)', price: 140000, maxStock: 4 },
  'mvwc-aff-octagon-panda-black-005': { name: 'Stealth Black Octagon Panda Chrono (Box)', price: 140000, maxStock: 4 },
  'mvwc-aff-pintime-thorns-gold-006': { name: 'Pintime Gold-Tone Crown of Thorns Iced Square', price: 135000, maxStock: 5 },
  'mvwc-aff-pintime-thorns-silver-007': { name: 'Pintime Silver-Tone Crown of Thorns Iced Square', price: 130000, maxStock: 5 },
  'mvwc-aff-pintime-thorns-black-008': { name: 'Pintime Black-Ice Crown of Thorns Square', price: 130000, maxStock: 5 },
  'mvwc-aff-script-gold-chrono-009': { name: 'Engraved Script Gold-Tone Chronograph (Box)', price: 130000, maxStock: 5 },
  'mvwc-aff-script-rosegold-chrono-010': { name: 'Engraved Script Rose Gold-Tone Chronograph (Box)', price: 130000, maxStock: 5 },
  'mvwc-aff-script-gunmetal-chrono-011': { name: 'Engraved Script Gunmetal Chronograph (Box)', price: 125000, maxStock: 5 },
  'mvwc-aff-butterfly-iced-trio-012': { name: 'Butterfly Crystal Iced Ladies Watch', price: 115000, maxStock: 9 },
  'mvwc-aff-iced-fluted-pair-013': { name: 'Iced Fluted Crystal Watch (Gold/Two-Tone)', price: 110000, maxStock: 8 },
  'mvwc-aff-black-daydate-couple-014': { name: 'Stealth Black Fluted Day-Date (His/Hers)', price: 105000, maxStock: 8 },
  'mvwc-aff-husky-skeleton-gold-015': { name: 'Husky Gold-Tone Tonneau Skeleton Automatic', price: 100000, maxStock: 5 },
  'mvwc-aff-husky-skeleton-blue-016': { name: 'Husky Silver Tonneau Skeleton (Blue Accent)', price: 95000, maxStock: 5 },
  'mvwc-aff-husky-skeleton-red-017': { name: 'Husky Silver Tonneau Skeleton (Red Accent)', price: 95000, maxStock: 5 },
  'mvwc-aff-poedagar-jumphour-018': { name: 'Poedagar Futuristic Black Jump-Hour Roller', price: 85000, maxStock: 6 },
  'mvwc-aff-poedagar-horizon-019': { name: 'Poedagar Octagon Horizon Dual-Window', price: 85000, maxStock: 5 },
  'mvwc-aff-waffle-prx-orange-020': { name: 'Waffle-Dial Integrated Sport (Black/Orange)', price: 80000, maxStock: 10 },
  'mvwc-aff-waffle-prx-green-021': { name: 'Waffle-Dial Integrated Sport (Black/Green)', price: 80000, maxStock: 10 },
  'mvwc-aff-waffle-prx-blue-022': { name: 'Waffle-Dial Integrated Sport (Sky Blue/Black)', price: 80000, maxStock: 10 },
  'mvwc-aff-poedagar-sq-gold-023': { name: 'Poedagar Square Gold-Tone Chronograph (Boxed)', price: 75000, maxStock: 8 },
  'mvwc-aff-poedagar-sq-black-024': { name: 'Poedagar Square Stealth Black Chronograph (Boxed)', price: 75000, maxStock: 8 },
  'mvwc-aff-poedagar-sq-twotone-025': { name: 'Poedagar Square Two-Tone Black-Dial Chrono (Boxed)', price: 75000, maxStock: 8 },
  'mvwc-aff-poedagar-sq-duo-026': { name: 'Poedagar Square Chronograph (Gold/Two-Tone Duo)', price: 70000, maxStock: 10 },
  'mvwc-aff-mb-spinner-silver-027': { name: 'MB Silver Steel Roman Magnetic-Ball Spinner Dial', price: 70000, maxStock: 6 },
  'mvwc-aff-poedagar-blue-steel-028': { name: 'Poedagar Blue Sunray Integrated Steel (Boxed)', price: 65000, maxStock: 10 },
  'mvwc-aff-poedagar-sq-trio-029': { name: 'Poedagar Minimalist Square Bracelet Watch', price: 65000, maxStock: 9 },
  'mvwc-aff-poedagar-leather-set-030': { name: 'Poedagar Black Dial Leather Day-Date (Gift Bag)', price: 60000, maxStock: 10 },
  'mvwc-aff-denvosi-barrel-031': { name: 'Denvosi Barrel Compass-Numeral Leather (Boxed)', price: 55000, maxStock: 8 },
  'mvwc-aff-white-arabic-cushion-032': { name: 'All-White Matte Arabic Numeral Cushion (Box)', price: 35000, maxStock: 12 },
  'mvwc-aff-citiworld-gold-pair-033': { name: 'Citiworld Classic Gold-Tone Quartz', price: 50000, maxStock: 10 },
  'mvwc-aff-matturi-sport-tray-034': { name: 'Matturi Colour-Strap Integrated Sport Watch', price: 45000, maxStock: 16 },
  'mvwc-aff-quamer-dualtime-gold-035': { name: 'Quamer Gold-Tone Dual-Time Analog/Digital', price: 45000, maxStock: 10 },
  'mvwc-aff-quamer-dualtime-silver-036': { name: 'Quamer Silver-Tone Dual-Time Analog/Digital', price: 42000, maxStock: 10 },
  'mvwc-aff-bw11s-smartwatch-037': { name: 'BW11S Card-Insertion Smart Watch (Cream)', price: 42000, maxStock: 12 },
  'mvwc-aff-shilong-sl11-038': { name: 'ShiLong SL-11 / Ultra 3 Smart Sports Watch', price: 40000, maxStock: 18 },
  'mvwc-aff-led-touch-trio-039': { name: 'Digital LED Touch Silicone Watch', price: 35000, maxStock: 20 },
  'mvwc-aff-iced-square-strap-040': { name: 'Iced Square Roman Leather Watch (Green / Blue Strap)', price: 145000, maxStock: 5 },
  'mvwc-aff-matte-outline-cushion-041': { name: 'Matte Black White-Outline Octagon Cushion (Box & Tool)', price: 35000, maxStock: 12 },
  'mvwc-aff-stealth-black-cushion-042': { name: 'Stealth All-Black Matte Octagon Cushion (Box & Tool)', price: 35000, maxStock: 12 },
  'mvwc-aff-thorns-tray-video-043': { name: 'Crown of Thorns Iced Silver 6-Piece Box', price: 130000, maxStock: 8 },
  'mvwc-aff-fluted-gmt-tray-044': { name: 'Fluted Gold, Two-Tone, GMT & Day-Date Tray Edition', price: 150000, maxStock: 10 },
  'mvwc-aff-velvet-green-tray-045': { name: 'Green & Grey Velvet Collector Tray', price: 140000, maxStock: 10 },
  'mvwc-aff-velvet-black-tray-046': { name: 'Black Velvet Octagon, Sport & Rainbow-Bezel Tray', price: 140000, maxStock: 10 },
  'mvwc-aff-velvet-brown-tray-047': { name: 'Brown Velvet Dress, Square & Tonneau Tray', price: 135000, maxStock: 10 },
  // Executive Signature Reserve (₦300,000 – ₦395,000)
  'lwh-exec-gold-chrono-001': { name: 'Sovereign Executive Gold Chronograph', price: 300000, maxStock: 4 },
  'lwh-exec-emerald-fluted-002': { name: 'Emerald Sunray Fluted Executive', price: 325000, maxStock: 4 },
  'lwh-exec-rosegold-skeleton-003': { name: 'Rose Gold Openworked Atelier', price: 350000, maxStock: 3 },
  'lwh-exec-imperial-gold-004': { name: 'Imperial Full Gold Presidential', price: 375000, maxStock: 3 },
  'lwh-exec-glacier-pave-005': { name: 'Glacier Iced Pavé Executive', price: 395000, maxStock: 2 },
};
Object.assign(STUDIO_PREVIEW_PRICES, OWNER_AFFORDABLE_PRICES);

async function fetchPublicFirestoreDoc(docPath: string): Promise<Record<string, FirestoreValue> | null> {
  if (!FIREBASE_PROJECT_ID) return null;
  const safePath = docPath.replace(/[^a-zA-Z0-9_/\-]/g, '');
  const url = `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(
    FIREBASE_PROJECT_ID,
  )}/databases/${encodeURIComponent(FIRESTORE_DATABASE_ID)}/documents/${safePath}`;
  try {
    const resp = await fetch(url, { signal: AbortSignal.timeout(4500) });
    if (!resp.ok) return null;
    const json = (await resp.json()) as { fields?: Record<string, FirestoreValue> };
    return json.fields || null;
  } catch {
    return null;
  }
}

app.post('/api/orders/verify-totals', async (req: Request, res: Response) => {
  if (!checkRateLimit(`verify:${getClientIp(req)}`, 40, 60_000)) {
    res.status(429).json({ error: 'Too many requests. Please wait a moment.' });
    return;
  }

  const rawItems = Array.isArray(req.body?.items) ? req.body.items : [];
  const shippingId = typeof req.body?.shippingId === 'string' ? req.body.shippingId.slice(0, 80) : '';

  if (rawItems.length === 0 || rawItems.length > 20) {
    res.status(400).json({ error: 'Order must contain between 1 and 20 items.' });
    return;
  }

  try {
    const verifiedItems: Array<{
      productId: string;
      unitPrice: number;
      quantity: number;
      lineTotal: number;
      source: 'firestore' | 'studio_preview';
      tier?: string;
    }> = [];

    for (const raw of rawItems) {
      const productId =
        typeof raw?.productId === 'string' && /^[a-zA-Z0-9_\-]{1,128}$/.test(raw.productId)
          ? raw.productId
          : '';
      const qty = Math.floor(Number(raw?.quantity));
      if (!productId || !Number.isFinite(qty) || qty < 1 || qty > 20) {
        res.status(400).json({ error: 'Invalid product ID or quantity in order.' });
        return;
      }

      const fields = await fetchPublicFirestoreDoc(`products/${productId}`);
      if (fields) {
        const published = fields.published?.booleanValue === true;
        const archived = fields.archived?.booleanValue === true;
        const stock = Math.max(0, Math.floor(readNum(fields.stockQuantity)));
        const price = Math.max(0, Math.round(readNum(fields.price)));
        if (!published || archived) {
          res.status(400).json({ error: `Selected product (${productId}) is not currently available.` });
          return;
        }
        if (stock > 0 && qty > stock) {
          res.status(400).json({
            error: `Requested quantity exceeds available stock (${stock}) for ${fields.name?.stringValue || productId}.`,
          });
          return;
        }
        if (price <= 0) {
          res.status(400).json({ error: `Price for ${fields.name?.stringValue || productId} is pending confirmation.` });
          return;
        }
        verifiedItems.push({
          productId,
          unitPrice: price,
          quantity: qty,
          lineTotal: price * qty,
          source: 'firestore',
          tier: fields.priceTier?.stringValue,
        });
      } else if (STUDIO_PREVIEW_PRICES[productId]) {
        const preview = STUDIO_PREVIEW_PRICES[productId];
        if (qty > preview.maxStock) {
          res.status(400).json({
            error: `Requested quantity exceeds available stock (${preview.maxStock}) for ${preview.name}.`,
          });
          return;
        }
        verifiedItems.push({
          productId,
          unitPrice: preview.price,
          quantity: qty,
          lineTotal: preview.price * qty,
          source: 'studio_preview',
        });
      } else {
        res.status(404).json({ error: `Product (${productId}) could not be verified.` });
        return;
      }
    }

    // Verify Nigerian delivery fee from settings/public + authoritative flat low-budget delivery fee
    let baseShippingFee = 0;
    let deliveryMethod =
      !shippingId || shippingId === 'custom'
        ? 'Custom Delivery Details'
        : 'Nationwide Insured Delivery';
    const settingsFields = await fetchPublicFirestoreDoc('settings/public');
    const shippingList = settingsFields?.shippingOptions?.arrayValue?.values || [];
    if (shippingId && shippingId !== 'custom') {
      for (const entry of shippingList) {
        const f = entry.mapValue?.fields;
        if (f && f.id?.stringValue === shippingId) {
          baseShippingFee = Math.max(0, Math.round(readNum(f.feeUsd)));
          deliveryMethod = (f.label?.stringValue || deliveryMethod).slice(0, 100);
          break;
        }
      }
    }

    const { fee: lowBudgetDeliveryFee, lowBudgetCount } = computeLowBudgetDeliveryFee(verifiedItems);
    const deliveryFee = resolveOrderDeliveryFee(baseShippingFee, shippingId, lowBudgetDeliveryFee);

    const subtotal = verifiedItems.reduce((sum, i) => sum + i.lineTotal, 0);
    const total = subtotal + deliveryFee;

    res.json({
      currency: 'NGN',
      items: verifiedItems.map(({ tier: _tier, ...item }) => item),
      subtotal,
      deliveryFee,
      lowBudgetDeliveryFee: shippingId === 'private-pickup' ? 0 : lowBudgetDeliveryFee,
      lowBudgetCount,
      total,
      deliveryMethod,
      verifiedAt: new Date().toISOString(),
    });
  } catch (err) {
    console.error('Order verification failed:', err);
    res.status(500).json({ error: 'Unable to verify order totals right now.' });
  }
});

// ================= Server-Side Bank Transfer Receipt Verification =================
const RECEIPT_TOKEN_TTL_MS = 15 * 60 * 1000;

function computeImageSha256(buffer: Buffer): string {
  return crypto.createHash('sha256').update(buffer).digest('hex');
}

function signReceiptVerificationToken(imageHash: string, detectedBankName: string): string {
  const payload = Buffer.from(
    JSON.stringify({
      h: imageHash,
      b: detectedBankName.slice(0, 80),
      exp: Date.now() + RECEIPT_TOKEN_TTL_MS,
    }),
  ).toString('base64url');
  const sig = crypto
    .createHmac('sha256', RECEIPT_SIGNING_SECRET)
    .update(payload)
    .digest('base64url');
  return `${payload}.${sig}`;
}

function verifyReceiptVerificationToken(
  token: string,
  expectedImageHash: string,
): { valid: boolean; detectedBankName: string } {
  if (!token || !token.includes('.')) return { valid: false, detectedBankName: '' };
  const parts = token.split('.');
  if (parts.length !== 2) return { valid: false, detectedBankName: '' };
  const [payloadB64, providedSig] = parts;
  const expectedSig = crypto
    .createHmac('sha256', RECEIPT_SIGNING_SECRET)
    .update(payloadB64)
    .digest('base64url');
  const sigBufA = Buffer.from(providedSig);
  const sigBufB = Buffer.from(expectedSig);
  if (sigBufA.length !== sigBufB.length || !crypto.timingSafeEqual(sigBufA, sigBufB)) {
    return { valid: false, detectedBankName: '' };
  }
  try {
    const parsed = JSON.parse(Buffer.from(payloadB64, 'base64url').toString('utf8')) as {
      h?: string;
      b?: string;
      exp?: number;
    };
    if (!parsed.h || parsed.h !== expectedImageHash) return { valid: false, detectedBankName: '' };
    if (!parsed.exp || Date.now() > parsed.exp) return { valid: false, detectedBankName: '' };
    return { valid: true, detectedBankName: typeof parsed.b === 'string' ? parsed.b : '' };
  } catch {
    return { valid: false, detectedBankName: '' };
  }
}

async function verifyBankReceiptImage(
  mimeType: string,
  base64Data: string,
): Promise<ReceiptScreeningResult> {
  if (!process.env.GEMINI_API_KEY?.trim()) {
    console.error('Receipt verification unavailable: GEMINI_API_KEY is not configured.');
    throw new Error('Receipt verification service is temporarily unavailable.');
  }

  const systemInstruction = `You screen image uploads for whether they appear to be a bank-transfer receipt. This is only receipt-format screening; it does not verify that money was sent or received, and it must never approve a payment.

Recognised institutions include:
- Nigerian local commercial & non-interest banks (nigerian_bank): Access Bank, GTBank / Guaranty Trust Bank, Zenith Bank, First Bank / FirstBank, UBA (United Bank for Africa), Fidelity Bank, FCMB, Union Bank, Sterling Bank, Wema Bank / ALAT, Stanbic IBTC, Ecobank, Polaris Bank, Keystone Bank, Unity Bank, Providus Bank, Globus Bank, Parallex Bank, Optimus Bank, SunTrust Bank, Titan Trust Bank, PremiumTrust Bank, Signature Bank, Jaiz Bank, TAJBank, Lotus Bank, Heritage Bank.
- Nigerian fintech / microfinance / mobile money apps (nigerian_fintech): OPay, PalmPay, Kuda, Moniepoint (also written MoneyPoint or Moneypoint), Carbon, VFD / VBank, FairMoney, Mintyn, Sparkle, Rubies, Raven Bank, GoMoney, Eyowo, Paga, Chipper Cash, Remita, Flutterwave, Paystack.
- International banks & global transfer platforms (international_bank): Standard Chartered, Citibank, HSBC, Barclays, Lloyds, NatWest, Santander, Bank of America, JPMorgan Chase, Wells Fargo, TD Bank, Capital One, Wise (TransferWise), Revolut, Payoneer, WorldRemit, Sendwave, LemFi, Grey, Geegpay, Western Union, MoneyGram, PayPal, Cash App, Venmo.

Classify as "bank_receipt" when the image has a plausible bank-transfer confirmation or transaction-receipt structure, even if its institution, logo, colours, layout, or format is unfamiliar. Use bankCategory "unknown" when it appears to be a bank receipt but the institution cannot be identified. Do not require a logo or a specific set of fields; receipts vary by provider and transaction type.
Classify as "unrelated" ONLY when the image is clearly not a bank-transfer receipt (for example a selfie, product photo, meme, unrelated document, or logo alone).
Classify as "uncertain" when it may be a bank receipt but is too blurry, cropped, or ambiguous to tell. This gives the customer a retry path; do not call it unrelated just because details or authenticity cannot be established.
Use confidence to describe certainty, but do not change a plausible receipt to "unrelated" solely because confidence is low. Never claim that a payment was made, and never decide payment approval.

Always explain the decision in one short, polite sentence in plain English.`;

  const prompt =
    'Inspect this image for bank-transfer receipt format. Consider Nigerian banks and fintechs such as GTBank, Access Bank, OPay, and Moniepoint, international institutions, and unfamiliar receipt designs. Return the required JSON classification.';

  let lastError: unknown = null;
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      const interaction = await Promise.race([
        ai.interactions.create({
          model: 'gemini-3.5-flash-lite',
          system_instruction: systemInstruction,
          input: [
            {
              type: 'image',
              mime_type: mimeType,
              data: base64Data,
            },
            {
              type: 'text',
              text: prompt,
            },
          ],
          generation_config: {
            thinking_level: 'minimal',
          },
          store: false,
          response_format: {
            type: 'text',
            mime_type: 'application/json',
            schema: {
              type: 'object',
              properties: {
                classification: {
                  type: 'string',
                  enum: ['bank_receipt', 'unrelated', 'uncertain'],
                  description: 'Whether the image appears to be a bank receipt, is clearly unrelated, or needs a clearer retry.',
                },
                detectedBankName: {
                  type: 'string',
                  description: 'Short institution name, or empty string if it cannot be identified.',
                },
                bankCategory: {
                  type: 'string',
                  enum: ['nigerian_bank', 'nigerian_fintech', 'international_bank', 'unknown', 'not_a_bank_receipt'],
                },
                confidence: {
                  type: 'string',
                  enum: ['high', 'medium', 'low'],
                },
                reason: {
                  type: 'string',
                  description: 'One short polite plain-English sentence explaining the result.',
                },
              },
              required: ['classification', 'detectedBankName', 'bankCategory', 'confidence', 'reason'],
            },
          },
        }),
        new Promise<never>((_, reject) =>
          setTimeout(() => reject(new Error('Receipt verification timed out.')), 20_000),
        ),
      ]);

      const jsonText = interaction.output_text?.trim() || '';
      if (!jsonText) {
        throw new Error('Empty verification response from receipt checker.');
      }
      return parseReceiptScreeningOutput(jsonText);
    } catch (err) {
      lastError = err;
      if (attempt === 0) {
        await new Promise((resolve) => setTimeout(resolve, 600));
      }
    }
  }

  console.error('Receipt verification upstream error:', lastError);
  throw new Error(RECEIPT_SCREENING_MESSAGES.temporaryError);
}

function parseReceiptDataUrl(
  rawDataUrl: unknown,
): { buffer: Buffer; mime: string; ext: string; base64: string } | { error: string } {
  const dataUrl = typeof rawDataUrl === 'string' ? rawDataUrl : '';
  const match = dataUrl.match(/^data:(image\/(?:jpeg|png|webp));base64,([A-Za-z0-9+/=]+)$/);
  if (!match) {
    return { error: 'A payment receipt image (JPEG, PNG, or WebP) is required.' };
  }
  const buffer = Buffer.from(match[2], 'base64');
  if (buffer.length === 0 || buffer.length > 5 * 1024 * 1024) {
    return { error: 'Receipt image must be between 1 byte and 5 MB.' };
  }
  const detected = detectUploadType(buffer, false);
  if (!detected) {
    return { error: 'File contents do not match a valid JPEG, PNG, or WebP receipt image.' };
  }
  return { buffer, mime: detected.mime, ext: detected.ext, base64: match[2] };
}

app.post('/api/orders/verify-receipt', async (req: Request, res: Response) => {
  if (!checkRateLimit(`verify-receipt:${getClientIp(req)}`, 15, 60_000)) {
    res.status(429).json({
      error: 'Too many receipt checks. Please wait a minute before trying again.',
    });
    return;
  }

  const parsed = parseReceiptDataUrl(req.body?.dataUrl);
  if ('error' in parsed) {
    res.status(400).json({ error: parsed.error });
    return;
  }

  try {
    const result = await verifyBankReceiptImage(parsed.mime, parsed.base64);
    if (result.classification === 'unrelated') {
      res.status(422).json({
        approved: false,
        classification: 'unrelated',
        detectedBankName: '',
        bankCategory: 'not_a_bank_receipt',
        confidence: result.confidence,
        reason: result.reason,
        error: result.reason,
      });
      return;
    }
    if (result.classification === 'uncertain') {
      res.status(409).json({
        approved: false,
        classification: 'uncertain',
        retryable: true,
        confidence: result.confidence,
        reason: result.reason || RECEIPT_SCREENING_MESSAGES.retry,
        error: result.reason || RECEIPT_SCREENING_MESSAGES.retry,
      });
      return;
    }

    const imageHash = computeImageSha256(parsed.buffer);
    const verificationToken = signReceiptVerificationToken(imageHash, result.detectedBankName);

    res.json({
      approved: true,
      classification: 'bank_receipt',
      detectedBankName: result.detectedBankName,
      bankCategory: result.bankCategory,
      confidence: result.confidence,
      reason: result.reason,
      verificationToken,
    });
  } catch (err) {
    res.status(503).json({
      approved: false,
      error:
        err instanceof Error
          ? err.message
          : 'Unable to verify the receipt right now. Please try again.',
    });
  }
});

// ================= Secure Customer Bank Transfer Evidence Upload =================
app.post('/api/orders/payment-evidence', async (req: Request, res: Response) => {
  if (!checkRateLimit(`evidence:${getClientIp(req)}`, 15, 60_000)) {
    res.status(429).json({ error: 'Too many uploads. Please wait a minute before trying again.' });
    return;
  }

  const orderReference = typeof req.body?.orderReference === 'string' ? req.body.orderReference.trim() : '';
  if (!/^MVWC-[0-9]{8}-[A-Z0-9]{5}$/.test(orderReference)) {
    res.status(400).json({ error: 'A valid MVWC order reference is required.' });
    return;
  }

  const parsed = parseReceiptDataUrl(req.body?.dataUrl);
  if ('error' in parsed) {
    res.status(400).json({ error: parsed.error });
    return;
  }

  // Enforce bank receipt verification server-side before saving or forwarding to admin
  const imageHash = computeImageSha256(parsed.buffer);
  const providedToken =
    typeof req.body?.verificationToken === 'string' ? req.body.verificationToken.trim() : '';
  const tokenCheck = verifyReceiptVerificationToken(providedToken, imageHash);
  let detectedBankName = tokenCheck.detectedBankName;

  if (!tokenCheck.valid) {
    try {
      const check = await verifyBankReceiptImage(parsed.mime, parsed.base64);
      if (check.classification === 'unrelated') {
        res.status(422).json({
          error: check.reason,
          approved: false,
          classification: 'unrelated',
        });
        return;
      }
      if (check.classification === 'uncertain') {
        res.status(409).json({
          error: check.reason || RECEIPT_SCREENING_MESSAGES.retry,
          approved: false,
          classification: 'uncertain',
          retryable: true,
        });
        return;
      }
      detectedBankName = check.detectedBankName;
    } catch (err) {
      res.status(503).json({
        error:
          err instanceof Error
            ? err.message
            : 'Could not verify the receipt right now. Please try again.',
      });
      return;
    }
  }

  const filename = `${crypto.randomUUID()}${parsed.ext}`;
  const targetPath = path.resolve(EVIDENCE_DIR, filename);
  if (!targetPath.startsWith(EVIDENCE_DIR + path.sep)) {
    res.status(400).json({ error: 'Invalid upload destination.' });
    return;
  }

  await fs.promises.writeFile(targetPath, parsed.buffer);
  res.status(201).json({
    url: `/uploads/evidence/${filename}`,
    mimeType: parsed.mime,
    sizeBytes: parsed.buffer.length,
    detectedBankName,
    status: 'payment_evidence_submitted',
  });
});

// ================= Secure Admin Image Upload Endpoint =================
app.post('/api/admin/upload', async (req: Request, res: Response) => {
  if (!checkRateLimit(`upload:${getClientIp(req)}`, 40, 60_000)) {
    res.status(429).json({ error: 'Upload rate limit exceeded. Please wait a moment.' });
    return;
  }

  const admin = await verifyAdminIdToken(req.headers.authorization);
  if (!admin) {
    res.status(403).json({ error: 'Authorised administrator sign-in required.' });
    return;
  }

  const dataUrl = typeof req.body?.dataUrl === 'string' ? req.body.dataUrl : '';
  const match = dataUrl.match(/^data:(image\/(?:jpeg|png|webp));base64,([A-Za-z0-9+/=]+)$/);
  if (!match) {
    res.status(400).json({ error: 'Only JPEG, PNG, or WebP images are accepted.' });
    return;
  }

  const buffer = Buffer.from(match[2], 'base64');
  if (buffer.length === 0 || buffer.length > 5 * 1024 * 1024) {
    res.status(400).json({ error: 'Image must be between 1 byte and 5 MB.' });
    return;
  }

  const detected = detectUploadType(buffer, false);
  if (!detected) {
    res.status(400).json({ error: 'Uploaded file does not match a valid image format.' });
    return;
  }

  const filename = `${crypto.randomUUID()}${detected.ext}`;
  const targetPath = path.resolve(UPLOADS_DIR, filename);
  if (!targetPath.startsWith(UPLOADS_DIR + path.sep)) {
    res.status(400).json({ error: 'Invalid upload destination.' });
    return;
  }

  await fs.promises.writeFile(targetPath, buffer);
  res.status(201).json({
    url: `/uploads/${filename}`,
    mimeType: detected.mime,
    sizeBytes: buffer.length,
  });
});

// Serve payment receipt images inline for admin review with nosniff; force download for legacy PDFs
app.use(
  '/uploads/evidence',
  express.static(EVIDENCE_DIR, {
    fallthrough: false,
    maxAge: '1h',
    setHeaders: (res, filePath) => {
      res.setHeader('X-Content-Type-Options', 'nosniff');
      const isImage = /\.(jpe?g|png|webp)$/i.test(filePath);
      res.setHeader('Content-Disposition', isImage ? 'inline' : 'attachment');
    },
  }),
);

// Serve uploaded product images safely
app.use(
  '/uploads',
  express.static(UPLOADS_DIR, {
    fallthrough: false,
    maxAge: '30d',
    setHeaders: (res) => {
      res.setHeader('X-Content-Type-Options', 'nosniff');
    },
  }),
);

// Serve verified 40-brand reference watch photography
const WATCHES_DIR = path.resolve(__dirname, 'public', 'watches');
app.use(
  '/watches',
  express.static(WATCHES_DIR, {
    fallthrough: false,
    maxAge: '30d',
    setHeaders: (res) => {
      res.setHeader('X-Content-Type-Options', 'nosniff');
    },
  }),
);

// ================= Absolute Link-Preview Meta Tag Injection =================
function resolvePublicOrigin(req: Request): string {
  const configured = (process.env.APP_URL || '').trim().replace(/\/+$/, '');
  if (/^https?:\/\//i.test(configured)) {
    return configured;
  }
  const forwardedProto = String(req.headers['x-forwarded-proto'] || '').split(',')[0].trim();
  const forwardedHost = String(req.headers['x-forwarded-host'] || '').split(',')[0].trim();
  const proto = forwardedProto || req.protocol || 'https';
  const host = forwardedHost || req.get('host') || `localhost:${PORT}`;
  return `${proto}://${host}`;
}

function injectAbsoluteOgMeta(html: string, req: Request): string {
  const origin = resolvePublicOrigin(req);
  const absIcon = `${origin}/icons/pwa-512x512.png`;
  const absUrl = `${origin}${req.originalUrl === '/' ? '/' : req.path || '/'}`;
  return html
    .replaceAll('content="/icons/pwa-512x512.png"', `content="${absIcon}"`)
    .replaceAll('"logo": "/icons/pwa-512x512.png"', `"logo": "${absIcon}"`)
    .replaceAll('"image": "/icons/pwa-512x512.png"', `"image": "${absIcon}"`)
    .replace('<meta property="og:url" content="/" />', `<meta property="og:url" content="${absUrl}" />`)
    .replace('<!-- LWH_CANONICAL_META -->', `<link rel="canonical" href="${absUrl}" />`);
}

// ================= Vite / Static Frontend Serving =================
async function startServer() {
  const isProd = process.env.NODE_ENV === 'production';

  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'custom',
    });
    app.use(vite.middlewares);
    app.get('*', async (req, res, next) => {
      if (req.path.startsWith('/api/') || req.path.startsWith('/uploads/') || req.path.startsWith('/watches/')) {
        next();
        return;
      }
      const accept = String(req.headers.accept || '');
      if (accept && !accept.includes('text/html') && accept !== '*/*') {
        next();
        return;
      }
      try {
        const indexPath = path.resolve(__dirname, 'index.html');
        const template = await fs.promises.readFile(indexPath, 'utf8');
        const transformed = await vite.transformIndexHtml(req.originalUrl, template);
        res.status(200).set({ 'Content-Type': 'text/html' }).end(injectAbsoluteOgMeta(transformed, req));
      } catch (err) {
        vite.ssrFixStacktrace(err as Error);
        next(err);
      }
    });
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    const indexPath = path.join(distDir, 'index.html');
    app.use(express.static(distDir, { maxAge: '1h', index: false }));
    app.get('*', async (req, res) => {
      try {
        const rawHtml = await fs.promises.readFile(indexPath, 'utf8');
        res.status(200).set({ 'Content-Type': 'text/html' }).end(injectAbsoluteOgMeta(rawHtml, req));
      } catch {
        res.sendFile(indexPath);
      }
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`LWH server listening on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start LWH server:', err);
  process.exit(1);
});
