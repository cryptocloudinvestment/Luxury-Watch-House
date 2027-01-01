import { useMemo, useState } from 'react';
import {
  CheckCircle2,
  Download,
  ExternalLink,
  FileText,
  Loader2,
  Mail,
  MapPin,
  Monitor,
  Phone,
  Search,
  Smartphone,
  Tablet,
  X,
  XCircle,
  ZoomIn,
} from 'lucide-react';
import type {
  BuyerDeviceInfo,
  OrderRecord,
  PaymentStatus,
  PaymentSubmissionRecord,
} from '../../../shared/types';
import { adminUpdateOrderPaymentStatus } from '../../lib/firestoreService';
import {
  formatNaira,
  formatRelativeTime,
  formatTimestamp,
  orderStatusLabel,
  paymentStatusLabel,
  paymentStatusTone,
  resolveReceiptImageUrl,
  safeUrl,
} from '../../lib/format';
import { parseReadableFirestoreError } from '../../lib/firebase';
import { SafeImage } from '../SafeImage';

interface AdminReceiptsTabProps {
  orders: OrderRecord[];
  submissions: PaymentSubmissionRecord[];
  nowMs: number;
  onRefresh: () => Promise<void>;
}

type ReceiptFilter = 'pending' | 'approved' | 'rejected' | 'all';

function isPdfUrl(url: string): boolean {
  return /\.pdf($|\?)/i.test(url);
}

function DeviceIcon({ category }: { category?: BuyerDeviceInfo['deviceCategory'] }) {
  if (category === 'Mobile') return <Smartphone className="w-3.5 h-3.5 text-[#D4AF37] shrink-0" />;
  if (category === 'Tablet') return <Tablet className="w-3.5 h-3.5 text-[#D4AF37] shrink-0" />;
  return <Monitor className="w-3.5 h-3.5 text-[#D4AF37] shrink-0" />;
}

export function AdminReceiptsTab({ orders, submissions, nowMs, onRefresh }: AdminReceiptsTabProps) {
  const [filter, setFilter] = useState<ReceiptFilter>('pending');
  const [search, setSearch] = useState('');
  const [notesByOrderId, setNotesByOrderId] = useState<Record<string, string>>({});
  const [busyOrderId, setBusyOrderId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{ orderId: string; type: 'ok' | 'err'; text: string } | null>(null);
  const [zoomImageUrl, setZoomImageUrl] = useState<string | null>(null);

  const submissionsByRef = useMemo(() => {
    const map = new Map<string, PaymentSubmissionRecord[]>();
    for (const sub of submissions) {
      const key = sub.orderReference.trim().toUpperCase();
      const list = map.get(key) || [];
      list.push(sub);
      map.set(key, list);
    }
    return map;
  }, [submissions]);

  const entries = useMemo(() => {
    return orders.map((order) => {
      const subs = submissionsByRef.get(order.orderReference.trim().toUpperCase()) || [];
      const latestSub = subs[0];
      const evidenceUrl = safeUrl(
        subs.find((s) => Boolean(safeUrl(s.evidenceUrl)))?.evidenceUrl || order.evidenceUrl || '',
      );
      const effectivePaymentStatus: PaymentStatus =
        order.paymentStatus === 'awaiting_payment' && subs.length > 0
          ? latestSub.status || 'payment_evidence_submitted'
          : order.paymentStatus || 'awaiting_payment';
      const deviceInfo = order.deviceInfo || latestSub?.deviceInfo;
      const senderName = order.senderName || latestSub?.senderName || order.customerName;
      const transferNote = order.transferNote || latestSub?.transferNote || '';
      const submittedAmount = latestSub?.amount || order.total || 0;
      return {
        order,
        latestSub,
        evidenceUrl,
        effectivePaymentStatus,
        deviceInfo,
        senderName,
        transferNote,
        submittedAmount,
      };
    });
  }, [orders, submissionsByRef]);

  const counts = useMemo(
    () => ({
      pending: entries.filter(
        (e) =>
          e.effectivePaymentStatus === 'payment_evidence_submitted' ||
          e.effectivePaymentStatus === 'payment_under_review' ||
          e.effectivePaymentStatus === 'awaiting_payment',
      ).length,
      approved: entries.filter((e) => e.effectivePaymentStatus === 'payment_confirmed').length,
      rejected: entries.filter((e) => e.effectivePaymentStatus === 'payment_rejected').length,
      all: entries.length,
    }),
    [entries],
  );

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return entries.filter((e) => {
      if (
        filter === 'pending' &&
        e.effectivePaymentStatus !== 'payment_evidence_submitted' &&
        e.effectivePaymentStatus !== 'payment_under_review' &&
        e.effectivePaymentStatus !== 'awaiting_payment'
      ) {
        return false;
      }
      if (filter === 'approved' && e.effectivePaymentStatus !== 'payment_confirmed') return false;
      if (filter === 'rejected' && e.effectivePaymentStatus !== 'payment_rejected') return false;

      if (q) {
        const hay = [
          e.order.orderReference,
          e.order.customerName,
          e.order.customerEmail,
          e.order.customerPhone,
          e.order.deliveryAddress,
          e.order.deliveryCity,
          e.order.deliveryState,
          e.senderName,
          e.transferNote,
          e.deviceInfo?.deviceCategory,
          e.deviceInfo?.osCategory,
          e.deviceInfo?.browserCategory,
          e.deviceInfo?.userAgentShort,
        ]
          .filter(Boolean)
          .join(' ')
          .toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [entries, filter, search]);

  const handleDecision = async (
    entry: (typeof entries)[number],
    decision: 'approve' | 'reject',
  ) => {
    const { order, latestSub, evidenceUrl } = entry;
    const note = (notesByOrderId[order.id] ?? order.paymentNotes ?? latestSub?.adminNotes ?? '').trim();
    setBusyOrderId(order.id);
    setFeedback(null);
    try {
      await adminUpdateOrderPaymentStatus({
        order,
        newPaymentStatus: decision === 'approve' ? 'payment_confirmed' : 'payment_rejected',
        paymentNotes: note,
        submissionId: latestSub?.id,
        evidenceUrl,
        newOrderStatus:
          decision === 'approve'
            ? order.status === 'pending_review'
              ? 'approved'
              : order.status
            : order.status,
      });
      await onRefresh();
      setFeedback({
        orderId: order.id,
        type: 'ok',
        text:
          decision === 'approve'
            ? 'Payment approved! Customer Step 2 WhatsApp verification dashboard is now unlocked.'
            : 'Payment marked as rejected. Customer will be prompted to contact 08107753090.',
      });
    } catch (err) {
      setFeedback({ orderId: order.id, type: 'err', text: parseReadableFirestoreError(err) });
    } finally {
      setBusyOrderId(null);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header Controls */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="flex flex-wrap gap-2">
          {(
            [
              { id: 'pending', label: `Pending Review (${counts.pending})` },
              { id: 'approved', label: `Approved (${counts.approved})` },
              { id: 'rejected', label: `Rejected (${counts.rejected})` },
              { id: 'all', label: `All Receipts (${counts.all})` },
            ] as Array<{ id: ReceiptFilter; label: string }>
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setFilter(tab.id)}
              className={`h-9 px-3.5 text-xs tracking-[0.06em] border transition-colors cursor-pointer ${
                filter === tab.id
                  ? 'bg-[#D4AF37] border-[#D4AF37] text-[#070709] font-semibold'
                  : 'bg-[#0D0E12] border-white/12 text-[#ABA8A0] hover:border-[#D4AF37]/50 hover:text-[#F5F3EE]'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div className="relative w-full lg:max-w-sm">
          <Search className="w-4 h-4 text-[#8E8C85] absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search name, ref, phone, sender, device..."
            className="w-full h-10 pl-9 pr-3 bg-[#0D0E12] border border-white/12 text-xs text-[#F5F3EE]"
          />
        </div>
      </div>

      {/* Receipt Cards */}
      {filtered.length === 0 ? (
        <div className="border border-white/10 bg-[#0B0C10] p-12 text-center space-y-2">
          <p className="font-display text-2xl text-[#F5F3EE]">No Receipts in This View</p>
          <p className="text-xs text-[#8E8C85]">
            Every customer order with a submitted bank transfer receipt image will appear here with
            full buyer details, device information, and approval controls.
          </p>
        </div>
      ) : (
        <div className="space-y-6">
          {filtered.map((entry) => {
            const {
              order,
              evidenceUrl,
              effectivePaymentStatus,
              deviceInfo,
              senderName,
              transferNote,
              submittedAmount,
            } = entry;
            const receiptImageUrl = resolveReceiptImageUrl(evidenceUrl);
            const pdf = isPdfUrl(evidenceUrl);
            const busy = busyOrderId === order.id;
            const cardFeedback = feedback?.orderId === order.id ? feedback : null;
            const noteVal = notesByOrderId[order.id] ?? order.paymentNotes ?? entry.latestSub?.adminNotes ?? '';
            const phoneDigits = order.customerPhone.replace(/[^\d]/g, '');

            return (
              <article
                key={order.id}
                className="border border-white/12 bg-[#0B0C10] overflow-hidden"
              >
                {/* Card Top Bar */}
                <div className="px-5 py-4 border-b border-white/10 bg-[#0F1016] flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <p className="font-mono-tabular text-base sm:text-lg text-[#E8CF87]">
                      {order.orderReference}
                    </p>
                    <p className="text-[11px] text-[#8E8C85] mt-0.5">
                      Submitted {formatTimestamp(order.createdAt)} (
                      <span className="text-[#D4AF37]">{formatRelativeTime(order.createdAt, nowMs)}</span>) · Order Status:{' '}
                      <span className="text-[#F5F3EE]">{orderStatusLabel(order.status)}</span>
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-3">
                    <span className="font-mono-tabular text-lg font-semibold text-[#D4AF37]">
                      {formatNaira(order.total || 0)}
                    </span>
                    <span className={`px-2.5 py-1 text-[10px] border ${paymentStatusTone(effectivePaymentStatus)}`}>
                      {paymentStatusLabel(effectivePaymentStatus)}
                    </span>
                  </div>
                </div>

                <div className="grid grid-cols-1 lg:grid-cols-12">
                  {/* Left: Full Payment Receipt Image */}
                  <div className="lg:col-span-5 p-5 border-b lg:border-b-0 lg:border-r border-white/10 bg-[#070709] flex flex-col justify-between gap-4">
                    <div className="space-y-3">
                      <p className="text-[10px] uppercase tracking-[0.16em] text-[#D4AF37]">
                        Submitted Payment Receipt Image
                      </p>
                      {evidenceUrl ? (
                        pdf ? (
                          <div className="p-6 border border-white/12 bg-[#0C0D11] flex flex-col items-center text-center gap-2">
                            <FileText className="w-8 h-8 text-[#D4AF37]" />
                            <p className="text-xs text-[#F5F3EE] font-medium">
                              Legacy PDF Receipt
                            </p>
                            <a
                              href={receiptImageUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="text-xs text-[#D4AF37] underline"
                            >
                              Open PDF Receipt
                            </a>
                          </div>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setZoomImageUrl(receiptImageUrl)}
                            className="group relative block w-full border border-white/15 bg-[#050507] overflow-hidden cursor-zoom-in"
                          >
                            <img
                              src={receiptImageUrl}
                              alt={`Payment receipt for ${order.orderReference}`}
                              className="w-full max-h-[380px] object-contain mx-auto"
                            />
                            <span className="absolute bottom-2.5 right-2.5 px-2.5 py-1 bg-black/80 border border-white/20 text-[10px] uppercase tracking-[0.1em] text-[#F5F3EE] flex items-center gap-1.5 opacity-90 group-hover:opacity-100">
                              <ZoomIn className="w-3.5 h-3.5 text-[#D4AF37]" />
                              Zoom Image
                            </span>
                          </button>
                        )
                      ) : (
                        <div className="p-8 border border-dashed border-white/20 bg-[#0C0D11] text-center text-xs text-[#8E8C85]">
                          No receipt image attached (legacy order before mandatory upload).
                        </div>
                      )}
                    </div>

                    {evidenceUrl && (
                      <div className="flex flex-wrap gap-3 text-xs pt-2 border-t border-white/8">
                        <a
                          href={receiptImageUrl}
                          download={`${order.orderReference}-receipt`}
                          className="inline-flex items-center gap-1.5 text-[#D4AF37] hover:text-[#E8CF87]"
                        >
                          <Download className="w-3.5 h-3.5" />
                          Download Receipt
                        </a>
                        <a
                          href={receiptImageUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1.5 text-[#ABA8A0] hover:text-[#F5F3EE]"
                        >
                          <ExternalLink className="w-3.5 h-3.5" />
                          Open Full Size
                        </a>
                      </div>
                    )}
                  </div>

                  {/* Right: Buyer Details, Device Details, Transfer Info, Items & Approve Controls */}
                  <div className="lg:col-span-7 p-5 sm:p-6 space-y-5">
                    {cardFeedback && (
                      <div
                        className={`p-3 text-xs border ${
                          cardFeedback.type === 'ok'
                            ? 'border-[#4CA66E]/40 bg-[#4CA66E]/10 text-[#9BE0B5]'
                            : 'border-[#C95C5C]/40 bg-[#C95C5C]/10 text-[#F2A6A6]'
                        }`}
                      >
                        {cardFeedback.text}
                      </div>
                    )}

                    {/* Buyer + Transfer + Device Grid */}
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
                      {/* Buyer Details */}
                      <div className="p-4 border border-white/10 bg-[#0E1015] space-y-1.5">
                        <p className="text-[10px] uppercase tracking-[0.14em] text-[#D4AF37] mb-1">
                          Buyer Details
                        </p>
                        <p className="text-sm font-medium text-[#F5F3EE]">{order.customerName}</p>
                        <p className="text-[#ABA8A0] flex items-center gap-1.5 break-all">
                          <Mail className="w-3.5 h-3.5 text-[#8E8C85] shrink-0" />
                          {order.customerEmail}
                        </p>
                        <p className="text-[#ABA8A0] flex items-center gap-1.5">
                          <Phone className="w-3.5 h-3.5 text-[#8E8C85] shrink-0" />
                          <a href={`tel:${order.customerPhone}`} className="hover:text-[#E8CF87]">
                            {order.customerPhone}
                          </a>
                          {phoneDigits && (
                            <a
                              href={`https://wa.me/${phoneDigits.startsWith('0') ? `234${phoneDigits.slice(1)}` : phoneDigits}`}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="ml-auto text-[10px] uppercase tracking-[0.08em] text-[#D4AF37] hover:underline"
                            >
                              WhatsApp
                            </a>
                          )}
                        </p>
                        <p className="text-[#ABA8A0] flex items-start gap-1.5 pt-1">
                          <MapPin className="w-3.5 h-3.5 text-[#8E8C85] shrink-0 mt-0.5" />
                          <span>
                            {order.deliveryAddress}, {order.deliveryCity}, {order.deliveryState} (
                            {order.deliveryMethod})
                          </span>
                        </p>
                        {order.customerNotes && (
                          <p className="text-[11px] text-[#9C9A93] pt-1 border-t border-white/8">
                            Customer note: {order.customerNotes}
                          </p>
                        )}
                      </div>

                      {/* Device + Transfer Details */}
                      <div className="space-y-3">
                        <div className="p-4 border border-white/10 bg-[#0E1015] space-y-1.5">
                          <p className="text-[10px] uppercase tracking-[0.14em] text-[#D4AF37]">
                            Transfer Details
                          </p>
                          <p className="text-[#F5F3EE]">
                            Sender: <strong>{senderName}</strong>
                          </p>
                          <p className="text-[#ABA8A0]">
                            Amount: <strong className="font-mono-tabular text-[#E8CF87]">{formatNaira(submittedAmount)}</strong>
                          </p>
                          {transferNote ? (
                            <p className="text-[#ABA8A0]">Note/Session: {transferNote}</p>
                          ) : (
                            <p className="text-[#6E6D68]">No transfer note provided</p>
                          )}
                        </div>

                        <div className="p-4 border border-white/10 bg-[#0E1015] space-y-1.5">
                          <p className="text-[10px] uppercase tracking-[0.14em] text-[#D4AF37] flex items-center gap-1.5">
                            <DeviceIcon category={deviceInfo?.deviceCategory} />
                            Buyer Device Details
                          </p>
                          {deviceInfo ? (
                            <>
                              <p className="text-[#F5F3EE]">
                                {deviceInfo.deviceCategory} · {deviceInfo.osCategory} ·{' '}
                                {deviceInfo.browserCategory}
                              </p>
                              <p className="text-[11px] text-[#ABA8A0]">
                                Screen: {deviceInfo.screenSize}
                              </p>
                              {deviceInfo.userAgentShort && (
                                <p className="text-[10px] text-[#7E7C76] break-words">
                                  Device Info: {deviceInfo.userAgentShort}
                                </p>
                              )}
                            </>
                          ) : (
                            <p className="text-[#6E6D68]">
                              Device metadata not recorded (legacy order).
                            </p>
                          )}
                        </div>
                      </div>
                    </div>

                    {/* Ordered Watch(es) */}
                    <div className="border-t border-white/10 pt-4 space-y-2.5">
                      <p className="text-[10px] uppercase tracking-[0.14em] text-[#8E8C85]">
                        Watch(es) Paid For ({order.items?.reduce((s, i) => s + i.quantity, 0) || 0})
                      </p>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                        {order.items?.map((item, idx) => (
                          <div
                            key={`${item.productId}-${idx}`}
                            className="flex items-center gap-3 p-2.5 border border-white/8 bg-[#0E1015] text-xs"
                          >
                            <SafeImage
                              src={item.imageUrl}
                              alt={item.name}
                              fallbackLabel={item.brandName}
                              className="w-12 h-12 object-cover border border-white/10 shrink-0"
                            />
                            <div className="min-w-0 flex-1">
                              <p className="text-[#F5F3EE] truncate">{item.name}</p>
                              <p className="text-[10px] text-[#8E8C85] truncate">
                                {item.color} · Qty {item.quantity}
                              </p>
                            </div>
                            <span className="font-mono-tabular text-[#E8CF87] shrink-0">
                              {formatNaira((item.unitPrice || 0) * (item.quantity || 1))}
                            </span>
                          </div>
                        ))}
                      </div>
                    </div>

                    {/* Admin Verification Notes & Decision Buttons */}
                    <div className="border-t border-white/10 pt-4 space-y-3">
                      <textarea
                        rows={2}
                        maxLength={1000}
                        value={noteVal}
                        onChange={(e) =>
                          setNotesByOrderId((prev) => ({ ...prev, [order.id]: e.target.value }))
                        }
                        placeholder="Optional admin note (bank alert ref, reason if rejecting)..."
                        className="w-full p-3 bg-[#12141A] border border-white/15 text-xs text-[#F5F3EE] placeholder:text-[#6E6D68]"
                      />
                      <div className="flex flex-col sm:flex-row gap-2.5">
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => void handleDecision(entry, 'approve')}
                          className="flex-1 h-11 px-4 bg-[#D4AF37] text-[#070709] text-xs font-semibold uppercase tracking-[0.1em] hover:bg-[#E8CF87] flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
                        >
                          {busy ? (
                            <Loader2 className="w-4 h-4 animate-spin" />
                          ) : (
                            <CheckCircle2 className="w-4 h-4 shrink-0" />
                          )}
                          {effectivePaymentStatus === 'payment_confirmed'
                            ? 'Approved (Step 2 Unlocked)'
                            : 'Approve Payment & Unlock Step 2'}
                        </button>
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => void handleDecision(entry, 'reject')}
                          className="sm:w-44 h-11 px-4 border border-[#C95C5C]/50 bg-[#C95C5C]/10 text-[#F2A6A6] text-xs font-semibold uppercase tracking-[0.1em] hover:bg-[#C95C5C]/20 flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
                        >
                          <XCircle className="w-4 h-4 shrink-0" />
                          Reject
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* Full-Size Receipt Lightbox */}
      {zoomImageUrl && (
        <div
          onClick={() => setZoomImageUrl(null)}
          className="fixed inset-0 z-[100] bg-black/92 p-4 sm:p-8 flex items-center justify-center"
        >
          <button
            type="button"
            onClick={() => setZoomImageUrl(null)}
            aria-label="Close receipt preview"
            className="absolute top-5 right-5 w-10 h-10 bg-white/10 hover:bg-white/20 border border-white/20 text-[#F5F3EE] flex items-center justify-center cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
          <img
            src={zoomImageUrl}
            alt="Full-size payment receipt"
            onClick={(e) => e.stopPropagation()}
            className="max-w-full max-h-[90vh] object-contain border border-white/15 bg-[#050507]"
          />
        </div>
      )}
    </div>
  );
}
