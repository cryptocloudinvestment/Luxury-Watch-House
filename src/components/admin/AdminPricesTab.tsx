import { useMemo, useState } from 'react';
import { Check, Database, Loader2, Search, XCircle } from 'lucide-react';
import type { PriceVerificationStatus, ProductRecord } from '../../../shared/types';
import {
  RESEARCH_DATE,
  RESEARCH_FX_RATE_NGN,
  RESEARCHED_WATCH_CATALOG,
} from '../../data/researchedCatalog';
import { adminApproveProductPrice, adminImportResearchedDrafts } from '../../lib/firestoreService';
import { formatNaira, priceStatusLabel } from '../../lib/format';
import { parseReadableFirestoreError } from '../../lib/firebase';

interface AdminPricesTabProps {
  products: ProductRecord[];
  onRefresh: () => Promise<void>;
}

export function AdminPricesTab({ products, onRefresh }: AdminPricesTabProps) {
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [importing, setImporting] = useState(false);
  const [savingId, setSavingId] = useState<string | null>(null);
  const [priceEdits, setPriceEdits] = useState<Record<string, string>>({});
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const counts = useMemo(() => {
    let draftPending = 0;
    let approved = 0;
    let missingPrice = 0;
    let rejected = 0;
    for (const p of products) {
      const st = p.priceVerificationStatus || (p.price > 0 ? 'approved' : 'missing_price');
      if (st === 'draft_pending_approval') draftPending++;
      else if (st === 'approved') approved++;
      else if (st === 'missing_price') missingPrice++;
      else if (st === 'rejected') rejected++;
    }
    return { draftPending, approved, missingPrice, rejected };
  }, [products]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return products
      .filter((p) => {
        const st = p.priceVerificationStatus || (p.price > 0 ? 'approved' : 'missing_price');
        if (statusFilter !== 'all' && st !== statusFilter) return false;
        if (
          q &&
          !`${p.brandName} ${p.name} ${p.collectionName || ''} ${p.referenceNumber}`
            .toLowerCase()
            .includes(q)
        ) {
          return false;
        }
        return true;
      })
      .sort((a, b) => {
        const stA = a.priceVerificationStatus === 'draft_pending_approval' ? 0 : 1;
        const stB = b.priceVerificationStatus === 'draft_pending_approval' ? 0 : 1;
        if (stA !== stB) return stA - stB;
        return a.brandName.localeCompare(b.brandName) || a.name.localeCompare(b.name);
      });
  }, [products, search, statusFilter]);

  const handleImportDrafts = async () => {
    setImporting(true);
    setFeedback(null);
    try {
      const res = await adminImportResearchedDrafts(RESEARCHED_WATCH_CATALOG, products);
      await onRefresh();
      setFeedback({
        type: 'ok',
        text: `Imported ${res.imported} researched watch drafts (unpublished). Skipped ${res.skippedDuplicates} duplicates so no existing or approved prices were overwritten.`,
      });
    } catch (err) {
      setFeedback({ type: 'err', text: parseReadableFirestoreError(err) });
    } finally {
      setImporting(false);
    }
  };

  const handlePriceAction = async (
    product: ProductRecord,
    status: PriceVerificationStatus,
  ) => {
    const raw = priceEdits[product.id];
    const parsedPrice = raw !== undefined ? Math.round(Number(raw)) : product.price;
    if (status === 'approved' && (!Number.isFinite(parsedPrice) || parsedPrice <= 0)) {
      setFeedback({ type: 'err', text: 'Please enter a valid Naira selling price above ₦0 before approving.' });
      return;
    }

    setSavingId(product.id);
    setFeedback(null);
    try {
      await adminApproveProductPrice({
        productId: product.id,
        priceNgn: Number.isFinite(parsedPrice) && parsedPrice >= 0 ? parsedPrice : 0,
        status,
        publishIfReady: false,
        hasVerifiedImage: (product.images || []).length > 0,
      });
      await onRefresh();
      setFeedback({
        type: 'ok',
        text: `${product.name} updated to "${priceStatusLabel(status)}" at ${formatNaira(Math.max(0, parsedPrice))}.`,
      });
    } catch (err) {
      setFeedback({ type: 'err', text: parseReadableFirestoreError(err) });
    } finally {
      setSavingId(null);
    }
  };

  return (
    <div className="space-y-6">
      {/* KPI Summary */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="p-4 border border-white/10 bg-[#0B0C10]">
          <p className="text-[10px] uppercase tracking-[0.12em] text-[#8E8C85]">
            Drafts Pending Approval
          </p>
          <p className="mt-2 font-mono-tabular text-2xl text-[#E8CF87]">{counts.draftPending}</p>
        </div>
        <div className="p-4 border border-white/10 bg-[#0B0C10]">
          <p className="text-[10px] uppercase tracking-[0.12em] text-[#8E8C85]">
            Approved Prices (₦)
          </p>
          <p className="mt-2 font-mono-tabular text-2xl text-[#89D6A5]">{counts.approved}</p>
        </div>
        <div className="p-4 border border-white/10 bg-[#0B0C10]">
          <p className="text-[10px] uppercase tracking-[0.12em] text-[#8E8C85]">
            Missing Price
          </p>
          <p className="mt-2 font-mono-tabular text-2xl text-[#D4AF37]">{counts.missingPrice}</p>
        </div>
        <div className="p-4 border border-white/10 bg-[#0B0C10]">
          <p className="text-[10px] uppercase tracking-[0.12em] text-[#8E8C85]">Rejected</p>
          <p className="mt-2 font-mono-tabular text-2xl text-[#E88B8B]">{counts.rejected}</p>
        </div>
      </div>

      {/* Researched Catalog Importer */}
      <div className="p-5 border border-[#D4AF37]/30 bg-[#D4AF37]/6 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <p className="text-[11px] uppercase tracking-[0.16em] text-[#D4AF37]">
            40-Brand Researched Reference Library
          </p>
          <p className="mt-1 text-xs text-[#ABA8A0] max-w-2xl leading-relaxed">
            Import {RESEARCHED_WATCH_CATALOG.length} verified watch references across all 40
            brands as <strong>unpublished drafts</strong> with source USD pricing, CBN NFEM
            reference rate (₦{RESEARCH_FX_RATE_NGN.toLocaleString('en-NG')}/USD on {RESEARCH_DATE}),
            and suggested Naira estimates. Existing and admin-approved prices are never overwritten.
          </p>
        </div>
        <button
          type="button"
          disabled={importing}
          onClick={handleImportDrafts}
          className="h-11 px-5 bg-[#D4AF37] text-[#070709] text-xs font-semibold uppercase tracking-[0.12em] hover:bg-[#E8CF87] flex items-center gap-2 shrink-0 cursor-pointer disabled:opacity-50"
        >
          {importing ? <Loader2 className="w-4 h-4 animate-spin" /> : <Database className="w-4 h-4" />}
          Import 40-Brand Drafts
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

      {/* Search & Filter */}
      <div className="flex flex-col sm:flex-row gap-3 items-stretch sm:items-center justify-between">
        <div className="relative flex-1 max-w-md">
          <Search className="w-4 h-4 text-[#8E8C85] absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search brand, model, or reference..."
            className="w-full h-10 pl-9 pr-3 bg-[#0D0E12] border border-white/12 text-xs text-[#F5F3EE]"
          />
        </div>
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="h-10 px-3 bg-[#0D0E12] border border-white/12 text-xs text-[#F5F3EE]"
        >
          <option value="all">All Price States ({products.length})</option>
          <option value="draft_pending_approval">Draft — Needs Approval ({counts.draftPending})</option>
          <option value="approved">Approved ({counts.approved})</option>
          <option value="missing_price">Missing Price ({counts.missingPrice})</option>
          <option value="rejected">Rejected ({counts.rejected})</option>
        </select>
      </div>

      {/* Pricing Table */}
      <div className="border border-white/10 bg-[#0B0C10] overflow-x-auto">
        <table className="w-full text-left text-xs">
          <thead>
            <tr className="border-b border-white/10 text-[10px] uppercase tracking-[0.12em] text-[#8E8C85]">
              <th className="py-3 px-4">Watch &amp; Reference</th>
              <th className="py-3 px-4">Research Provenance</th>
              <th className="py-3 px-4">Status</th>
              <th className="py-3 px-4">Selling Price (₦)</th>
              <th className="py-3 px-4 text-right">Action</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-white/8">
            {filtered.length === 0 ? (
              <tr>
                <td colSpan={5} className="py-12 text-center text-[#8E8C85]">
                  No products match this price filter.
                </td>
              </tr>
            ) : (
              filtered.slice(0, 80).map((p) => {
                const st =
                  p.priceVerificationStatus || (p.price > 0 ? 'approved' : 'missing_price');
                const editVal = priceEdits[p.id] ?? String(p.price || '');
                const busy = savingId === p.id;
                return (
                  <tr key={p.id} className="hover:bg-white/4">
                    <td className="py-3 px-4">
                      <p className="text-[#F5F3EE] font-medium">{p.name}</p>
                      <p className="text-[11px] text-[#8E8C85]">
                        {p.brandName} · {p.referenceNumber || 'No ref'}
                        {p.images.length === 0 && (
                          <span className="ml-2 text-[#E8CF87]">(Needs real photo)</span>
                        )}
                      </p>
                    </td>
                    <td className="py-3 px-4 text-[11px] text-[#ABA8A0]">
                      {p.sourcePrice && p.sourcePrice > 0 ? (
                        <div>
                          <p className="font-mono-tabular">
                            {p.sourceCurrency || 'USD'} {p.sourcePrice.toLocaleString('en-US')} × ₦
                            {(p.sourceExchangeRate || RESEARCH_FX_RATE_NGN).toLocaleString('en-NG')}
                          </p>
                          <p className="text-[10px] text-[#7E7C76]">
                            {p.sourceName || 'Verified ref'} · {p.researchDate || '—'}
                          </p>
                        </div>
                      ) : (
                        <span className="text-[#6E6D68]">Manual / MVWC Studio</span>
                      )}
                    </td>
                    <td className="py-3 px-4 whitespace-nowrap">
                      <span
                        className={`px-2 py-1 text-[10px] border ${
                          st === 'approved'
                            ? 'border-[#4CA66E]/35 bg-[#4CA66E]/10 text-[#89D6A5]'
                            : st === 'rejected'
                              ? 'border-[#C95C5C]/35 bg-[#C95C5C]/10 text-[#E88B8B]'
                              : 'border-[#D4AF37]/35 bg-[#D4AF37]/10 text-[#E8CF87]'
                        }`}
                      >
                        {priceStatusLabel(st)}
                      </span>
                    </td>
                    <td className="py-3 px-4">
                      <input
                        type="number"
                        min="0"
                        step="1000"
                        value={editVal}
                        onChange={(e) =>
                          setPriceEdits((prev) => ({ ...prev, [p.id]: e.target.value }))
                        }
                        className="w-36 h-9 px-2.5 bg-[#12141A] border border-white/15 text-xs text-[#E8CF87] font-mono-tabular"
                      />
                    </td>
                    <td className="py-3 px-4 text-right whitespace-nowrap space-x-2">
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => handlePriceAction(p, 'approved')}
                        className="h-8 px-3 bg-[#4CA66E]/15 border border-[#4CA66E]/40 text-[#89D6A5] text-[11px] hover:bg-[#4CA66E]/25 inline-flex items-center gap-1 cursor-pointer"
                      >
                        {busy ? <Loader2 className="w-3 h-3 animate-spin" /> : <Check className="w-3 h-3" />}
                        Approve
                      </button>
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => handlePriceAction(p, 'rejected')}
                        className="h-8 px-2.5 border border-[#C95C5C]/35 text-[#E88B8B] text-[11px] hover:bg-[#C95C5C]/15 inline-flex items-center gap-1 cursor-pointer"
                      >
                        <XCircle className="w-3 h-3" />
                        Reject
                      </button>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>
      <p className="text-[11px] text-[#7E7C76]">
        Note: Approving a price does not auto-publish a watch without verified real photography.
        Attach model-specific images under Products &amp; Brands before publishing to customers.
      </p>
    </div>
  );
}
