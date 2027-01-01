import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  Check,
  CheckCircle2,
  ChevronRight,
  Clock,
  Copy,
  Download,
  FileText,
  ImagePlus,
  Loader2,
  MessageCircle,
  Package,
  RefreshCw,
  Search,
  Share2,
  ShoppingBag,
  XCircle,
} from 'lucide-react';
import type { OrderStatusPublicRecord, WebsiteSettings } from '../../shared/types';
import { fetchOrderStatusByReference } from '../lib/firestoreService';
import {
  formatNaira,
  formatTimestamp,
  orderStatusLabel,
  paymentStatusLabel,
  resolveReceiptImageUrl,
  safeUrl,
} from '../lib/format';
import {
  isValidOrderReference,
  loadRecentCustomerOrders,
  normalizeOrderRef,
  saveRecentCustomerOrder,
  type RecentCustomerOrder,
} from '../lib/orderTracker';
import { SafeImage } from './SafeImage';

interface OrderVerificationViewProps {
  settings: WebsiteSettings;
  initialOrderRef?: string;
  onBack: () => void;
  onBrowseWatches?: () => void;
  onSavedOrdersChanged?: () => void;
}

type OrderFilterTab = 'all' | 'paid' | 'pending' | 'attention';
type OrderBucket = 'paid' | 'pending' | 'attention';

interface DisplayOrderEntry {
  orderReference: string;
  record: OrderStatusPublicRecord;
  cached?: RecentCustomerOrder;
  bucket: OrderBucket;
  syncedLive: boolean;
}

function isPdfUrl(url: string): boolean {
  return /\.pdf($|\?)/i.test(url);
}

function triggerDownload(url: string, filename: string) {
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.rel = 'noopener noreferrer';
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
}

function classifyOrder(record: OrderStatusPublicRecord): OrderBucket {
  if (
    record.paymentStatus === 'payment_confirmed' ||
    ['approved', 'processing', 'dispatched', 'delivered'].includes(record.status)
  ) {
    return 'paid';
  }
  if (record.paymentStatus === 'payment_rejected' || record.status === 'rejected') {
    return 'attention';
  }
  return 'pending';
}

function buildFallbackRecord(cached: RecentCustomerOrder): OrderStatusPublicRecord {
  return {
    orderReference: cached.orderReference,
    status: 'pending_review',
    paymentStatus: cached.evidenceUrl ? 'payment_evidence_submitted' : 'awaiting_payment',
    total: cached.total,
    currency: 'NGN',
    evidenceUrl: cached.evidenceUrl,
    items: cached.items,
    updatedAt: cached.createdAt,
  };
}

function recordToTimestampMs(raw: unknown): number {
  if (!raw) return 0;
  if (typeof raw === 'string') {
    const t = Date.parse(raw);
    return Number.isNaN(t) ? 0 : t;
  }
  if (typeof raw === 'number') return raw;
  if (typeof raw === 'object' && raw !== null && 'toMillis' in raw && typeof (raw as { toMillis: () => number }).toMillis === 'function') {
    return (raw as { toMillis: () => number }).toMillis();
  }
  if (typeof raw === 'object' && raw !== null && 'seconds' in raw && typeof (raw as { seconds: number }).seconds === 'number') {
    return (raw as { seconds: number }).seconds * 1000;
  }
  return 0;
}

export function OrderVerificationView({
  settings,
  initialOrderRef = '',
  onBack,
  onBrowseWatches,
  onSavedOrdersChanged,
}: OrderVerificationViewProps) {
  const [recentOrders, setRecentOrders] = useState<RecentCustomerOrder[]>(() =>
    loadRecentCustomerOrders(),
  );
  const [liveMap, setLiveMap] = useState<Record<string, OrderStatusPublicRecord>>({});
  const [loadingAll, setLoadingAll] = useState(false);

  const [filterTab, setFilterTab] = useState<OrderFilterTab>('all');
  const [queryRef, setQueryRef] = useState(() => normalizeOrderRef(initialOrderRef));
  const [activeRef, setActiveRef] = useState(() => normalizeOrderRef(initialOrderRef));
  const [lookupLoading, setLookupLoading] = useState(false);
  const [lookupError, setLookupError] = useState('');

  // Step 2 selection states (used when viewing a single order)
  const [selectedKeys, setSelectedKeys] = useState<Record<string, boolean>>({});
  const [customPhotoFile, setCustomPhotoFile] = useState<File | null>(null);
  const [customPhotoUrl, setCustomPhotoUrl] = useState<string>('');
  const [copiedMsg, setCopiedMsg] = useState(false);
  const [shareNote, setShareNote] = useState('');

  const displayPhone = settings.contactPhone?.trim() || '08107753090';
  const waDigits =
    (settings.whatsappNumber?.trim() || '2348107753090').replace(/[^\d]/g, '') || '2348107753090';

  // Persist a found live order onto this device so returning buyers see it automatically
  const persistFoundOrder = useCallback(
    (record: OrderStatusPublicRecord) => {
      const ref = normalizeOrderRef(record.orderReference);
      if (!isValidOrderReference(ref)) return;
      const existing = loadRecentCustomerOrders().find(
        (o) => normalizeOrderRef(o.orderReference) === ref,
      );
      const updatedAtIso = recordToTimestampMs(record.updatedAt)
        ? new Date(recordToTimestampMs(record.updatedAt)).toISOString()
        : new Date().toISOString();

      saveRecentCustomerOrder({
        orderReference: ref,
        total: record.total || existing?.total || 0,
        currency: 'NGN',
        evidenceUrl: record.evidenceUrl || existing?.evidenceUrl || '',
        items: record.items?.length ? record.items : existing?.items || [],
        createdAt: existing?.createdAt || updatedAtIso,
      });
      setRecentOrders(loadRecentCustomerOrders());
      onSavedOrdersChanged?.();
    },
    [onSavedOrdersChanged],
  );

  // Sync live status for all orders saved on this device in parallel
  const refreshAllSavedOrders = useCallback(async (ordersToSync?: RecentCustomerOrder[]) => {
    const list = ordersToSync ?? loadRecentCustomerOrders();
    if (list.length === 0) {
      setLiveMap({});
      return;
    }
    setLoadingAll(true);
    try {
      const results = await Promise.allSettled(
        list.map(async (ord) => {
          const ref = normalizeOrderRef(ord.orderReference);
          const rec = await fetchOrderStatusByReference(ref);
          return { ref, rec };
        }),
      );
      const updates: Record<string, OrderStatusPublicRecord> = {};
      results.forEach((res) => {
        if (res.status === 'fulfilled' && res.value.rec) {
          updates[res.value.ref] = res.value.rec;
        }
      });
      if (Object.keys(updates).length > 0) {
        setLiveMap((prev) => ({ ...prev, ...updates }));
      }
    } finally {
      setLoadingAll(false);
    }
  }, []);

  // Load saved device orders & sync live statuses on mount
  useEffect(() => {
    const saved = loadRecentCustomerOrders();
    setRecentOrders(saved);
    void refreshAllSavedOrders(saved);
  }, [refreshAllSavedOrders]);

  // Exact single-reference lookup (also saves newly discovered orders to this device)
  const lookupOrder = useCallback(
    async (refInput: string, openDetail = true) => {
      const clean = normalizeOrderRef(refInput);
      setLookupError('');
      if (!clean) {
        setLookupError('Please enter your order reference (e.g. MVWC-20261228-AB12C).');
        return;
      }
      if (!isValidOrderReference(clean)) {
        setLookupError(
          'Invalid format. Use the exact code shown after checkout, e.g. MVWC-20261228-AB12C.',
        );
        return;
      }

      setLookupLoading(true);
      try {
        const record = await fetchOrderStatusByReference(clean);
        if (!record) {
          const cached = loadRecentCustomerOrders().find(
            (o) => normalizeOrderRef(o.orderReference) === clean,
          );
          if (cached) {
            if (openDetail) setActiveRef(clean);
          } else {
            setLookupError(
              'No order found for that reference yet. Confirm the code or reach us on WhatsApp at 08107753090.',
            );
          }
        } else {
          setLiveMap((prev) => ({ ...prev, [clean]: record }));
          persistFoundOrder(record);
          if (openDetail) setActiveRef(clean);
        }
      } catch {
        setLookupError(
          'Could not check your order status right now. Please try again or contact us on WhatsApp at 08107753090.',
        );
      } finally {
        setLookupLoading(false);
      }
    },
    [persistFoundOrder],
  );

  // If navigated directly with an orderRef (e.g. straight after checkout), open its detail view
  useEffect(() => {
    const cleanInit = normalizeOrderRef(initialOrderRef);
    if (cleanInit && isValidOrderReference(cleanInit)) {
      setQueryRef(cleanInit);
      setActiveRef(cleanInit);
      void lookupOrder(cleanInit, true);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialOrderRef]);

  // Unified list of orders belonging to this device (sorted newest first)
  const allEntries = useMemo<DisplayOrderEntry[]>(() => {
    const byRef = new Map<string, DisplayOrderEntry>();

    for (const cached of recentOrders) {
      const ref = normalizeOrderRef(cached.orderReference);
      const live = liveMap[ref];
      const record = live || buildFallbackRecord(cached);
      byRef.set(ref, {
        orderReference: ref,
        record,
        cached,
        bucket: classifyOrder(record),
        syncedLive: Boolean(live),
      });
    }

    // Include any live-looked-up order even if not yet reflected in recentOrders state
    Object.entries(liveMap).forEach(([ref, rec]) => {
      if (!byRef.has(ref)) {
        byRef.set(ref, {
          orderReference: ref,
          record: rec,
          bucket: classifyOrder(rec),
          syncedLive: true,
        });
      }
    });

    return Array.from(byRef.values()).sort((a, b) => {
      const tA = Math.max(
        recordToTimestampMs(a.cached?.createdAt),
        recordToTimestampMs(a.record.updatedAt),
      );
      const tB = Math.max(
        recordToTimestampMs(b.cached?.createdAt),
        recordToTimestampMs(b.record.updatedAt),
      );
      return tB - tA;
    });
  }, [recentOrders, liveMap]);

  const counts = useMemo(
    () => ({
      all: allEntries.length,
      paid: allEntries.filter((e) => e.bucket === 'paid').length,
      pending: allEntries.filter((e) => e.bucket === 'pending').length,
      attention: allEntries.filter((e) => e.bucket === 'attention').length,
    }),
    [allEntries],
  );

  const filteredEntries = useMemo(() => {
    if (filterTab === 'all') return allEntries;
    return allEntries.filter((e) => e.bucket === filterTab);
  }, [allEntries, filterTab]);

  const activeEntry = useMemo(
    () =>
      activeRef
        ? allEntries.find((e) => normalizeOrderRef(e.orderReference) === normalizeOrderRef(activeRef)) || null
        : null,
    [allEntries, activeRef],
  );

  const statusRecord = activeEntry?.record || null;

  // Pre-select every watch item whenever switching into a different order detail view
  useEffect(() => {
    if (!statusRecord) return;
    const defaults: Record<string, boolean> = {};
    statusRecord.items.forEach((item, idx) => {
      defaults[`${item.productId}-${idx}`] = true;
    });
    setSelectedKeys(defaults);
  }, [statusRecord?.orderReference]);

  // Clean up object URL for uploaded custom watch screenshot
  useEffect(() => {
    return () => {
      if (customPhotoUrl) URL.revokeObjectURL(customPhotoUrl);
    };
  }, [customPhotoUrl]);

  const handleCustomPhotoPick = (file: File | null) => {
    if (customPhotoUrl) URL.revokeObjectURL(customPhotoUrl);
    if (!file) {
      setCustomPhotoFile(null);
      setCustomPhotoUrl('');
      return;
    }
    setCustomPhotoFile(file);
    setCustomPhotoUrl(URL.createObjectURL(file));
  };

  const isApproved = activeEntry?.bucket === 'paid';
  const isRejected = activeEntry?.bucket === 'attention';
  const evidenceUrl = resolveReceiptImageUrl(
    safeUrl(statusRecord?.evidenceUrl || activeEntry?.cached?.evidenceUrl || ''),
  );
  const receiptIsPdf = isPdfUrl(evidenceUrl);

  const selectedItems = useMemo(() => {
    if (!statusRecord) return [];
    return statusRecord.items.filter((item, idx) => selectedKeys[`${item.productId}-${idx}`]);
  }, [statusRecord, selectedKeys]);

  const whatsappMessage = useMemo(() => {
    if (!statusRecord) return '';
    const listToSend = selectedItems.length > 0 ? selectedItems : statusRecord.items;
    const watchLines = listToSend.map(
      (i, idx) => `${idx + 1}. ${i.brandName} — ${i.name} (${i.color}) x${i.quantity}`,
    );
    const lines = [
      `Hello Luxury Watch House (${displayPhone}),`,
      '',
      `My payment for Order *${statusRecord.orderReference}* has been APPROVED.`,
      `Amount Paid: ${formatNaira(statusRecord.total)}`,
      '',
      'Watch(es) I paid for:',
      ...watchLines,
    ];
    if (customPhotoFile) {
      lines.push(
        '',
        '(I am also attaching a screenshot of the exact watch style/color I selected.)',
      );
    }
    lines.push(
      '',
      evidenceUrl
        ? 'I am attaching my payment receipt and the selected watch photo(s) below.'
        : 'I am attaching my payment receipt screenshot and watch photo(s) below.',
    );
    return lines.join('\n');
  }, [statusRecord, selectedItems, displayPhone, customPhotoFile, evidenceUrl]);

  const whatsappLink = `https://wa.me/${waDigits}?text=${encodeURIComponent(whatsappMessage)}`;

  const handleCopyMessage = async () => {
    try {
      await navigator.clipboard.writeText(whatsappMessage);
      setCopiedMsg(true);
      window.setTimeout(() => setCopiedMsg(false), 2000);
    } catch {
      // ignore clipboard errors
    }
  };

  const handleDownloadSelectedWatchPhotos = () => {
    const targets = selectedItems.filter((item) => Boolean(safeUrl(item.imageUrl)));
    if (targets.length === 0 && !customPhotoUrl) return;
    targets.forEach((item, idx) => {
      const url = safeUrl(item.imageUrl);
      const ext = url.split('.').pop()?.split('?')[0]?.slice(0, 5) || 'jpg';
      const cleanName = `${item.name.replace(/[^a-zA-Z0-9]+/g, '-').slice(0, 32)}-${idx + 1}.${ext}`;
      window.setTimeout(() => triggerDownload(url, cleanName), idx * 250);
    });
    if (customPhotoUrl && customPhotoFile) {
      triggerDownload(customPhotoUrl, customPhotoFile.name);
    }
  };

  const handleNativeShare = async () => {
    if (!statusRecord || !navigator.share) return;
    setShareNote('');
    try {
      const files: File[] = [];
      if (evidenceUrl && !receiptIsPdf) {
        const resp = await fetch(evidenceUrl);
        if (resp.ok) {
          const blob = await resp.blob();
          const ext = blob.type.includes('png')
            ? 'png'
            : blob.type.includes('webp')
              ? 'webp'
              : 'jpg';
          files.push(
            new File([blob], `${statusRecord.orderReference}-receipt.${ext}`, {
              type: blob.type || 'image/jpeg',
            }),
          );
        }
      }
      for (const item of selectedItems.slice(0, 4)) {
        const imgUrl = safeUrl(item.imageUrl);
        if (!imgUrl) continue;
        try {
          const resp = await fetch(imgUrl);
          if (resp.ok) {
            const blob = await resp.blob();
            if (blob.type.startsWith('image/')) {
              const ext = blob.type.includes('png')
                ? 'png'
                : blob.type.includes('webp')
                  ? 'webp'
                  : 'jpg';
              files.push(
                new File([blob], `${item.productId}-watch.${ext}`, { type: blob.type }),
              );
            }
          }
        } catch {
          // ignore cross-origin fetch failure
        }
      }
      if (customPhotoFile) files.push(customPhotoFile);

      if (files.length > 0 && navigator.canShare && navigator.canShare({ files })) {
        await navigator.share({
          title: `LWH Order ${statusRecord.orderReference}`,
          text: whatsappMessage,
          files,
        });
      } else {
        await navigator.share({
          title: `LWH Order ${statusRecord.orderReference}`,
          text: whatsappMessage,
        });
      }
    } catch {
      setShareNote(
        'Tip: Download the receipt and watch photo(s), then attach them inside WhatsApp.',
      );
    }
  };

  const steps = [
    { label: 'Order Placed', done: Boolean(statusRecord) },
    {
      label: 'Receipt Submitted',
      done: Boolean(
        statusRecord &&
          (evidenceUrl ||
            statusRecord.paymentStatus === 'payment_evidence_submitted' ||
            statusRecord.paymentStatus === 'payment_under_review' ||
            isApproved),
      ),
    },
    { label: 'Admin Approved', done: isApproved },
    { label: 'Send on WhatsApp', done: false, highlight: isApproved },
  ];

  const statusBadgeClasses = (bucket: OrderBucket) => {
    if (bucket === 'paid') {
      return 'border-[#4CA66E]/45 bg-[#4CA66E]/12 text-[#89D6A5]';
    }
    if (bucket === 'attention') {
      return 'border-[#C95C5C]/45 bg-[#C95C5C]/12 text-[#F2A6A6]';
    }
    return 'border-[#D4AF37]/40 bg-[#D4AF37]/12 text-[#E8CF87]';
  };

  const statusBadgeLabel = (bucket: OrderBucket) => {
    if (bucket === 'paid') return 'Paid & Approved';
    if (bucket === 'attention') return 'Needs Attention';
    return 'Pending Approval';
  };

  return (
    <div className="min-h-screen bg-[#070709] pt-[96px] pb-24">
      <div className="max-w-[980px] mx-auto px-5 sm:px-8 space-y-8">
        <div className="flex flex-wrap items-center justify-between gap-3">
          {activeEntry ? (
            <button
              type="button"
              onClick={() => setActiveRef('')}
              className="inline-flex items-center gap-2 text-xs tracking-[0.14em] uppercase text-[#E8CF87] hover:text-[#D4AF37] cursor-pointer"
            >
              <ArrowLeft className="w-4 h-4" />
              Back to All My Orders ({counts.all})
            </button>
          ) : (
            <button
              type="button"
              onClick={onBack}
              className="inline-flex items-center gap-2 text-xs tracking-[0.14em] uppercase text-[#ABA8A0] hover:text-[#D4AF37] cursor-pointer"
            >
              <ArrowLeft className="w-4 h-4" />
              Back to Boutique
            </button>
          )}

          {counts.all > 0 && (
            <button
              type="button"
              disabled={loadingAll}
              onClick={() => void refreshAllSavedOrders()}
              className="h-9 px-3.5 border border-white/15 text-[11px] uppercase tracking-[0.12em] text-[#F5F3EE] hover:border-[#D4AF37] hover:text-[#E8CF87] flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loadingAll ? 'animate-spin' : ''}`} />
              {loadingAll ? 'Updating…' : 'Refresh All Statuses'}
            </button>
          )}
        </div>

        {/* Header */}
        <div className="pb-6 border-b border-white/10">
          <p className="text-xs tracking-[0.22em] text-[#D4AF37] uppercase mb-2">
            Customers Only · Your Personal Order History
          </p>
          <h1 className="font-display text-4xl sm:text-5xl font-medium text-[#F5F3EE]">
            My Orders
          </h1>
          <p className="mt-3 text-sm text-[#ABA8A0] max-w-2xl leading-relaxed">
            Every order placed from this phone or computer stays saved here — even after you close
            the website and come back later. Check your{' '}
            <strong className="text-[#E8CF87]">pending orders</strong>, view{' '}
            <strong className="text-[#89D6A5]">paid &amp; approved orders</strong>, and unlock{' '}
            <strong className="text-[#F5F3EE]">Step 2 WhatsApp confirmation</strong> to{' '}
            <strong className="text-[#E8CF87]">{displayPhone}</strong>.
          </p>
        </div>

        {/* Exact Reference Lookup (for another device or cleared browser) */}
        <div className="border border-white/12 bg-[#0B0C10] p-5 sm:p-6 space-y-3">
          <p className="text-[11px] uppercase tracking-[0.14em] text-[#9C9A93]">
            Ordered on another phone? Look up &amp; save an order by reference:
          </p>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              void lookupOrder(queryRef, true);
            }}
            className="flex flex-col sm:flex-row gap-3"
          >
            <div className="relative flex-1">
              <Search className="w-4 h-4 text-[#8E8C85] absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={queryRef}
                onChange={(e) => setQueryRef(e.target.value.toUpperCase())}
                placeholder="Enter Order Reference (e.g. MVWC-20261228-AB12C)"
                className="w-full h-11 pl-10 pr-4 bg-[#101218] border border-white/15 font-mono-tabular text-xs sm:text-sm text-[#F5F3EE] placeholder:text-[#6E6D68] focus:outline-none focus:border-[#D4AF37]"
              />
            </div>
            <button
              type="submit"
              disabled={lookupLoading}
              className="h-11 px-6 bg-[#D4AF37] text-[#070709] text-xs font-semibold uppercase tracking-[0.14em] hover:bg-[#E8CF87] flex items-center justify-center gap-2 cursor-pointer shrink-0 disabled:opacity-60"
            >
              {lookupLoading ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <Search className="w-3.5 h-3.5" />
              )}
              Find Order
            </button>
          </form>

          {lookupError && (
            <div className="p-3.5 border border-[#C95C5C]/40 bg-[#C95C5C]/10 text-xs text-[#F2A6A6]">
              {lookupError}
            </div>
          )}
        </div>

        {/* LIST VIEW: All Orders Saved on This Device */}
        {!activeEntry && (
          <div className="space-y-6">
            {/* Summary Cards */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              {(
                [
                  { id: 'all', label: 'All Orders', count: counts.all, accent: 'text-[#F5F3EE]' },
                  {
                    id: 'paid',
                    label: 'Paid & Approved',
                    count: counts.paid,
                    accent: 'text-[#89D6A5]',
                  },
                  {
                    id: 'pending',
                    label: 'Pending Approval',
                    count: counts.pending,
                    accent: 'text-[#E8CF87]',
                  },
                  {
                    id: 'attention',
                    label: 'Needs Attention',
                    count: counts.attention,
                    accent: 'text-[#F2A6A6]',
                  },
                ] as const
              ).map((tab) => {
                const active = filterTab === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setFilterTab(tab.id)}
                    className={`p-4 border text-left transition-colors cursor-pointer ${
                      active
                        ? 'border-[#D4AF37] bg-[#D4AF37]/10'
                        : 'border-white/10 bg-[#0B0C10] hover:border-white/25'
                    }`}
                  >
                    <p className="text-[10px] uppercase tracking-[0.14em] text-[#8E8C85]">
                      {tab.label}
                    </p>
                    <p className={`mt-1.5 font-mono-tabular text-2xl ${tab.accent}`}>
                      {tab.count}
                    </p>
                  </button>
                );
              })}
            </div>

            {/* Filter Strip */}
            {counts.all > 0 && (
              <div className="flex flex-wrap gap-2">
                {(
                  [
                    { id: 'all', label: `All Orders (${counts.all})` },
                    { id: 'paid', label: `Paid & Approved (${counts.paid})` },
                    { id: 'pending', label: `Pending Approval (${counts.pending})` },
                    { id: 'attention', label: `Needs Attention (${counts.attention})` },
                  ] as const
                ).map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => setFilterTab(t.id)}
                    className={`px-3.5 py-1.5 text-xs border transition-colors cursor-pointer ${
                      filterTab === t.id
                        ? 'border-[#D4AF37] bg-[#D4AF37] text-[#070709] font-semibold'
                        : 'border-white/12 bg-[#0B0C10] text-[#ABA8A0] hover:border-[#D4AF37]/50 hover:text-[#F5F3EE]'
                    }`}
                  >
                    {t.label}
                  </button>
                ))}
              </div>
            )}

            {/* Empty States */}
            {counts.all === 0 ? (
              <div className="border border-white/10 bg-[#0B0C10] p-10 sm:p-14 text-center space-y-4">
                <div className="w-12 h-12 mx-auto border border-[#D4AF37]/35 bg-[#D4AF37]/10 flex items-center justify-center">
                  <ShoppingBag className="w-5 h-5 text-[#D4AF37]" />
                </div>
                <h2 className="font-display text-2xl sm:text-3xl text-[#F5F3EE]">
                  No Orders on This Device Yet
                </h2>
                <p className="text-xs sm:text-sm text-[#8E8C85] max-w-md mx-auto leading-relaxed">
                  When you place an order on this phone or computer, it appears here automatically so
                  you can check whether it is pending approval or already paid and approved.
                </p>
                <div className="pt-2 flex flex-wrap justify-center gap-3">
                  <button
                    type="button"
                    onClick={onBrowseWatches || onBack}
                    className="h-11 px-6 bg-[#D4AF37] text-[#070709] text-xs font-semibold uppercase tracking-[0.14em] hover:bg-[#E8CF87] cursor-pointer"
                  >
                    Browse Watches
                  </button>
                  <a
                    href={`https://wa.me/${waDigits}?text=${encodeURIComponent(
                      `Hello Luxury Watch House (${displayPhone}), I need help finding my watch order.`,
                    )}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="h-11 px-5 border border-white/15 text-xs text-[#F5F3EE] hover:border-[#D4AF37] hover:text-[#E8CF87] inline-flex items-center gap-2"
                  >
                    <MessageCircle className="w-4 h-4 text-[#D4AF37]" />
                    WhatsApp Support ({displayPhone})
                  </a>
                </div>
              </div>
            ) : filteredEntries.length === 0 ? (
              <div className="border border-white/10 bg-[#0B0C10] p-10 text-center space-y-2">
                <Package className="w-6 h-6 text-[#8E8C85] mx-auto" />
                <p className="text-sm text-[#F5F3EE]">No orders in this filter yet.</p>
                <button
                  type="button"
                  onClick={() => setFilterTab('all')}
                  className="text-xs text-[#D4AF37] underline cursor-pointer"
                >
                  Show all my orders ({counts.all})
                </button>
              </div>
            ) : (
              <div className="space-y-4">
                {filteredEntries.map((entry) => {
                  const firstItem = entry.record.items[0];
                  const itemCount = entry.record.items.reduce((s, i) => s + (i.quantity || 1), 0);
                  const dateVal = entry.record.updatedAt || entry.cached?.createdAt;

                  return (
                    <div
                      key={entry.orderReference}
                      className="border border-white/12 bg-[#0B0C10] hover:border-[#D4AF37]/45 transition-colors p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center gap-4"
                    >
                      {/* Watch Thumbnail(s) */}
                      <div className="flex items-center gap-2 shrink-0">
                        <div className="w-16 h-16 bg-[#050507] border border-white/10 overflow-hidden shrink-0">
                          {firstItem ? (
                            <SafeImage
                              src={firstItem.imageUrl}
                              alt={firstItem.name}
                              fallbackLabel={firstItem.brandName}
                              className="w-full h-full object-cover"
                            />
                          ) : (
                            <div className="w-full h-full flex items-center justify-center">
                              <Package className="w-5 h-5 text-[#6E6D68]" />
                            </div>
                          )}
                        </div>
                        {entry.record.items.length > 1 && (
                          <span className="text-[10px] font-mono-tabular px-1.5 py-1 bg-[#14161D] border border-white/12 text-[#ABA8A0]">
                            +{entry.record.items.length - 1}
                          </span>
                        )}
                      </div>

                      {/* Details */}
                      <div className="flex-1 min-w-0 space-y-1.5">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-mono-tabular text-sm sm:text-base text-[#E8CF87]">
                            {entry.orderReference}
                          </span>
                          <span
                            className={`px-2 py-0.5 text-[10px] uppercase tracking-[0.12em] border ${statusBadgeClasses(
                              entry.bucket,
                            )}`}
                          >
                            {statusBadgeLabel(entry.bucket)}
                          </span>
                        </div>

                        <p className="text-xs text-[#D6D3CB] truncate">
                          {firstItem
                            ? `${firstItem.brandName} — ${firstItem.name}${
                                entry.record.items.length > 1
                                  ? ` & ${entry.record.items.length - 1} more`
                                  : ''
                              }`
                            : 'Watch Order'}
                        </p>

                        <p className="text-[11px] text-[#8E8C85] tabular-nums">
                          {itemCount} watch{itemCount === 1 ? '' : 'es'} ·{' '}
                          <strong className="text-[#F5F3EE]">
                            {formatNaira(entry.record.total)}
                          </strong>
                          {dateVal ? ` · ${formatTimestamp(dateVal)}` : ''}
                        </p>
                      </div>

                      {/* Action */}
                      <button
                        type="button"
                        onClick={() => {
                          setActiveRef(entry.orderReference);
                          void lookupOrder(entry.orderReference, true);
                        }}
                        className={`h-10 px-4 text-[11px] font-semibold uppercase tracking-[0.12em] flex items-center justify-center gap-1.5 shrink-0 cursor-pointer transition-colors ${
                          entry.bucket === 'paid'
                            ? 'bg-[#D4AF37] text-[#070709] hover:bg-[#E8CF87]'
                            : 'border border-white/20 text-[#F5F3EE] hover:border-[#D4AF37] hover:text-[#E8CF87]'
                        }`}
                      >
                        {entry.bucket === 'paid' ? 'Step 2 WhatsApp' : 'View Order'}
                        <ChevronRight className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  );
                })}
              </div>
            )}

            <p className="text-[11px] text-[#6E6D68] text-center pt-2">
              Privacy note: This page shows only orders placed or looked up on this device. No
              customer names, phone numbers, or delivery addresses are ever displayed publicly.
            </p>
          </div>
        )}

        {/* DETAIL VIEW: Single Order Pipeline & Step 2 WhatsApp Confirmation */}
        {activeEntry && statusRecord && (
          <div className="space-y-6">
            {/* Progress Pipeline */}
            <div className="border border-white/12 bg-[#0B0C10] p-5 sm:p-7 space-y-5">
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div>
                  <p className="text-[10px] uppercase tracking-[0.16em] text-[#8E8C85]">
                    Order Reference
                  </p>
                  <p className="font-mono-tabular text-xl sm:text-2xl text-[#E8CF87] mt-1">
                    {statusRecord.orderReference}
                  </p>
                  <p className="text-xs text-[#9C9A93] mt-1 tabular-nums">
                    Total:{' '}
                    <strong className="text-[#F5F3EE]">
                      {formatNaira(statusRecord.total)}
                    </strong>{' '}
                    · Order: {orderStatusLabel(statusRecord.status)} · Payment:{' '}
                    {paymentStatusLabel(statusRecord.paymentStatus)}
                  </p>
                  {statusRecord.updatedAt && (
                    <p className="text-[11px] text-[#7E7C76] mt-0.5">
                      Last updated: {formatTimestamp(statusRecord.updatedAt)}
                    </p>
                  )}
                </div>

                <button
                  type="button"
                  disabled={lookupLoading}
                  onClick={() => void lookupOrder(statusRecord.orderReference, true)}
                  className="h-9 px-3.5 border border-white/15 text-xs text-[#F5F3EE] hover:border-[#D4AF37] hover:text-[#E8CF87] flex items-center gap-1.5 cursor-pointer"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${lookupLoading ? 'animate-spin' : ''}`} />
                  Refresh Status
                </button>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-2">
                {steps.map((step, idx) => (
                  <div
                    key={step.label}
                    className={`p-3 border text-xs ${
                      step.done
                        ? 'border-[#4CA66E]/45 bg-[#4CA66E]/10 text-[#9BE0B5]'
                        : step.highlight
                          ? 'border-[#D4AF37] bg-[#D4AF37]/12 text-[#E8CF87]'
                          : 'border-white/10 bg-[#0F1015] text-[#8E8C85]'
                    }`}
                  >
                    <p className="text-[10px] uppercase tracking-[0.12em] opacity-80">
                      Step {idx + 1}
                    </p>
                    <p className="mt-1 font-medium flex items-center gap-1.5">
                      {step.done && <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />}
                      {step.label}
                    </p>
                  </div>
                ))}
              </div>
            </div>

            {/* Rejected State */}
            {isRejected && (
              <div className="border border-[#C95C5C]/45 bg-[#C95C5C]/10 p-6 sm:p-7 space-y-4">
                <div className="flex items-start gap-3">
                  <XCircle className="w-6 h-6 text-[#F2A6A6] shrink-0 mt-0.5" />
                  <div>
                    <h2 className="font-display text-2xl text-[#F5F3EE]">
                      Payment Needs Clarification
                    </h2>
                    <p className="mt-1.5 text-sm text-[#F2A6A6] leading-relaxed">
                      Our admin could not verify this transfer yet. Please contact customer service
                      on WhatsApp at <strong>{displayPhone}</strong> with your order reference and
                      transfer receipt so we can sort it out immediately.
                    </p>
                  </div>
                </div>
                <a
                  href={`https://wa.me/${waDigits}?text=${encodeURIComponent(
                    `Hello Luxury Watch House (${displayPhone}), I need help with payment verification for Order ${statusRecord.orderReference} (${formatNaira(statusRecord.total)}).`,
                  )}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex h-11 px-6 bg-[#D4AF37] text-[#070709] text-xs font-semibold uppercase tracking-[0.12em] items-center gap-2 hover:bg-[#E8CF87]"
                >
                  <MessageCircle className="w-4 h-4" />
                  Contact Customer Service ({displayPhone})
                </a>
              </div>
            )}

            {/* Pending / Awaiting Approval State */}
            {!isApproved && !isRejected && (
              <div className="border border-[#D4AF37]/30 bg-[#0C0D11] p-6 sm:p-8 space-y-6">
                <div className="flex items-start gap-3.5">
                  <Clock className="w-6 h-6 text-[#D4AF37] shrink-0 mt-0.5" />
                  <div>
                    <p className="text-[11px] uppercase tracking-[0.16em] text-[#D4AF37]">
                      Waiting for Admin Approval
                    </p>
                    <h2 className="font-display text-2xl sm:text-3xl text-[#F5F3EE] mt-1">
                      Payment Under Review
                    </h2>
                    <p className="mt-2 text-sm text-[#ABA8A0] leading-relaxed">
                      Once our admin confirms receipt of your{' '}
                      <strong className="text-[#E8CF87]">
                        {formatNaira(statusRecord.total)}
                      </strong>{' '}
                      transfer, this order automatically moves to{' '}
                      <strong className="text-[#89D6A5]">Paid &amp; Approved</strong> and unlocks{' '}
                      <strong className="text-[#F5F3EE]">Step 2</strong> so you can pick the picture
                      of your watch and send it with your receipt on WhatsApp to{' '}
                      <strong className="text-[#E8CF87]">{displayPhone}</strong>.
                    </p>
                  </div>
                </div>

                {/* Ordered watches summary */}
                {statusRecord.items.length > 0 && (
                  <div className="space-y-2.5">
                    <p className="text-[10px] uppercase tracking-[0.14em] text-[#8E8C85]">
                      Watch(es) in This Pending Order
                    </p>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      {statusRecord.items.map((item, idx) => (
                        <div
                          key={`${item.productId}-${idx}`}
                          className="p-3 border border-white/10 bg-[#070709] flex items-center gap-3"
                        >
                          <div className="w-14 h-14 bg-[#050507] border border-white/10 overflow-hidden shrink-0">
                            <SafeImage
                              src={item.imageUrl}
                              alt={item.name}
                              fallbackLabel={item.brandName}
                              className="w-full h-full object-cover"
                            />
                          </div>
                          <div className="text-xs min-w-0">
                            <p className="text-[10px] uppercase tracking-[0.12em] text-[#D4AF37]">
                              {item.brandName}
                            </p>
                            <p className="text-[#F5F3EE] font-medium truncate">{item.name}</p>
                            <p className="text-[#8E8C85]">
                              {item.color} · Qty {item.quantity}
                            </p>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {evidenceUrl && (
                  <div className="p-4 border border-white/10 bg-[#070709] space-y-2.5 max-w-sm">
                    <p className="text-[10px] uppercase tracking-[0.14em] text-[#8E8C85]">
                      Your Submitted Receipt (Saved)
                    </p>
                    {receiptIsPdf ? (
                      <div className="flex items-center gap-2.5 text-xs text-[#F5F3EE]">
                        <FileText className="w-5 h-5 text-[#D4AF37]" />
                        PDF Receipt Uploaded
                      </div>
                    ) : (
                      <img
                        src={evidenceUrl}
                        alt="Submitted payment receipt"
                        className="w-full max-h-56 object-contain bg-[#050507] border border-white/10"
                      />
                    )}
                  </div>
                )}

                <div className="flex flex-wrap gap-3">
                  <button
                    type="button"
                    disabled={lookupLoading}
                    onClick={() => void lookupOrder(statusRecord.orderReference, true)}
                    className="h-11 px-6 bg-[#D4AF37] text-[#070709] text-xs font-semibold uppercase tracking-[0.12em] hover:bg-[#E8CF87] flex items-center gap-2 cursor-pointer"
                  >
                    <RefreshCw className={`w-4 h-4 ${lookupLoading ? 'animate-spin' : ''}`} />
                    Check If Approved Now
                  </button>
                  <a
                    href={`https://wa.me/${waDigits}?text=${encodeURIComponent(
                      `Hello Luxury Watch House (${displayPhone}), I just submitted payment for Order ${statusRecord.orderReference} (${formatNaira(statusRecord.total)}). Please help check approval.`,
                    )}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="h-11 px-5 border border-white/20 text-xs text-[#F5F3EE] hover:border-[#D4AF37] hover:text-[#E8CF87] flex items-center gap-2"
                  >
                    <MessageCircle className="w-4 h-4 text-[#D4AF37]" />
                    WhatsApp Support ({displayPhone})
                  </a>
                </div>
              </div>
            )}

            {/* STEP 2 UNLOCKED: Send Watch Photo & Receipt on WhatsApp */}
            {isApproved && (
              <div className="space-y-6">
                <div className="border border-[#4CA66E]/45 bg-[#4CA66E]/10 p-6 sm:p-7 flex items-start gap-3.5">
                  <CheckCircle2 className="w-7 h-7 text-[#89D6A5] shrink-0 mt-0.5" />
                  <div>
                    <p className="text-[11px] uppercase tracking-[0.18em] text-[#89D6A5]">
                      Payment Approved — Step 2 Unlocked
                    </p>
                    <h2 className="font-display text-2xl sm:text-3xl text-[#F5F3EE] mt-1">
                      Send Your Watch Photo &amp; Receipt on WhatsApp
                    </h2>
                    <p className="mt-2 text-sm text-[#D6E8DC] leading-relaxed">
                      Your payment has been verified by Mr. Victory. Complete Step 2 below by
                      confirming the picture of the watch you paid for and sending both your{' '}
                      <strong>receipt</strong> and <strong>watch photo(s)</strong> to WhatsApp{' '}
                      <strong>{displayPhone}</strong>.
                    </p>
                  </div>
                </div>

                {/* 1. Auto-Displayed Receipt */}
                <div className="border border-white/12 bg-[#0B0C10] p-6 space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <p className="text-[10px] uppercase tracking-[0.16em] text-[#D4AF37]">
                        Part 1 of 2 — Payment Receipt
                      </p>
                      <h3 className="font-display text-2xl text-[#F5F3EE] mt-0.5">
                        Your Submitted Payment Receipt
                      </h3>
                    </div>
                    {evidenceUrl && (
                      <a
                        href={evidenceUrl}
                        download={`${statusRecord.orderReference}-receipt`}
                        className="h-10 px-4 border border-[#D4AF37]/50 text-xs font-medium uppercase tracking-[0.1em] text-[#E8CF87] hover:bg-[#D4AF37] hover:text-[#070709] flex items-center gap-2 transition-colors"
                      >
                        <Download className="w-3.5 h-3.5" />
                        Download Receipt
                      </a>
                    )}
                  </div>

                  {evidenceUrl ? (
                    receiptIsPdf ? (
                      <div className="p-5 border border-white/12 bg-[#070709] flex items-center gap-3">
                        <FileText className="w-7 h-7 text-[#D4AF37] shrink-0" />
                        <div className="text-xs">
                          <p className="text-[#F5F3EE] font-medium">
                            PDF Transfer Receipt Ready ({statusRecord.orderReference})
                          </p>
                          <p className="text-[#8E8C85] mt-0.5">
                            Tap &ldquo;Download Receipt&rdquo; above and attach it in WhatsApp.
                          </p>
                        </div>
                      </div>
                    ) : (
                      <div className="border border-white/12 bg-[#050507] p-3 flex justify-center">
                        <img
                          src={evidenceUrl}
                          alt={`Payment receipt for ${statusRecord.orderReference}`}
                          className="max-h-80 w-auto object-contain"
                        />
                      </div>
                    )
                  ) : (
                    <div className="p-4 border border-[#D4AF37]/30 bg-[#D4AF37]/8 text-xs text-[#E8CF87] leading-relaxed">
                      No receipt file was uploaded online for this order — simply attach your bank
                      transfer alert screenshot from your phone gallery when WhatsApp opens.
                    </div>
                  )}
                </div>

                {/* 2. Select Watch Photo(s) */}
                <div className="border border-white/12 bg-[#0B0C10] p-6 space-y-5">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <p className="text-[10px] uppercase tracking-[0.16em] text-[#D4AF37]">
                        Part 2 of 2 — Select Watch Picture(s)
                      </p>
                      <h3 className="font-display text-2xl text-[#F5F3EE] mt-0.5">
                        Choose the Watch(es) You Paid For
                      </h3>
                    </div>
                    <button
                      type="button"
                      onClick={handleDownloadSelectedWatchPhotos}
                      className="h-10 px-4 border border-white/20 text-xs text-[#F5F3EE] hover:border-[#D4AF37] hover:text-[#E8CF87] flex items-center gap-2 cursor-pointer transition-colors"
                    >
                      <Download className="w-3.5 h-3.5 text-[#D4AF37]" />
                      Download Selected Photo(s)
                    </button>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                    {statusRecord.items.map((item, idx) => {
                      const key = `${item.productId}-${idx}`;
                      const checked = Boolean(selectedKeys[key]);
                      return (
                        <button
                          key={key}
                          type="button"
                          onClick={() =>
                            setSelectedKeys((prev) => ({ ...prev, [key]: !prev[key] }))
                          }
                          className={`text-left border transition-all overflow-hidden cursor-pointer ${
                            checked
                              ? 'border-[#D4AF37] bg-[#D4AF37]/10'
                              : 'border-white/12 bg-[#070709] opacity-70 hover:opacity-100'
                          }`}
                        >
                          <div className="relative aspect-[4/3] bg-[#050507]">
                            <SafeImage
                              src={item.imageUrl}
                              alt={item.name}
                              fallbackLabel={item.brandName}
                              className="w-full h-full object-cover"
                            />
                            <span
                              className={`absolute top-2.5 right-2.5 w-6 h-6 flex items-center justify-center border ${
                                checked
                                  ? 'bg-[#D4AF37] border-[#D4AF37] text-[#070709]'
                                  : 'bg-black/70 border-white/30 text-transparent'
                              }`}
                            >
                              <Check className="w-4 h-4 stroke-[2.5]" />
                            </span>
                          </div>
                          <div className="p-3.5 text-xs">
                            <p className="text-[10px] uppercase tracking-[0.12em] text-[#D4AF37]">
                              {item.brandName}
                            </p>
                            <p className="text-[#F5F3EE] font-medium mt-0.5 line-clamp-1">
                              {item.name}
                            </p>
                            <p className="text-[#8E8C85] mt-0.5">
                              {item.color} · Qty {item.quantity}
                            </p>
                          </div>
                        </button>
                      );
                    })}

                    {/* Optional Custom Screenshot / Shade Selection */}
                    <label className="border border-dashed border-white/25 bg-[#070709] hover:border-[#D4AF37]/60 transition-colors flex flex-col items-center justify-center p-5 text-center cursor-pointer min-h-[200px]">
                      {customPhotoUrl ? (
                        <div className="w-full space-y-2">
                          <img
                            src={customPhotoUrl}
                            alt="Uploaded watch photo"
                            className="w-full h-36 object-cover border border-[#D4AF37]/40"
                          />
                          <p className="text-[11px] text-[#E8CF87] truncate">
                            {customPhotoFile?.name} (Tap to change)
                          </p>
                        </div>
                      ) : (
                        <>
                          <ImagePlus className="w-6 h-6 text-[#D4AF37] mb-2" />
                          <p className="text-xs text-[#F5F3EE] font-medium">
                            Add Watch Photo / Screenshot
                          </p>
                          <p className="text-[11px] text-[#8E8C85] mt-1">
                            Optional — pick a screenshot from a tray video or your gallery
                          </p>
                        </>
                      )}
                      <input
                        type="file"
                        accept="image/*"
                        className="hidden"
                        onChange={(e) => handleCustomPhotoPick(e.target.files?.[0] || null)}
                      />
                    </label>
                  </div>
                </div>

                {/* 3. WhatsApp Send Panel */}
                <div className="border border-[#D4AF37]/40 bg-[#0C0D11] p-6 sm:p-7 space-y-5">
                  <div>
                    <p className="text-[10px] uppercase tracking-[0.16em] text-[#D4AF37]">
                      Final Step — WhatsApp Confirmation
                    </p>
                    <h3 className="font-display text-2xl text-[#F5F3EE] mt-0.5">
                      Send to Luxury Watch House on WhatsApp ({displayPhone})
                    </h3>
                  </div>

                  <pre className="p-4 bg-[#070709] border border-white/10 text-xs text-[#D6D3CB] whitespace-pre-wrap font-sans leading-relaxed">
                    {whatsappMessage}
                  </pre>

                  {shareNote && <p className="text-xs text-[#E8CF87]">{shareNote}</p>}

                  <div className="flex flex-col sm:flex-row flex-wrap gap-3">
                    <a
                      href={whatsappLink}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="flex-1 min-w-[240px] h-13 px-6 bg-[#D4AF37] text-[#070709] text-xs font-semibold uppercase tracking-[0.14em] hover:bg-[#E8CF87] flex items-center justify-center gap-2 transition-colors"
                    >
                      <MessageCircle className="w-4 h-4" />
                      Send on WhatsApp ({displayPhone})
                    </a>

                    {typeof navigator !== 'undefined' && typeof navigator.share === 'function' && (
                      <button
                        type="button"
                        onClick={() => void handleNativeShare()}
                        className="h-13 px-5 border border-[#D4AF37]/50 text-xs font-medium uppercase tracking-[0.12em] text-[#E8CF87] hover:bg-[#D4AF37]/15 flex items-center justify-center gap-2 cursor-pointer"
                      >
                        <Share2 className="w-4 h-4" />
                        Share Photos &amp; Receipt
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={() => void handleCopyMessage()}
                      className="h-13 px-5 border border-white/20 text-xs uppercase tracking-[0.12em] text-[#F5F3EE] hover:border-[#D4AF37] flex items-center justify-center gap-2 cursor-pointer"
                    >
                      {copiedMsg ? (
                        <>
                          <Check className="w-4 h-4 text-[#89D6A5]" />
                          Copied
                        </>
                      ) : (
                        <>
                          <Copy className="w-4 h-4" />
                          Copy Message
                        </>
                      )}
                    </button>
                  </div>

                  <p className="text-[11px] text-[#8E8C85] leading-relaxed">
                    WhatsApp opens directly to{' '}
                    <strong className="text-[#F5F3EE]">{displayPhone}</strong> with your order
                    details ready. Tap the paperclip icon (📎) inside WhatsApp to attach your
                    downloaded payment receipt and selected watch picture(s).
                  </p>
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
