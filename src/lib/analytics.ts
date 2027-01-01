import { doc, increment, serverTimestamp, setDoc, updateDoc } from 'firebase/firestore';
import type { AnalyticsEventType, BuyerDeviceInfo } from '../../shared/types';
import { db } from './firebase';

const SESSION_KEY = 'mvwc_anon_session_id';
const DEVICE_ID_KEY = 'lwh_unique_device_id_v1';
const DEVICE_REGISTERED_KEY = 'lwh_device_registered_v1';
const VISIT_COUNTED_SESSION_KEY = 'lwh_device_visit_counted_v1';
const DEVICE_COOKIE_NAME = 'lwh_did';

let deviceSyncChain: Promise<void> = Promise.resolve();
let memoryDeviceId = '';

function readCookie(name: string): string {
  try {
    if (typeof document === 'undefined' || !document.cookie) return '';
    const prefix = `${name}=`;
    const parts = document.cookie.split(';');
    for (const part of parts) {
      const trimmed = part.trim();
      if (trimmed.startsWith(prefix)) {
        return decodeURIComponent(trimmed.slice(prefix.length));
      }
    }
  } catch {
    // ignore cookie errors
  }
  return '';
}

function writeCookie(name: string, value: string): void {
  try {
    if (typeof document === 'undefined') return;
    document.cookie = `${name}=${encodeURIComponent(value)}; max-age=31536000; path=/; SameSite=Lax`;
  } catch {
    // ignore cookie errors
  }
}

function stableHash(input: string): string {
  let h1 = 0xdeadbeef ^ input.length;
  let h2 = 0x41c6ce57 ^ input.length;
  for (let i = 0; i < input.length; i++) {
    const ch = input.charCodeAt(i);
    h1 = Math.imul(h1 ^ ch, 2654435761);
    h2 = Math.imul(h2 ^ ch, 1597334677);
  }
  h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
  h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
  return `${(h2 >>> 0).toString(16).padStart(8, '0')}${(h1 >>> 0).toString(16).padStart(8, '0')}`;
}

function isValidDeviceId(id: string): boolean {
  return /^[a-zA-Z0-9_-]{8,64}$/.test(id);
}

function getOrCreatePersistentDeviceId(): string {
  if (memoryDeviceId && isValidDeviceId(memoryDeviceId)) return memoryDeviceId;

  try {
    const fromStorage = localStorage.getItem(DEVICE_ID_KEY) || '';
    if (isValidDeviceId(fromStorage)) {
      memoryDeviceId = fromStorage;
      writeCookie(DEVICE_COOKIE_NAME, fromStorage);
      return fromStorage;
    }
  } catch {
    // localStorage unavailable
  }

  const fromCookie = readCookie(DEVICE_COOKIE_NAME);
  if (isValidDeviceId(fromCookie)) {
    memoryDeviceId = fromCookie;
    try {
      localStorage.setItem(DEVICE_ID_KEY, fromCookie);
    } catch {
      // ignore
    }
    return fromCookie;
  }

  let newId = '';
  try {
    if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
      newId = `dev_${crypto.randomUUID().replace(/-/g, '').slice(0, 24)}`;
    }
  } catch {
    // ignore
  }

  if (!newId) {
    const w = typeof window !== 'undefined' && window.screen ? window.screen.width : 0;
    const h = typeof window !== 'undefined' && window.screen ? window.screen.height : 0;
    const dpr = typeof window !== 'undefined' ? window.devicePixelRatio || 1 : 1;
    const fpSource = [
      detectOsCategory(),
      detectBrowserCategory(),
      `${w}x${h}@${dpr}`,
      typeof navigator !== 'undefined' ? navigator.platform || '' : '',
      typeof navigator !== 'undefined' ? navigator.language || '' : '',
      typeof Intl !== 'undefined' ? Intl.DateTimeFormat().resolvedOptions().timeZone || '' : '',
    ].join('|');
    newId = `dev_fp_${stableHash(fpSource)}`;
  }

  memoryDeviceId = newId;
  try {
    localStorage.setItem(DEVICE_ID_KEY, newId);
  } catch {
    // ignore
  }
  writeCookie(DEVICE_COOKIE_NAME, newId);
  return newId;
}

function getOrCreateSessionId(): string {
  try {
    const existing = sessionStorage.getItem(SESSION_KEY);
    if (existing && /^[a-zA-Z0-9_-]{8,64}$/.test(existing)) return existing;
    const rand = crypto.randomUUID().replace(/-/g, '').slice(0, 24);
    const id = `sess_${rand}`;
    sessionStorage.setItem(SESSION_KEY, id);
    return id;
  } catch {
    return getOrCreatePersistentDeviceId();
  }
}

function detectDeviceCategory(): 'Mobile' | 'Tablet' | 'Desktop' {
  const ua = typeof navigator !== 'undefined' ? navigator.userAgent || '' : '';
  if (/iPad|Tablet|PlayBook|Silk|(Android(?!.*Mobile))/i.test(ua)) return 'Tablet';
  if (/Mobi|Android|iPhone|iPod|BlackBerry|IEMobile|Opera Mini/i.test(ua)) return 'Mobile';
  return 'Desktop';
}

function detectBrowserCategory(): string {
  const ua = typeof navigator !== 'undefined' ? navigator.userAgent || '' : '';
  if (/Edg\//i.test(ua)) return 'Edge';
  if (/OPR\/|Opera/i.test(ua)) return 'Opera';
  if (/CriOS/i.test(ua)) return 'Chrome (iOS)';
  if (/FxiOS/i.test(ua)) return 'Firefox (iOS)';
  if (/Chrome\//i.test(ua) && !/Chromium/i.test(ua)) return 'Chrome';
  if (/Safari\//i.test(ua) && !/Chrome\//i.test(ua)) return 'Safari';
  if (/Firefox\//i.test(ua)) return 'Firefox';
  return 'Other';
}

function detectOsCategory(): string {
  const ua = typeof navigator !== 'undefined' ? navigator.userAgent || '' : '';
  if (/iPhone|iPad|iPod/i.test(ua)) return 'iOS';
  if (/Android/i.test(ua)) return 'Android';
  if (/Windows/i.test(ua)) return 'Windows';
  if (/Mac OS X|Macintosh/i.test(ua)) return 'macOS';
  if (/Linux/i.test(ua)) return 'Linux';
  return 'Other';
}

function detectFriendlyDeviceLabel(): string {
  const ua = typeof navigator !== 'undefined' ? navigator.userAgent || '' : '';
  const rawW = typeof window !== 'undefined' && window.screen ? window.screen.width : 0;
  const rawH = typeof window !== 'undefined' && window.screen ? window.screen.height : 0;
  const w = Math.min(rawW, rawH);
  const h = Math.max(rawW, rawH);
  const dpr = typeof window !== 'undefined' ? Math.round(window.devicePixelRatio || 1) : 1;

  if (/iPhone/i.test(ua)) {
    const dim = `${w}x${h}`;
    if (dim === '428x926' && dpr >= 3) return 'iPhone (12/13 Pro Max · 14 Plus)';
    if (dim === '430x932' && dpr >= 3) return 'iPhone (14/15 Pro Max · 15 Plus)';
    if (dim === '440x956' && dpr >= 3) return 'iPhone (16 Pro Max)';
    if (dim === '402x874' && dpr >= 3) return 'iPhone (16 Pro)';
    if (dim === '393x852' && dpr >= 3) return 'iPhone (14 Pro · 15 · 16)';
    if (dim === '390x844' && dpr >= 3) return 'iPhone (12 · 13 · 14)';
    if (dim === '414x896') return dpr >= 3 ? 'iPhone (XS/11 Pro Max)' : 'iPhone (XR · 11)';
    if (dim === '375x812') return 'iPhone (X · XS · 11 Pro · mini)';
    if (dim === '375x667') return 'iPhone (6/7/8 · SE)';
    return w > 0 ? `iPhone (${dim})` : 'iPhone';
  }

  if (/iPad/i.test(ua)) {
    return w > 0 ? `iPad (${w}x${h})` : 'iPad';
  }

  if (/Android/i.test(ua)) {
    const androidMatch = ua.match(/Android\s[\d.]+;\s*([^;)]+)/i);
    if (androidMatch && androidMatch[1]) {
      const model = androidMatch[1]
        .replace(/\s*Build\/.*$/i, '')
        .replace(/\s*wv\b/i, '')
        .replace(/[^\w\s.\-+]/g, '')
        .trim();
      if (model && model.toLowerCase() !== 'k' && model.length >= 2) {
        return `Android (${model})`.slice(0, 100);
      }
    }
    return detectDeviceCategory() === 'Tablet' ? 'Android Tablet' : 'Android Phone';
  }

  if (/Windows/i.test(ua)) return 'Windows PC';
  if (/Macintosh|Mac OS X/i.test(ua)) return 'Mac Computer';
  if (/Linux/i.test(ua)) return 'Linux PC';
  return detectDeviceCategory();
}

export function detectDeviceInfo(): BuyerDeviceInfo {
  const ua = typeof navigator !== 'undefined' ? navigator.userAgent || '' : '';
  const width = typeof window !== 'undefined' && window.screen ? window.screen.width : 0;
  const height = typeof window !== 'undefined' && window.screen ? window.screen.height : 0;
  const screenSize = width > 0 && height > 0 ? `${width}x${height}` : 'Unknown';
  const parenMatch = ua.match(/\(([^)]+)\)/);
  const hint = parenMatch ? parenMatch[1] : ua;
  return {
    deviceCategory: detectDeviceCategory(),
    browserCategory: detectBrowserCategory().slice(0, 40),
    osCategory: detectOsCategory().slice(0, 40),
    screenSize: screenSize.slice(0, 32),
    userAgentShort: hint.replace(/\s+/g, ' ').trim().slice(0, 180),
  };
}

function getScreenSizeString(): string {
  const width = typeof window !== 'undefined' && window.screen ? window.screen.width : 0;
  const height = typeof window !== 'undefined' && window.screen ? window.screen.height : 0;
  return (width > 0 && height > 0 ? `${width}x${height}` : 'Unknown').slice(0, 32);
}

/**
 * Upserts the visitor's persistent unique device record in Firestore (`visitor_devices`).
 * Never double-counts the same device as a new visitor, while updating `lastSeenAt`
 * immediately so the admin dashboard reflects live visits to the exact second.
 */
function queueVisitorDeviceSync(pagePath: string): void {
  deviceSyncChain = deviceSyncChain
    .then(async () => {
      const deviceId = getOrCreatePersistentDeviceId();
      const ref = doc(db, 'visitor_devices', deviceId);
      const deviceCategory = detectDeviceCategory();
      const deviceLabel = detectFriendlyDeviceLabel().slice(0, 100);
      const browserCategory = detectBrowserCategory().slice(0, 40);
      const osCategory = detectOsCategory().slice(0, 40);
      const screenSize = getScreenSizeString();
      const lastPage = (pagePath || '/').slice(0, 160);

      let isRegistered = false;
      let visitAlreadyCounted = false;
      try {
        isRegistered = localStorage.getItem(DEVICE_REGISTERED_KEY) === '1';
      } catch {
        isRegistered = false;
      }
      try {
        visitAlreadyCounted = sessionStorage.getItem(VISIT_COUNTED_SESSION_KEY) === '1';
      } catch {
        visitAlreadyCounted = false;
      }

      const markCounted = () => {
        try {
          sessionStorage.setItem(VISIT_COUNTED_SESSION_KEY, '1');
        } catch {
          // ignore
        }
      };

      const markRegistered = () => {
        try {
          localStorage.setItem(DEVICE_REGISTERED_KEY, '1');
        } catch {
          // ignore
        }
      };

      const tryCreate = async (): Promise<boolean> => {
        try {
          await setDoc(ref, {
            deviceId,
            deviceCategory,
            deviceLabel,
            browserCategory,
            osCategory,
            screenSize,
            lastPage,
            visitCount: 1,
            firstSeenAt: serverTimestamp(),
            lastSeenAt: serverTimestamp(),
          });
          markRegistered();
          markCounted();
          return true;
        } catch {
          return false;
        }
      };

      const tryUpdate = async (bumpVisit: boolean): Promise<'ok' | 'not_found' | 'failed'> => {
        try {
          await updateDoc(ref, {
            deviceLabel,
            browserCategory,
            osCategory,
            screenSize,
            lastPage,
            ...(bumpVisit ? { visitCount: increment(1) } : {}),
            lastSeenAt: serverTimestamp(),
          });
          markRegistered();
          if (bumpVisit) markCounted();
          return 'ok';
        } catch (err) {
          const msg = err instanceof Error ? err.message : String(err);
          if (msg.includes('No document to update') || msg.includes('not-found')) {
            return 'not_found';
          }
          return 'failed';
        }
      };

      if (!isRegistered) {
        const created = await tryCreate();
        if (!created) {
          // Document already exists on server for this deviceId (e.g. cleared browser cache):
          // update existing device record instead of counting it as a brand-new device.
          await tryUpdate(!visitAlreadyCounted);
        }
        return;
      }

      const result = await tryUpdate(!visitAlreadyCounted);
      if (result === 'not_found') {
        await tryCreate();
      }
    })
    .catch(() => {
      // Fail silently so storefront experience is never disrupted
    });
}

// Privacy-conscious anonymous analytics: no PII, no IPs, non-blocking, device-deduplicated
export function trackEvent(params: {
  eventType: AnalyticsEventType;
  pagePath?: string;
  productId?: string;
  productName?: string;
  searchQuery?: string;
}): void {
  try {
    const safePagePath = (params.pagePath || window.location.pathname || '/').slice(0, 160);
    // Keep visitor_devices strictly up to date on every entry/activity
    if (params.eventType === 'page_view' || params.eventType === 'product_view' || params.eventType === 'checkout_start' || params.eventType === 'order_submitted') {
      queueVisitorDeviceSync(safePagePath);
    }

    const eventId = `ev_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 10)}`;
    const payload = {
      sessionId: getOrCreateSessionId(),
      eventType: params.eventType,
      pagePath: safePagePath,
      productId: (params.productId || '').slice(0, 128),
      productName: (params.productName || '').slice(0, 140),
      searchQuery: (params.searchQuery || '').slice(0, 120),
      deviceCategory: detectDeviceCategory(),
      browserCategory: detectBrowserCategory().slice(0, 40),
      osCategory: detectOsCategory().slice(0, 40),
      createdAt: serverTimestamp(),
    };
    void setDoc(doc(db, 'analytics_events', eventId), payload).catch(() => {
      // Fail silently so storefront experience is never disrupted
    });
  } catch {
    // Non-blocking
  }
}
