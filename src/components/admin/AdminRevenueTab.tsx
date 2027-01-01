import { useMemo, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  ArrowDownLeft,
  ArrowUpRight,
  Download,
  Loader2,
  Plus,
  Trash2,
  TrendingUp,
  Wallet,
} from 'lucide-react';
import type {
  FinanceEntryRecord,
  FinanceEntryType,
  OrderRecord,
} from '../../../shared/types';
import {
  adminCreateFinanceEntry,
  adminDeleteFinanceEntry,
} from '../../lib/firestoreService';
import { formatDateKeyLagos, formatNaira, timestampToMs } from '../../lib/format';
import { parseReadableFirestoreError } from '../../lib/firebase';

const INFLOW_CATEGORIES = [
  'Walk-in / Offline Sale',
  'WhatsApp Direct Sale',
  'Custom Watch Deposit',
  'Delivery Fee Collected',
  'Other Income',
];

const OUTFLOW_CATEGORIES = [
  'Stock Purchase / Restock',
  'Courier / Delivery Rider',
  'Custom Watch Cost',
  'Packaging & Boxes',
  'Customer Refund',
  'Marketing / Ads',
  'Operations / Rent',
  'Other Expense',
];

interface AdminRevenueTabProps {
  orders: OrderRecord[];
  financeEntries: FinanceEntryRecord[];
  onRefresh: () => Promise<void>;
}

type LedgerFilter = 'all' | 'inflow' | 'outflow' | 'online_sales';

interface UnifiedLedgerRow {
  id: string;
  source: 'online_order' | 'manual';
  type: FinanceEntryType;
  dateKey: string; // YYYY-MM-DD
  category: string;
  description: string;
  reference: string;
  amount: number;
}

function toDateKey(raw: unknown): string {
  const ms = timestampToMs(raw);
  if (ms > 0) return formatDateKeyLagos(ms);
  if (typeof raw === 'string' && /^\d{4}-\d{2}-\d{2}/.test(raw)) return raw.slice(0, 10);
  return formatDateKeyLagos();
}

function monthLabel(ym: string): string {
  const [y, m] = ym.split('-');
  const d = new Date(Number(y), Math.max(0, Number(m) - 1), 1);
  return d.toLocaleDateString('en-NG', { month: 'short', year: '2-digit' });
}

function isConfirmedOrder(o: OrderRecord): boolean {
  return (
    o.paymentStatus === 'payment_confirmed' ||
    ['approved', 'processing', 'dispatched', 'delivered'].includes(o.status)
  );
}

export function AdminRevenueTab({
  orders,
  financeEntries,
  onRefresh,
}: AdminRevenueTabProps) {
  const today = formatDateKeyLagos();
  const currentMonthKey = today.slice(0, 7);
  const currentYearKey = today.slice(0, 4);

  const [ledgerFilter, setLedgerFilter] = useState<LedgerFilter>('all');
  const [entryType, setEntryType] = useState<FinanceEntryType>('outflow');
  const [category, setCategory] = useState(OUTFLOW_CATEGORIES[0]);
  const [amountInput, setAmountInput] = useState('');
  const [entryDate, setEntryDate] = useState(today);
  const [orderRef, setOrderRef] = useState('');
  const [description, setDescription] = useState('');
  const [saving, setSaving] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const handleTypeChange = (next: FinanceEntryType) => {
    setEntryType(next);
    setCategory(next === 'inflow' ? INFLOW_CATEGORIES[0] : OUTFLOW_CATEGORIES[0]);
  };

  const summary = useMemo(() => {
    const confirmedOrders = orders.filter(isConfirmedOrder);
    const pendingOrders = orders.filter(
      (o) =>
        !isConfirmedOrder(o) &&
        o.paymentStatus !== 'payment_rejected' &&
        o.status !== 'rejected',
    );

    const unifiedRows: UnifiedLedgerRow[] = [];

    for (const o of confirmedOrders) {
      const dateKey = o.paymentVerifiedAt
        ? toDateKey(o.paymentVerifiedAt)
        : toDateKey(o.createdAt);
      unifiedRows.push({
        id: `ord-${o.id}`,
        source: 'online_order',
        type: 'inflow',
        dateKey,
        category: 'Online Watch Sale',
        description: `${o.customerName} — ${o.items?.length || 1} item(s)`,
        reference: o.orderReference,
        amount: Math.max(0, Number(o.total) || 0),
      });
    }

    for (const f of financeEntries) {
      unifiedRows.push({
        id: f.id,
        source: 'manual',
        type: f.type,
        dateKey: /^\d{4}-\d{2}-\d{2}$/.test(f.entryDate) ? f.entryDate : toDateKey(f.createdAt),
        category: f.category,
        description: f.description || f.category,
        reference: f.orderReference || '',
        amount: Math.max(0, Number(f.amount) || 0),
      });
    }

    unifiedRows.sort((a, b) => b.dateKey.localeCompare(a.dateKey));

    let monthIn = 0;
    let monthOut = 0;
    let monthOnlineSales = 0;
    let yearIn = 0;
    let yearOut = 0;
    let yearOnlineSales = 0;
    let totalIn = 0;
    let totalOut = 0;
    let totalOnlineSales = 0;
    let totalManualIn = 0;

    const inflowByCat: Record<string, number> = {};
    const outflowByCat: Record<string, number> = {};
    const monthlyBuckets: Record<string, { inflow: number; outflow: number }> = {};

    // Pre-populate last 12 months so chart always renders a clean timeline
    const now = new Date();
    for (let i = 11; i >= 0; i--) {
      const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
      const ym = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
      monthlyBuckets[ym] = { inflow: 0, outflow: 0 };
    }

    for (const row of unifiedRows) {
      const ym = row.dateKey.slice(0, 7);
      const yr = row.dateKey.slice(0, 4);

      if (!monthlyBuckets[ym]) monthlyBuckets[ym] = { inflow: 0, outflow: 0 };

      if (row.type === 'inflow') {
        totalIn += row.amount;
        if (row.source === 'online_order') totalOnlineSales += row.amount;
        else totalManualIn += row.amount;
        inflowByCat[row.category] = (inflowByCat[row.category] || 0) + row.amount;
        monthlyBuckets[ym].inflow += row.amount;
        if (ym === currentMonthKey) {
          monthIn += row.amount;
          if (row.source === 'online_order') monthOnlineSales += row.amount;
        }
        if (yr === currentYearKey) {
          yearIn += row.amount;
          if (row.source === 'online_order') yearOnlineSales += row.amount;
        }
      } else {
        totalOut += row.amount;
        outflowByCat[row.category] = (outflowByCat[row.category] || 0) + row.amount;
        monthlyBuckets[ym].outflow += row.amount;
        if (ym === currentMonthKey) monthOut += row.amount;
        if (yr === currentYearKey) yearOut += row.amount;
      }
    }

    const pendingTotal = pendingOrders.reduce((s, o) => s + (o.total || 0), 0);

    const chartData = Object.entries(monthlyBuckets)
      .sort(([a], [b]) => a.localeCompare(b))
      .slice(-12)
      .map(([ym, vals]) => ({
        month: monthLabel(ym),
        inflow: vals.inflow,
        outflow: vals.outflow,
      }));

    return {
      unifiedRows,
      confirmedCount: confirmedOrders.length,
      pendingCount: pendingOrders.length,
      pendingTotal,
      monthIn,
      monthOut,
      monthNet: monthIn - monthOut,
      monthOnlineSales,
      yearIn,
      yearOut,
      yearNet: yearIn - yearOut,
      yearOnlineSales,
      totalIn,
      totalOut,
      totalNet: totalIn - totalOut,
      totalOnlineSales,
      totalManualIn,
      inflowCats: Object.entries(inflowByCat).sort((a, b) => b[1] - a[1]),
      outflowCats: Object.entries(outflowByCat).sort((a, b) => b[1] - a[1]),
      chartData,
    };
  }, [orders, financeEntries, currentMonthKey, currentYearKey]);

  const filteredRows = useMemo(() => {
    return summary.unifiedRows.filter((row) => {
      if (ledgerFilter === 'inflow') return row.type === 'inflow';
      if (ledgerFilter === 'outflow') return row.type === 'outflow';
      if (ledgerFilter === 'online_sales') return row.source === 'online_order';
      return true;
    });
  }, [summary.unifiedRows, ledgerFilter]);

  const handleAddEntry = async (e: React.FormEvent) => {
    e.preventDefault();
    const numericAmount = Number(amountInput.replace(/[^\d.]/g, ''));
    if (!Number.isFinite(numericAmount) || numericAmount <= 0) {
      setFeedback({ type: 'err', text: 'Please enter a valid amount in Naira greater than 0.' });
      return;
    }
    setSaving(true);
    setFeedback(null);
    try {
      await adminCreateFinanceEntry({
        type: entryType,
        category,
        amount: numericAmount,
        description: description.trim() || category,
        entryDate,
        orderReference: orderRef.trim(),
      });
      setAmountInput('');
      setDescription('');
      setOrderRef('');
      await onRefresh();
      setFeedback({
        type: 'ok',
        text: `${entryType === 'inflow' ? 'Money In' : 'Money Out'} entry of ${formatNaira(numericAmount)} saved to cash flow ledger.`,
      });
    } catch (err) {
      setFeedback({ type: 'err', text: parseReadableFirestoreError(err) });
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteEntry = async (id: string) => {
    setDeletingId(id);
    setFeedback(null);
    try {
      await adminDeleteFinanceEntry(id);
      await onRefresh();
      setFeedback({ type: 'ok', text: 'Cash flow entry removed.' });
    } catch (err) {
      setFeedback({ type: 'err', text: parseReadableFirestoreError(err) });
    } finally {
      setDeletingId(null);
    }
  };

  const handleExportCsv = () => {
    const header = ['Date', 'Type', 'Source', 'Category', 'Reference', 'Description', 'Amount (NGN)'];
    const lines = summary.unifiedRows.map((r) => [
      r.dateKey,
      r.type === 'inflow' ? 'Money In' : 'Money Out',
      r.source === 'online_order' ? 'Online Order' : 'Manual Entry',
      `"${r.category.replace(/"/g, '""')}"`,
      r.reference,
      `"${r.description.replace(/"/g, '""')}"`,
      String(r.amount),
    ]);
    const csv = [header.join(','), ...lines.map((l) => l.join(','))].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `mvwc-revenue-cashflow-${today}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-8">
      {/* Intro Notice */}
      <div className="p-4 border border-[#D4AF37]/25 bg-[#D4AF37]/6 text-xs text-[#E8CF87] leading-relaxed flex flex-wrap items-center justify-between gap-3">
        <span>
          <strong>Live Revenue &amp; Cash Flow (NGN):</strong> Approved online orders are added
          automatically as money flowing in. Use the form below to log walk-in sales and every
          expense going out (stock, delivery riders, refunds, packaging, ads).
        </span>
        <button
          type="button"
          onClick={handleExportCsv}
          className="h-9 px-3.5 border border-[#D4AF37]/50 text-[#E8CF87] hover:bg-[#D4AF37] hover:text-[#070709] text-[11px] uppercase tracking-[0.1em] flex items-center gap-1.5 cursor-pointer transition-colors"
        >
          <Download className="w-3.5 h-3.5" />
          Export CSV
        </button>
      </div>

      {/* Period Revenue KPI Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-4">
        <div className="p-5 border border-[#D4AF37]/30 bg-[#0B0C10] space-y-2">
          <div className="flex items-center justify-between">
            <p className="text-[10px] uppercase tracking-[0.14em] text-[#D4AF37]">This Month</p>
            <TrendingUp className="w-4 h-4 text-[#D4AF37]" />
          </div>
          <p className="font-mono-tabular text-2xl text-[#F5F3EE]">
            {formatNaira(summary.monthNet)}
          </p>
          <div className="text-[11px] space-y-0.5 pt-1 border-t border-white/8">
            <p className="text-[#89D6A5] flex justify-between">
              <span>Inflow</span>
              <span className="font-mono-tabular">{formatNaira(summary.monthIn)}</span>
            </p>
            <p className="text-[#F2A6A6] flex justify-between">
              <span>Outflow</span>
              <span className="font-mono-tabular">{formatNaira(summary.monthOut)}</span>
            </p>
          </div>
        </div>

        <div className="p-5 border border-white/12 bg-[#0B0C10] space-y-2">
          <div className="flex items-center justify-between">
            <p className="text-[10px] uppercase tracking-[0.14em] text-[#8E8C85]">
              This Year ({currentYearKey})
            </p>
            <Wallet className="w-4 h-4 text-[#D4AF37]" />
          </div>
          <p className="font-mono-tabular text-2xl text-[#F5F3EE]">
            {formatNaira(summary.yearNet)}
          </p>
          <div className="text-[11px] space-y-0.5 pt-1 border-t border-white/8">
            <p className="text-[#89D6A5] flex justify-between">
              <span>Inflow</span>
              <span className="font-mono-tabular">{formatNaira(summary.yearIn)}</span>
            </p>
            <p className="text-[#F2A6A6] flex justify-between">
              <span>Outflow</span>
              <span className="font-mono-tabular">{formatNaira(summary.yearOut)}</span>
            </p>
          </div>
        </div>

        <div className="p-5 border border-white/12 bg-[#0B0C10] space-y-2">
          <div className="flex items-center justify-between">
            <p className="text-[10px] uppercase tracking-[0.14em] text-[#8E8C85]">
              All-Time Online Sales
            </p>
            <ArrowDownLeft className="w-4 h-4 text-[#89D6A5]" />
          </div>
          <p className="font-mono-tabular text-2xl text-[#D4AF37]">
            {formatNaira(summary.totalOnlineSales)}
          </p>
          <p className="text-[11px] text-[#ABA8A0] pt-1 border-t border-white/8">
            {summary.confirmedCount} approved online order{summary.confirmedCount === 1 ? '' : 's'}
            {summary.totalManualIn > 0
              ? ` · +${formatNaira(summary.totalManualIn)} manual`
              : ''}
          </p>
        </div>

        <div className="p-5 border border-white/12 bg-[#0B0C10] space-y-2">
          <div className="flex items-center justify-between">
            <p className="text-[10px] uppercase tracking-[0.14em] text-[#8E8C85]">
              All-Time Net Balance
            </p>
            <ArrowUpRight className="w-4 h-4 text-[#F2A6A6]" />
          </div>
          <p
            className={`font-mono-tabular text-2xl ${
              summary.totalNet >= 0 ? 'text-[#89D6A5]' : 'text-[#F2A6A6]'
            }`}
          >
            {formatNaira(summary.totalNet)}
          </p>
          <div className="text-[11px] space-y-0.5 pt-1 border-t border-white/8">
            <p className="text-[#F2A6A6] flex justify-between">
              <span>Total Going Out</span>
              <span className="font-mono-tabular">{formatNaira(summary.totalOut)}</span>
            </p>
            <p className="text-[#E8CF87] flex justify-between">
              <span>Pending Review</span>
              <span className="font-mono-tabular">{formatNaira(summary.pendingTotal)}</span>
            </p>
          </div>
        </div>
      </div>

      {/* 12-Month Cash Flow Chart */}
      <div className="border border-white/10 bg-[#0B0C10] p-6">
        <div className="flex flex-wrap items-center justify-between gap-2 mb-5">
          <div>
            <h3 className="font-display text-2xl text-[#F5F3EE]">
              Monthly Cash Flow (Last 12 Months)
            </h3>
            <p className="text-xs text-[#8E8C85]">
              Compare money flowing in (approved orders &amp; sales) vs. money going out (expenses &amp; refunds).
            </p>
          </div>
        </div>
        <div className="h-[280px] w-full">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={summary.chartData}>
              <CartesianGrid stroke="rgba(255,255,255,0.06)" vertical={false} />
              <XAxis dataKey="month" stroke="#8E8C85" fontSize={11} />
              <YAxis
                stroke="#8E8C85"
                fontSize={11}
                tickFormatter={(val: number) =>
                  val >= 1_000_000
                    ? `₦${(val / 1_000_000).toFixed(1)}M`
                    : val >= 1_000
                      ? `₦${Math.round(val / 1_000)}k`
                      : `₦${val}`
                }
              />
              <Tooltip
                formatter={(value: unknown) => formatNaira(Number(value) || 0)}
                contentStyle={{
                  backgroundColor: '#0E1015',
                  border: '1px solid rgba(212,175,55,0.35)',
                  fontSize: '12px',
                  color: '#F5F3EE',
                }}
              />
              <Legend wrapperStyle={{ fontSize: '12px', color: '#ABA8A0' }} />
              <Bar dataKey="inflow" name="Money In (₦)" fill="#D4AF37" radius={[2, 2, 0, 0]} />
              <Bar dataKey="outflow" name="Money Out (₦)" fill="#D96C6C" radius={[2, 2, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* Record Money In / Out Form */}
      <form
        onSubmit={handleAddEntry}
        className="border border-white/12 bg-[#0B0C10] p-6 space-y-5"
      >
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="font-display text-2xl text-[#F5F3EE]">
              Record Money In or Money Out
            </h3>
            <p className="text-xs text-[#8E8C85]">
              Log offline sales, stock restocks, delivery rider payments, refunds, or marketing costs.
            </p>
          </div>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => handleTypeChange('inflow')}
              className={`h-9 px-4 text-xs uppercase tracking-[0.1em] border cursor-pointer transition-colors ${
                entryType === 'inflow'
                  ? 'border-[#4CA66E] bg-[#4CA66E]/20 text-[#9BE0B5] font-semibold'
                  : 'border-white/15 text-[#ABA8A0]'
              }`}
            >
              + Money In
            </button>
            <button
              type="button"
              onClick={() => handleTypeChange('outflow')}
              className={`h-9 px-4 text-xs uppercase tracking-[0.1em] border cursor-pointer transition-colors ${
                entryType === 'outflow'
                  ? 'border-[#C95C5C] bg-[#C95C5C]/20 text-[#F2A6A6] font-semibold'
                  : 'border-white/15 text-[#ABA8A0]'
              }`}
            >
              − Money Out
            </button>
          </div>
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

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
          <div>
            <label className="block text-[10px] uppercase tracking-[0.12em] text-[#8E8C85] mb-1">
              Category
            </label>
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              className="w-full h-10 px-3 bg-[#101218] border border-white/15 text-xs text-[#F5F3EE]"
            >
              {(entryType === 'inflow' ? INFLOW_CATEGORIES : OUTFLOW_CATEGORIES).map((cat) => (
                <option key={cat} value={cat}>
                  {cat}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-[10px] uppercase tracking-[0.12em] text-[#8E8C85] mb-1">
              Amount (₦) *
            </label>
            <input
              type="number"
              min="1"
              step="1"
              required
              placeholder="e.g. 35000"
              value={amountInput}
              onChange={(e) => setAmountInput(e.target.value)}
              className="w-full h-10 px-3 bg-[#101218] border border-white/15 font-mono-tabular text-xs text-[#F5F3EE]"
            />
          </div>

          <div>
            <label className="block text-[10px] uppercase tracking-[0.12em] text-[#8E8C85] mb-1">
              Date *
            </label>
            <input
              type="date"
              required
              value={entryDate}
              onChange={(e) => setEntryDate(e.target.value)}
              className="w-full h-10 px-3 bg-[#101218] border border-white/15 text-xs text-[#F5F3EE]"
            />
          </div>

          <div>
            <label className="block text-[10px] uppercase tracking-[0.12em] text-[#8E8C85] mb-1">
              Order Ref (Optional)
            </label>
            <input
              type="text"
              maxLength={40}
              placeholder="MVWC-..."
              value={orderRef}
              onChange={(e) => setOrderRef(e.target.value.toUpperCase())}
              className="w-full h-10 px-3 bg-[#101218] border border-white/15 font-mono-tabular text-xs text-[#F5F3EE]"
            />
          </div>

          <div className="sm:col-span-2 lg:col-span-3">
            <label className="block text-[10px] uppercase tracking-[0.12em] text-[#8E8C85] mb-1">
              Description / Note
            </label>
            <input
              type="text"
              maxLength={240}
              placeholder="e.g. Restocked 5 white Arabic dial watches, or dispatch rider to Abuja..."
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="w-full h-10 px-3 bg-[#101218] border border-white/15 text-xs text-[#F5F3EE]"
            />
          </div>

          <div className="flex items-end">
            <button
              type="submit"
              disabled={saving}
              className="w-full h-10 bg-[#D4AF37] text-[#070709] text-xs font-semibold uppercase tracking-[0.12em] hover:bg-[#E8CF87] flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50"
            >
              {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Plus className="w-4 h-4" />}
              Save Entry
            </button>
          </div>
        </div>
      </form>

      {/* Breakdown by Category */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="border border-white/10 bg-[#0B0C10] p-5 space-y-3">
          <h4 className="text-xs uppercase tracking-[0.14em] text-[#89D6A5]">
            Where Money Comes From (Inflow)
          </h4>
          {summary.inflowCats.length === 0 ? (
            <p className="text-xs text-[#8E8C85]">No confirmed inflows recorded yet.</p>
          ) : (
            <div className="space-y-2 text-xs">
              {summary.inflowCats.map(([cat, amt]) => (
                <div key={cat} className="flex justify-between py-1.5 border-b border-white/6">
                  <span className="text-[#F5F3EE]">{cat}</span>
                  <span className="font-mono-tabular text-[#89D6A5]">{formatNaira(amt)}</span>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="border border-white/10 bg-[#0B0C10] p-5 space-y-3">
          <h4 className="text-xs uppercase tracking-[0.14em] text-[#F2A6A6]">
            Where Money Goes (Outflow)
          </h4>
          {summary.outflowCats.length === 0 ? (
            <p className="text-xs text-[#8E8C85]">No expenses or refunds recorded yet.</p>
          ) : (
            <div className="space-y-2 text-xs">
              {summary.outflowCats.map(([cat, amt]) => (
                <div key={cat} className="flex justify-between py-1.5 border-b border-white/6">
                  <span className="text-[#F5F3EE]">{cat}</span>
                  <span className="font-mono-tabular text-[#F2A6A6]">{formatNaira(amt)}</span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Unified Cash Flow Ledger */}
      <div className="border border-white/10 bg-[#0B0C10] overflow-x-auto">
        <div className="px-5 py-4 border-b border-white/10 flex flex-wrap items-center justify-between gap-3">
          <h3 className="font-display text-2xl text-[#F5F3EE]">Cash Flow Ledger</h3>
          <div className="flex flex-wrap gap-1.5">
            {(
              [
                { id: 'all', label: 'All' },
                { id: 'inflow', label: 'Money In' },
                { id: 'outflow', label: 'Money Out' },
                { id: 'online_sales', label: 'Online Orders' },
              ] as Array<{ id: LedgerFilter; label: string }>
            ).map((f) => (
              <button
                key={f.id}
                type="button"
                onClick={() => setLedgerFilter(f.id)}
                className={`h-8 px-3 text-[11px] border cursor-pointer ${
                  ledgerFilter === f.id
                    ? 'border-[#D4AF37] bg-[#D4AF37]/15 text-[#E8CF87]'
                    : 'border-white/12 text-[#ABA8A0] hover:text-[#F5F3EE]'
                }`}
              >
                {f.label}
              </button>
            ))}
          </div>
        </div>

        <table className="w-full text-left text-xs">
          <thead>
            <tr className="border-b border-white/10 text-[10px] uppercase tracking-[0.12em] text-[#8E8C85]">
              <th className="py-3 px-4">Date</th>
              <th className="py-3 px-4">Type</th>
              <th className="py-3 px-4">Category</th>
              <th className="py-3 px-4">Description</th>
              <th className="py-3 px-4">Ref</th>
              <th className="py-3 px-4 text-right">Amount (₦)</th>
              <th className="py-3 px-4 text-right">Action</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-white/8">
            {filteredRows.length === 0 ? (
              <tr>
                <td colSpan={7} className="py-10 text-center text-[#8E8C85]">
                  No cash flow transactions recorded yet.
                </td>
              </tr>
            ) : (
              filteredRows.map((row) => (
                <tr key={row.id} className="hover:bg-white/4">
                  <td className="py-3 px-4 font-mono-tabular text-[#ABA8A0] whitespace-nowrap">
                    {row.dateKey}
                  </td>
                  <td className="py-3 px-4 whitespace-nowrap">
                    <span
                      className={`px-2 py-0.5 text-[10px] border ${
                        row.type === 'inflow'
                          ? 'border-[#4CA66E]/40 bg-[#4CA66E]/10 text-[#9BE0B5]'
                          : 'border-[#C95C5C]/40 bg-[#C95C5C]/10 text-[#F2A6A6]'
                      }`}
                    >
                      {row.type === 'inflow' ? 'Money In' : 'Money Out'}
                    </span>
                  </td>
                  <td className="py-3 px-4 text-[#F5F3EE] whitespace-nowrap">{row.category}</td>
                  <td className="py-3 px-4 text-[#ABA8A0] max-w-xs truncate">{row.description}</td>
                  <td className="py-3 px-4 font-mono-tabular text-[#E8CF87] whitespace-nowrap">
                    {row.reference || '—'}
                  </td>
                  <td
                    className={`py-3 px-4 text-right font-mono-tabular whitespace-nowrap ${
                      row.type === 'inflow' ? 'text-[#89D6A5]' : 'text-[#F2A6A6]'
                    }`}
                  >
                    {row.type === 'inflow' ? '+' : '−'}
                    {formatNaira(row.amount)}
                  </td>
                  <td className="py-3 px-4 text-right whitespace-nowrap">
                    {row.source === 'manual' ? (
                      <button
                        type="button"
                        disabled={deletingId === row.id}
                        onClick={() => void handleDeleteEntry(row.id)}
                        className="text-[#E88B8B] hover:text-red-300 cursor-pointer disabled:opacity-40"
                        title="Delete manual entry"
                      >
                        {deletingId === row.id ? (
                          <Loader2 className="w-3.5 h-3.5 animate-spin inline" />
                        ) : (
                          <Trash2 className="w-3.5 h-3.5 inline" />
                        )}
                      </button>
                    ) : (
                      <span className="text-[10px] text-[#6E6D68]">Auto</span>
                    )}
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
