import { useEffect, useMemo, useState } from 'react';
import { Loader2, Search, X } from 'lucide-react';
import type { OrderHistoryRecord, OrderRecord, OrderStatus } from '../../../shared/types';
import {
  adminFetchOrderHistory,
  adminUpdateOrderStatus,
} from '../../lib/firestoreService';
import {
  formatMoney,
  formatRelativeTime,
  formatTimestamp,
  orderStatusLabel,
  orderStatusTone,
  paymentStatusLabel,
  paymentStatusTone,
} from '../../lib/format';
import { parseReadableFirestoreError } from '../../lib/firebase';

const ALL_STATUSES: OrderStatus[] = [
  'pending_review',
  'approved',
  'processing',
  'dispatched',
  'delivered',
  'rejected',
];

interface AdminOrdersTabProps {
  orders: OrderRecord[];
  nowMs: number;
  onRefresh: () => Promise<void>;
  onOpenPayments?: () => void;
}

export function AdminOrdersTab({ orders, nowMs, onRefresh, onOpenPayments }: AdminOrdersTabProps) {
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [selectedOrder, setSelectedOrder] = useState<OrderRecord | null>(null);
  const [history, setHistory] = useState<OrderHistoryRecord[]>([]);
  const [historyLoading, setHistoryLoading] = useState(false);

  const [newStatus, setNewStatus] = useState<OrderStatus>('pending_review');
  const [internalNotes, setInternalNotes] = useState('');
  const [historyNote, setHistoryNote] = useState('');
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return orders.filter((o) => {
      if (statusFilter !== 'all' && o.status !== statusFilter) return false;
      if (
        q &&
        !`${o.orderReference} ${o.customerName} ${o.customerEmail} ${o.customerPhone} ${o.deliveryCity}`
          .toLowerCase()
          .includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [orders, search, statusFilter]);

  useEffect(() => {
    if (!selectedOrder) return;
    setNewStatus(selectedOrder.status);
    setInternalNotes(selectedOrder.internalNotes || '');
    setHistoryNote('');
    setMessage(null);
    setHistoryLoading(true);
    adminFetchOrderHistory(selectedOrder.id)
      .then((rows) => setHistory(rows))
      .catch(() => setHistory([]))
      .finally(() => setHistoryLoading(false));
  }, [selectedOrder]);

  const handleSaveStatus = async (statusOverride?: OrderStatus) => {
    if (!selectedOrder) return;
    const targetStatus = statusOverride ?? newStatus;
    setSaving(true);
    setMessage(null);
    try {
      await adminUpdateOrderStatus({
        order: selectedOrder,
        newStatus: targetStatus,
        internalNotes,
        historyNote: historyNote.trim() || `Status set to ${orderStatusLabel(targetStatus)}`,
      });
      setNewStatus(targetStatus);
      setHistoryNote('');
      await onRefresh();
      const updatedHistory = await adminFetchOrderHistory(selectedOrder.id);
      setHistory(updatedHistory);
      setSelectedOrder((prev) =>
        prev ? { ...prev, status: targetStatus, internalNotes } : null,
      );
      setMessage({ type: 'ok', text: `Order updated to ${orderStatusLabel(targetStatus)}.` });
    } catch (err) {
      setMessage({ type: 'err', text: parseReadableFirestoreError(err) });
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row gap-3 items-stretch sm:items-center justify-between">
        <div className="relative flex-1 max-w-md">
          <Search className="w-4 h-4 text-[#8E8C85] absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search reference, client name, email, or city..."
            className="w-full h-10 pl-9 pr-3 bg-[#0D0E12] border border-white/12 text-xs text-[#F5F3EE] focus:outline-none focus:border-[#D4AF37]"
          />
        </div>

        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="h-10 px-3 bg-[#0D0E12] border border-white/12 text-xs text-[#F5F3EE]"
        >
          <option value="all">All Statuses ({orders.length})</option>
          {ALL_STATUSES.map((st) => (
            <option key={st} value={st}>
              {orderStatusLabel(st)} ({orders.filter((o) => o.status === st).length})
            </option>
          ))}
        </select>
      </div>

      {/* Table */}
      <div className="border border-white/10 bg-[#0B0C10] overflow-x-auto">
        <table className="w-full text-left text-xs">
          <thead>
            <tr className="border-b border-white/10 text-[11px] uppercase tracking-[0.1em] text-[#8E8C85]">
              <th className="py-3.5 px-4">Reference</th>
              <th className="py-3.5 px-4">Client</th>
              <th className="py-3.5 px-4">Destination</th>
              <th className="py-3.5 px-4">Items</th>
              <th className="py-3.5 px-4 text-right">Total (₦)</th>
              <th className="py-3.5 px-4">Order Status</th>
              <th className="py-3.5 px-4">Payment</th>
              <th className="py-3.5 px-4">Date</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-white/8">
            {filtered.length === 0 ? (
              <tr>
                <td colSpan={8} className="py-12 text-center text-[#8E8C85]">
                  No orders match the current filter.
                </td>
              </tr>
            ) : (
              filtered.map((order) => (
                <tr
                  key={order.id}
                  onClick={() => setSelectedOrder(order)}
                  className="hover:bg-white/4 cursor-pointer transition-colors"
                >
                  <td className="py-3.5 px-4 font-mono-tabular text-[#E8CF87] whitespace-nowrap">
                    {order.orderReference}
                  </td>
                  <td className="py-3.5 px-4">
                    <p className="text-[#F5F3EE] font-medium">{order.customerName}</p>
                    <p className="text-[#8E8C85] text-[11px]">{order.customerEmail}</p>
                  </td>
                  <td className="py-3.5 px-4 text-[#ABA8A0]">
                    {order.deliveryCity}, {order.deliveryState}
                  </td>
                  <td className="py-3.5 px-4 tabular-nums text-[#ABA8A0]">
                    {order.items?.reduce((s, i) => s + i.quantity, 0) || 0}
                  </td>
                  <td className="py-3.5 px-4 text-right font-mono-tabular text-[#F5F3EE] whitespace-nowrap">
                    {order.total > 0 ? formatMoney(order.total, order.currency) : 'On review'}
                  </td>
                  <td className="py-3.5 px-4 whitespace-nowrap">
                    <span className={`px-2 py-1 text-[11px] border ${orderStatusTone(order.status)}`}>
                      {orderStatusLabel(order.status)}
                    </span>
                  </td>
                  <td className="py-3.5 px-4 whitespace-nowrap">
                    <span className={`px-2 py-1 text-[10px] border ${paymentStatusTone(order.paymentStatus)}`}>
                      {paymentStatusLabel(order.paymentStatus)}
                    </span>
                  </td>
                  <td className="py-3.5 px-4 text-[#8E8C85] whitespace-nowrap tabular-nums">
                    <span>{formatTimestamp(order.createdAt)}</span>
                    <span className="block text-[10px] text-[#D4AF37]/80">
                      {formatRelativeTime(order.createdAt, nowMs)}
                    </span>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {/* Order Detail Modal */}
      {selectedOrder && (
        <div
          onClick={() => setSelectedOrder(null)}
          className="fixed inset-0 z-[90] bg-black/80 flex items-center justify-end"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-xl h-full bg-[#0A0B0F] border-l border-white/15 overflow-y-auto p-6 space-y-6"
          >
            <div className="flex items-start justify-between gap-4 pb-4 border-b border-white/10">
              <div>
                <p className="text-[11px] tracking-[0.16em] uppercase text-[#D4AF37]">
                  Order Details
                </p>
                <h3 className="font-mono-tabular text-xl text-[#F5F3EE] mt-1">
                  {selectedOrder.orderReference}
                </h3>
                <p className="text-xs text-[#8E8C85] mt-1">
                  Submitted {formatTimestamp(selectedOrder.createdAt)} ·{' '}
                  <span className="text-[#D4AF37]">{formatRelativeTime(selectedOrder.createdAt, nowMs)}</span>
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

            {message && (
              <div
                className={`p-3 text-xs border ${
                  message.type === 'ok'
                    ? 'border-[#4CA66E]/40 bg-[#4CA66E]/10 text-[#9BE0B5]'
                    : 'border-[#C95C5C]/40 bg-[#C95C5C]/10 text-[#F2A6A6]'
                }`}
              >
                {message.text}
              </div>
            )}

            <div className="p-3.5 border border-white/12 bg-[#0F1015] flex flex-wrap items-center justify-between gap-3 text-xs">
              <div>
                <p className="text-[10px] uppercase tracking-[0.12em] text-[#8E8C85]">
                  Payment Status (Verify under Payments tab)
                </p>
                <p className="mt-1 text-[#F5F3EE]">
                  Method: Bank Transfer
                  {selectedOrder.paymentVerifiedAt
                    ? ` · Verified ${formatTimestamp(selectedOrder.paymentVerifiedAt)}`
                    : ''}
                </p>
              </div>
              <div className="flex items-center gap-2">
                <span className={`px-2.5 py-1 text-[10px] border whitespace-nowrap ${paymentStatusTone(selectedOrder.paymentStatus)}`}>
                  {paymentStatusLabel(selectedOrder.paymentStatus)}
                </span>
                {onOpenPayments && (
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedOrder(null);
                      onOpenPayments();
                    }}
                    className="h-7 px-2.5 border border-[#D4AF37]/45 text-[10px] uppercase tracking-[0.08em] text-[#E8CF87] hover:bg-[#D4AF37] hover:text-[#070709] transition-colors cursor-pointer"
                  >
                    Review Receipt
                  </button>
                )}
              </div>
            </div>

            {/* Client Info */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs border-b border-white/10 pb-5">
              <div>
                <p className="text-[#8E8C85] uppercase tracking-[0.1em] text-[10px]">Client</p>
                <p className="text-[#F5F3EE] mt-1">{selectedOrder.customerName}</p>
                <p className="text-[#ABA8A0]">{selectedOrder.customerEmail}</p>
                <p className="text-[#ABA8A0]">{selectedOrder.customerPhone}</p>
              </div>
              <div>
                <p className="text-[#8E8C85] uppercase tracking-[0.1em] text-[10px]">Delivery</p>
                <p className="text-[#F5F3EE] mt-1">{selectedOrder.deliveryAddress}</p>
                <p className="text-[#ABA8A0]">
                  {selectedOrder.deliveryCity}, {selectedOrder.deliveryState}{' '}
                  {selectedOrder.deliveryCountry}
                </p>
                <p className="text-[#D4AF37] mt-1">{selectedOrder.deliveryMethod}</p>
              </div>
              {selectedOrder.deviceInfo && (
                <div className="sm:col-span-2 pt-2 border-t border-white/8">
                  <p className="text-[#8E8C85] uppercase tracking-[0.1em] text-[10px]">
                    Buyer Device Details
                  </p>
                  <p className="text-[#F5F3EE] mt-1">
                    {selectedOrder.deviceInfo.deviceCategory} · {selectedOrder.deviceInfo.osCategory} ·{' '}
                    {selectedOrder.deviceInfo.browserCategory} ({selectedOrder.deviceInfo.screenSize})
                  </p>
                  {selectedOrder.deviceInfo.userAgentShort && (
                    <p className="text-[10px] text-[#7E7C76] mt-0.5 break-words">
                      {selectedOrder.deviceInfo.userAgentShort}
                    </p>
                  )}
                </div>
              )}
              {selectedOrder.customerNotes && (
                <div className="sm:col-span-2">
                  <p className="text-[#8E8C85] uppercase tracking-[0.1em] text-[10px]">
                    Customer Notes
                  </p>
                  <p className="text-[#ABA8A0] mt-1">{selectedOrder.customerNotes}</p>
                </div>
              )}
            </div>

            {/* Items */}
            <div className="space-y-3 border-b border-white/10 pb-5">
              <p className="text-[#8E8C85] uppercase tracking-[0.12em] text-[11px]">
                Ordered Timepieces
              </p>
              {selectedOrder.items?.map((item, idx) => (
                <div key={`${item.productId}-${idx}`} className="flex justify-between text-xs gap-3">
                  <div>
                    <p className="text-[#F5F3EE]">
                      {item.brandName} — {item.name}
                    </p>
                    <p className="text-[#8E8C85]">
                      Ref: {item.referenceNumber} · {item.color} · Qty {item.quantity}
                    </p>
                  </div>
                  <span className="font-mono-tabular text-[#E8CF87] shrink-0">
                    {item.unitPrice > 0
                      ? formatMoney(item.unitPrice * item.quantity, item.currency)
                      : 'On review'}
                  </span>
                </div>
              ))}
              <div className="pt-3 border-t border-white/8 flex justify-between text-sm">
                <span className="text-[#ABA8A0]">Total Estimate ({selectedOrder.currency})</span>
                <span className="font-mono-tabular text-[#D4AF37]">
                  {selectedOrder.total > 0
                    ? formatMoney(selectedOrder.total, selectedOrder.currency)
                    : 'Upon review'}
                </span>
              </div>
            </div>

            {/* Quick Status Actions */}
            <div className="space-y-4">
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                {(['approved', 'processing', 'dispatched', 'delivered', 'rejected'] as OrderStatus[]).map(
                  (st) => (
                    <button
                      key={st}
                      type="button"
                      disabled={saving}
                      onClick={() => handleSaveStatus(st)}
                      className={`h-9 px-2 text-[11px] uppercase tracking-[0.08em] border transition-colors cursor-pointer ${
                        selectedOrder.status === st
                          ? 'border-[#D4AF37] bg-[#D4AF37]/15 text-[#E8CF87]'
                          : 'border-white/12 bg-[#12141A] text-[#ABA8A0] hover:border-[#D4AF37]/50 hover:text-[#F5F3EE]'
                      }`}
                    >
                      {orderStatusLabel(st)}
                    </button>
                  ),
                )}
              </div>

              <div>
                <label className="block text-[11px] tracking-[0.12em] uppercase text-[#8E8C85] mb-1.5">
                  Internal Admin Notes
                </label>
                <textarea
                  rows={3}
                  maxLength={1500}
                  value={internalNotes}
                  onChange={(e) => setInternalNotes(e.target.value)}
                  className="w-full p-3 bg-[#101218] border border-white/12 text-xs text-[#F5F3EE]"
                />
              </div>

              <div>
                <label className="block text-[11px] tracking-[0.12em] uppercase text-[#8E8C85] mb-1.5">
                  Status Change Log Note
                </label>
                <input
                  type="text"
                  maxLength={600}
                  value={historyNote}
                  onChange={(e) => setHistoryNote(e.target.value)}
                  placeholder="Optional note saved to status history..."
                  className="w-full h-10 px-3 bg-[#101218] border border-white/12 text-xs text-[#F5F3EE]"
                />
              </div>

              <button
                type="button"
                disabled={saving}
                onClick={() => handleSaveStatus(newStatus)}
                className="w-full h-11 bg-[#D4AF37] text-[#070709] text-xs font-semibold tracking-[0.14em] uppercase hover:bg-[#E8CF87] flex items-center justify-center gap-2 cursor-pointer"
              >
                {saving && <Loader2 className="w-4 h-4 animate-spin" />}
                Save Notes &amp; Status
              </button>
            </div>

            {/* History Log */}
            <div className="pt-5 border-t border-white/10">
              <p className="text-[11px] uppercase tracking-[0.12em] text-[#8E8C85] mb-3">
                Status History
              </p>
              {historyLoading ? (
                <p className="text-xs text-[#8E8C85]">Loading history...</p>
              ) : history.length === 0 ? (
                <p className="text-xs text-[#6E6D68]">No status transitions recorded yet.</p>
              ) : (
                <div className="space-y-3">
                  {history.map((h) => (
                    <div key={h.id} className="p-3 bg-[#0F1015] border border-white/8 text-xs">
                      <p className="text-[#F5F3EE]">
                        {orderStatusLabel(h.fromStatus as OrderStatus)} →{' '}
                        <span className="text-[#D4AF37]">{orderStatusLabel(h.toStatus)}</span>
                      </p>
                      <p className="text-[#ABA8A0] mt-1">{h.note}</p>
                      <p className="text-[10px] text-[#6E6D68] mt-1">
                        {h.actorEmail} · {formatTimestamp(h.createdAt)}
                      </p>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
