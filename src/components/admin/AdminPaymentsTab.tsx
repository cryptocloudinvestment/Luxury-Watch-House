import { useMemo, useState } from 'react';
import {
  CheckCircle2,
  Download,
  ExternalLink,
  FileText,
  Loader2,
  Search,
  X,
  XCircle,
} from 'lucide-react';
import type {
  OrderRecord,
  OrderStatus,
  PaymentStatus,
  PaymentSubmissionRecord,
} from '../../../shared/types';
import { adminUpdateOrderPaymentStatus } from '../../lib/firestoreService';
import {
  formatNaira,
  formatRelativeTime,
  formatTimestamp,
  paymentStatusLabel,
  paymentStatusTone,
  resolveReceiptImageUrl,
  safeUrl,
} from '../../lib/format';
import { parseReadableFirestoreError } from '../../lib/firebase';

const PAYMENT_STATUSES: PaymentStatus[] = [
  'awaiting_payment',
  'payment_evidence_submitted',
  'payment_under_review',
  'payment_confirmed',
  'payment_rejected',
  'refund_pending',
  'refunded',
];

function isPdfUrl(url: string): boolean {
  return /\.pdf($|\?)/i.test(url);
}

interface AdminPaymentsTabProps {
  orders: OrderRecord[];
  submissions: PaymentSubmissionRecord[];
  nowMs: number;
  onRefresh: () => Promise<void>;
}

export function AdminPaymentsTab({
  orders,
  submissions,
  nowMs,
  onRefresh,
}: AdminPaymentsTabProps) {
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [selectedOrder, setSelectedOrder] = useState<OrderRecord | null>(null);
  const [nextStatus, setNextStatus] = useState<PaymentStatus>('awaiting_payment');
  const [notes, setNotes] = useState('');
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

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

  const effectiveStatus = (order: OrderRecord): PaymentStatus => {
    if (order.paymentStatus === 'awaiting_payment' || order.paymentStatus === 'awaiting_payment_integration') {
      const subs = submissionsByRef.get(order.orderReference.trim().toUpperCase()) || [];
      if (subs.length > 0) return subs[0].status || 'payment_evidence_submitted';
    }
    return order.paymentStatus || 'awaiting_payment';
  };

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return orders.filter((o) => {
      const st = effectiveStatus(o);
      if (statusFilter !== 'all' && st !== statusFilter) return false;
      if (
        q &&
        !`${o.orderReference} ${o.customerName} ${o.customerEmail}`.toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [orders, submissionsByRef, search, statusFilter]);

  const openOrder = (order: OrderRecord) => {
    const subs = submissionsByRef.get(order.orderReference.trim().toUpperCase()) || [];
    setSelectedOrder(order);
    setNextStatus(effectiveStatus(order));
    setNotes(order.paymentNotes || subs[0]?.adminNotes || '');
    setFeedback(null);
  };

  const applyPaymentUpdate = async (
    targetStatus: PaymentStatus,
    options?: { newOrderStatus?: OrderStatus; successText?: string },
  ) => {
    if (!selectedOrder) return;
    const subs = submissionsByRef.get(selectedOrder.orderReference.trim().toUpperCase()) || [];
    const latestEvidence = subs.find((s) => Boolean(safeUrl(s.evidenceUrl)))?.evidenceUrl || selectedOrder.evidenceUrl || '';
    const resolvedOrderStatus: OrderStatus =
      options?.newOrderStatus ??
      (targetStatus === 'payment_confirmed' && selectedOrder.status === 'pending_review'
        ? 'approved'
        : selectedOrder.status);

    setSaving(true);
    setFeedback(null);
    try {
      await adminUpdateOrderPaymentStatus({
        order: selectedOrder,
        newPaymentStatus: targetStatus,
        paymentNotes: notes,
        submissionId: subs[0]?.id,
        evidenceUrl: latestEvidence,
        newOrderStatus: resolvedOrderStatus,
      });
      await onRefresh();
      setNextStatus(targetStatus);
      setSelectedOrder((prev) =>
        prev
          ? {
              ...prev,
              status: resolvedOrderStatus,
              paymentStatus: targetStatus,
              paymentNotes: notes,
              evidenceUrl: latestEvidence || prev.evidenceUrl,
              paymentVerifiedAt:
                targetStatus === 'payment_confirmed'
                  ? new Date().toISOString()
                  : prev.paymentVerifiedAt,
            }
          : null,
      );
      setFeedback({
        type: 'ok',
        text:
          options?.successText ||
          `Payment status updated to "${paymentStatusLabel(targetStatus)}".`,
      });
    } catch (err) {
      setFeedback({ type: 'err', text: parseReadableFirestoreError(err) });
    } finally {
      setSaving(false);
    }
  };

  const handleSave = () => applyPaymentUpdate(nextStatus);

  const confirmedTotal = orders
    .filter((o) => effectiveStatus(o) === 'payment_confirmed')
    .reduce((s, o) => s + (o.total || 0), 0);

  return (
    <div className="space-y-6">
      {/* KPI strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="p-4 border border-white/10 bg-[#0B0C10]">
          <p className="text-[10px] uppercase tracking-[0.12em] text-[#8E8C85]">
            Evidence Submitted
          </p>
          <p className="mt-2 font-mono-tabular text-2xl text-[#A7C5EB]">
            {orders.filter((o) => effectiveStatus(o) === 'payment_evidence_submitted').length}
          </p>
        </div>
        <div className="p-4 border border-white/10 bg-[#0B0C10]">
          <p className="text-[10px] uppercase tracking-[0.12em] text-[#8E8C85]">
            Awaiting Payment
          </p>
          <p className="mt-2 font-mono-tabular text-2xl text-[#E8CF87]">
            {orders.filter((o) => effectiveStatus(o) === 'awaiting_payment').length}
          </p>
        </div>
        <div className="p-4 border border-white/10 bg-[#0B0C10]">
          <p className="text-[10px] uppercase tracking-[0.12em] text-[#8E8C85]">
            Confirmed Orders
          </p>
          <p className="mt-2 font-mono-tabular text-2xl text-[#89D6A5]">
            {orders.filter((o) => effectiveStatus(o) === 'payment_confirmed').length}
          </p>
        </div>
        <div className="p-4 border border-white/10 bg-[#0B0C10]">
          <p className="text-[10px] uppercase tracking-[0.12em] text-[#8E8C85]">
            Confirmed Total (₦)
          </p>
          <p className="mt-2 font-mono-tabular text-xl text-[#D4AF37]">
            {formatNaira(confirmedTotal)}
          </p>
        </div>
      </div>

      {/* Filters */}
      <div className="flex flex-col sm:flex-row gap-3 items-stretch sm:items-center justify-between">
        <div className="relative flex-1 max-w-md">
          <Search className="w-4 h-4 text-[#8E8C85] absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search order reference or customer..."
            className="w-full h-10 pl-9 pr-3 bg-[#0D0E12] border border-white/12 text-xs text-[#F5F3EE]"
          />
        </div>

        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="h-10 px-3 bg-[#0D0E12] border border-white/12 text-xs text-[#F5F3EE]"
        >
          <option value="all">All Payment Statuses ({orders.length})</option>
          {PAYMENT_STATUSES.map((st) => (
            <option key={st} value={st}>
              {paymentStatusLabel(st)}
            </option>
          ))}
        </select>
      </div>

      {/* Table */}
      <div className="border border-white/10 bg-[#0B0C10] overflow-x-auto">
        <table className="w-full text-left text-xs">
          <thead>
            <tr className="border-b border-white/10 text-[10px] uppercase tracking-[0.12em] text-[#8E8C85]">
              <th className="py-3 px-4">Order Ref</th>
              <th className="py-3 px-4">Customer</th>
              <th className="py-3 px-4 text-right">Expected (₦)</th>
              <th className="py-3 px-4">Method</th>
              <th className="py-3 px-4">Payment Status</th>
              <th className="py-3 px-4">Evidence</th>
              <th className="py-3 px-4">Verified</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-white/8">
            {filtered.length === 0 ? (
              <tr>
                <td colSpan={7} className="py-12 text-center text-[#8E8C85]">
                  No orders found for this payment status filter.
                </td>
              </tr>
            ) : (
              filtered.map((order) => {
                const st = effectiveStatus(order);
                const subs = submissionsByRef.get(order.orderReference.trim().toUpperCase()) || [];
                const hasEvidence = subs.some((s) => Boolean(s.evidenceUrl));
                return (
                  <tr
                    key={order.id}
                    onClick={() => openOrder(order)}
                    className="hover:bg-white/4 cursor-pointer"
                  >
                    <td className="py-3 px-4 font-mono-tabular text-[#E8CF87] whitespace-nowrap">
                      {order.orderReference}
                    </td>
                    <td className="py-3 px-4 text-[#F5F3EE]">{order.customerName}</td>
                    <td className="py-3 px-4 text-right font-mono-tabular text-[#F5F3EE] whitespace-nowrap">
                      {formatNaira(order.total || 0)}
                    </td>
                    <td className="py-3 px-4 text-[#ABA8A0]">Bank Transfer</td>
                    <td className="py-3 px-4 whitespace-nowrap">
                      <span className={`px-2 py-1 text-[10px] border ${paymentStatusTone(st)}`}>
                        {paymentStatusLabel(st)}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-[11px] text-[#ABA8A0]">
                      {hasEvidence ? 'Receipt attached' : subs.length > 0 ? 'Note submitted' : 'None'}
                    </td>
                    <td className="py-3 px-4 text-[11px] text-[#8E8C85] whitespace-nowrap font-mono-tabular">
                      {order.paymentVerifiedAt ? (
                        <>
                          <span>{formatTimestamp(order.paymentVerifiedAt)}</span>
                          <span className="block text-[10px] text-[#89D6A5]">
                            {formatRelativeTime(order.paymentVerifiedAt, nowMs)}
                          </span>
                        </>
                      ) : (
                        <>
                          <span className="text-[#6E6D68]">Not verified</span>
                          <span className="block text-[10px] text-[#D4AF37]/80">
                            Ordered {formatRelativeTime(order.createdAt, nowMs)}
                          </span>
                        </>
                      )}
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      {/* Payment Verification Drawer */}
      {selectedOrder && (
        <div
          onClick={() => setSelectedOrder(null)}
          className="fixed inset-0 z-[90] bg-black/80 flex items-center justify-end"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-lg h-full bg-[#0A0B0F] border-l border-white/15 overflow-y-auto p-6 space-y-6"
          >
            <div className="flex items-start justify-between gap-4 pb-4 border-b border-white/10">
              <div>
                <p className="text-[11px] uppercase tracking-[0.16em] text-[#D4AF37]">
                  Payment Verification
                </p>
                <h3 className="font-mono-tabular text-xl text-[#F5F3EE] mt-1">
                  {selectedOrder.orderReference}
                </h3>
                <p className="text-xs text-[#8E8C85] mt-1">
                  Expected amount: <strong className="text-[#E8CF87]">{formatNaira(selectedOrder.total || 0)}</strong>
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedOrder(null)}
                className="text-[#8E8C85] hover:text-[#F5F3EE] cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {feedback && (
              <div
                className={`p-3 text-xs border ${
                  feedback.type === 'ok'
                    ? 'border-[#4CA66E]/40 bg-[#4CA66E]/10 text-[#9BE0B5]'
                    : 'border-[#C95C5C]/40 bg-[#C95C5C]/10 text-[#F2A6A6]'
                }`}
              >
                {feedback.text}
              </div>
            )}

            {/* Submitted Evidence Records */}
            <div className="space-y-3">
              <p className="text-[11px] uppercase tracking-[0.14em] text-[#8E8C85]">
                Submitted Transfer Confirmations &amp; Receipts
              </p>
              {(() => {
                const subs =
                  submissionsByRef.get(selectedOrder.orderReference.trim().toUpperCase()) || [];
                if (subs.length === 0) {
                  return (
                    <p className="text-xs text-[#6E6D68] p-4 border border-white/8 bg-[#0D0E12]">
                      No payment evidence submitted by the customer yet.
                    </p>
                  );
                }
                return subs.map((s) => {
                  const link = resolveReceiptImageUrl(s.evidenceUrl);
                  const pdf = isPdfUrl(link);
                  return (
                    <div key={s.id} className="p-4 border border-white/10 bg-[#0D0E12] text-xs space-y-3">
                      <div className="flex justify-between gap-3">
                        <span className="text-[#F5F3EE] font-medium">Sender: {s.senderName}</span>
                        <span className="font-mono-tabular text-[#E8CF87] shrink-0">
                          {formatNaira(s.amount)}
                        </span>
                      </div>
                      {s.transferNote && <p className="text-[#ABA8A0]">{s.transferNote}</p>}
                      <p className="text-[10px] text-[#7E7C76]">
                        Submitted {formatTimestamp(s.createdAt)} ·{' '}
                        <span className="text-[#D4AF37]">{formatRelativeTime(s.createdAt, nowMs)}</span>
                      </p>
                      {link && (
                        <div className="space-y-2.5 pt-1">
                          {pdf ? (
                            <div className="p-3.5 border border-white/12 bg-[#070709] flex items-center gap-3">
                              <FileText className="w-5 h-5 text-[#D4AF37] shrink-0" />
                              <div className="min-w-0 flex-1">
                                <p className="text-[#F5F3EE] font-medium truncate">
                                  PDF Payment Receipt
                                </p>
                                <p className="text-[10px] text-[#8E8C85]">
                                  Open or download to inspect transfer details
                                </p>
                              </div>
                            </div>
                          ) : (
                            <a
                              href={link}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="block border border-white/12 bg-[#070709] overflow-hidden"
                            >
                              <img
                                src={link}
                                alt={`Receipt for ${selectedOrder.orderReference}`}
                                className="w-full max-h-72 object-contain bg-[#050507]"
                              />
                            </a>
                          )}
                          <div className="flex flex-wrap gap-3">
                            <a
                              href={link}
                              download
                              className="inline-flex items-center gap-1.5 text-[#D4AF37] hover:text-[#E8CF87]"
                            >
                              <Download className="w-3.5 h-3.5" />
                              Download Receipt
                            </a>
                            <a
                              href={link}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1.5 text-[#ABA8A0] hover:text-[#F5F3EE]"
                            >
                              <ExternalLink className="w-3.5 h-3.5" />
                              Open Full Size
                            </a>
                          </div>
                        </div>
                      )}
                    </div>
                  );
                });
              })()}
            </div>

            {/* One-Click Approval Actions */}
            <div className="space-y-3 pt-4 border-t border-white/10">
              <p className="text-[11px] uppercase tracking-[0.14em] text-[#D4AF37]">
                Quick Decision
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <button
                  type="button"
                  disabled={saving}
                  onClick={() =>
                    applyPaymentUpdate('payment_confirmed', {
                      newOrderStatus:
                        selectedOrder.status === 'pending_review'
                          ? 'approved'
                          : selectedOrder.status,
                      successText:
                        'Payment approved! The customer’s Step 2 WhatsApp verification dashboard is now unlocked.',
                    })
                  }
                  className="h-11 px-4 bg-[#D4AF37] text-[#070709] text-xs font-semibold uppercase tracking-[0.1em] hover:bg-[#E8CF87] flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
                >
                  {saving ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <CheckCircle2 className="w-4 h-4 shrink-0" />
                  )}
                  Approve &amp; Unlock Step 2
                </button>
                <button
                  type="button"
                  disabled={saving}
                  onClick={() =>
                    applyPaymentUpdate('payment_rejected', {
                      successText:
                        'Payment marked as rejected. The customer will be prompted to contact 08107753090.',
                    })
                  }
                  className="h-11 px-4 border border-[#C95C5C]/50 bg-[#C95C5C]/10 text-[#F2A6A6] text-xs font-semibold uppercase tracking-[0.1em] hover:bg-[#C95C5C]/20 flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
                >
                  <XCircle className="w-4 h-4 shrink-0" />
                  Reject Payment
                </button>
              </div>
              <p className="text-[11px] text-[#8E8C85] leading-relaxed">
                Approving payment automatically unlocks the customer&rsquo;s{' '}
                <strong className="text-[#F5F3EE]">Step 2 Post-Payment Dashboard</strong> so they
                can select their watch photo(s) and send both the receipt and watch picture to{' '}
                <span className="text-[#E8CF87]">08107753090</span> on WhatsApp.
              </p>
            </div>

            {/* Manual Status Update */}
            <div className="space-y-4 pt-4 border-t border-white/10">
              <p className="text-[11px] uppercase tracking-[0.14em] text-[#8E8C85]">
                Manual Payment Status &amp; Notes
              </p>
              <select
                value={nextStatus}
                onChange={(e) => setNextStatus(e.target.value as PaymentStatus)}
                className="w-full h-11 px-3 bg-[#12141A] border border-white/15 text-xs text-[#F5F3EE]"
              >
                {PAYMENT_STATUSES.map((st) => (
                  <option key={st} value={st}>
                    {paymentStatusLabel(st)}
                  </option>
                ))}
              </select>

              <div>
                <label className="block text-[10px] uppercase tracking-[0.12em] text-[#8E8C85] mb-1">
                  Admin Payment Notes
                </label>
                <textarea
                  rows={3}
                  maxLength={1000}
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Record bank alert reference, verification time, or rejection reason..."
                  className="w-full p-3 bg-[#12141A] border border-white/15 text-xs text-[#F5F3EE]"
                />
              </div>

              <button
                type="button"
                disabled={saving}
                onClick={handleSave}
                className="w-full h-11 border border-[#D4AF37]/50 text-[#E8CF87] text-xs font-semibold uppercase tracking-[0.14em] hover:bg-[#D4AF37] hover:text-[#070709] flex items-center justify-center gap-2 cursor-pointer transition-colors disabled:opacity-50"
              >
                {saving && <Loader2 className="w-4 h-4 animate-spin" />}
                Save Payment Verification
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
