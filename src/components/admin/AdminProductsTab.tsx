import { useMemo, useState } from 'react';
import { FileSpreadsheet, Loader2, Plus, Search, Trash2, Upload, X } from 'lucide-react';
import type {
  BrandRecord,
  CategoryRecord,
  PriceVerificationStatus,
  ProductAvailability,
  ProductImage,
  ProductRecord,
  WatchCondition,
} from '../../../shared/types';
import {
  adminDeleteBrand,
  adminDeleteProduct,
  adminSaveBrand,
  adminSaveProduct,
  adminUploadProductImage,
  type SaveProductInput,
} from '../../lib/firestoreService';
import { availabilityLabel, formatMoney, priceStatusLabel, slugify } from '../../lib/format';
import { parseReadableFirestoreError } from '../../lib/firebase';
import { SafeImage } from '../SafeImage';

interface AdminProductsTabProps {
  products: ProductRecord[];
  brands: BrandRecord[];
  categories: CategoryRecord[];
  onRefresh: () => Promise<void>;
}

const EMPTY_PRODUCT: SaveProductInput = {
  brandId: 'mvwc-studio',
  brandName: '',
  name: '',
  model: '',
  collectionName: '',
  referenceNumber: '',
  description: '',
  categoryIds: [],
  images: [],
  caseMaterial: '',
  caseDiameter: '',
  dialColor: '',
  movementType: '',
  waterResistance: '',
  braceletDetails: '',
  availableColors: [],
  condition: 'New',
  price: 0,
  currency: 'NGN',
  stockQuantity: 1,
  availability: 'in_stock',
  warrantyInfo: '',
  authenticityInfo: '',
  deliveryInfo: 'Insured nationwide delivery across Nigeria coordinated upon order confirmation.',
  featured: false,
  published: false,
  archived: false,
  isStudioPreview: false,
  priceVerificationStatus: 'approved',
};

const PAGE_SIZE = 20;

interface CsvRowPreview {
  brandName: string;
  collectionName: string;
  name: string;
  referenceNumber: string;
  price: number;
  caseDiameter: string;
  caseMaterial: string;
  dialColor: string;
  movementType: string;
  isDuplicate: boolean;
}

function parseCsvLine(line: string): string[] {
  const result: string[] = [];
  let current = '';
  let inQuotes = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (ch === '"') {
      if (inQuotes && line[i + 1] === '"') {
        current += '"';
        i++;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (ch === ',' && !inQuotes) {
      result.push(current.trim());
      current = '';
    } else {
      current += ch;
    }
  }
  result.push(current.trim());
  return result;
}

export function AdminProductsTab({ products, brands, categories, onRefresh }: AdminProductsTabProps) {
  const [subTab, setSubTab] = useState<'products' | 'brands'>('products');
  const [editing, setEditing] = useState<SaveProductInput | null>(null);
  const [colorDraft, setColorDraft] = useState('');
  const [imageUrlDraft, setImageUrlDraft] = useState('');
  const [imageViewDraft, setImageViewDraft] = useState<ProductImage['view']>('front');
  const [uploading, setUploading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  // Search, filter & pagination
  const [prodSearch, setProdSearch] = useState('');
  const [prodStateFilter, setProdStateFilter] = useState<'all' | 'published' | 'draft' | 'needs_image'>('all');
  const [page, setPage] = useState(1);

  // CSV bulk import modal
  const [csvOpen, setCsvOpen] = useState(false);
  const [csvRows, setCsvRows] = useState<CsvRowPreview[]>([]);
  const [csvImporting, setCsvImporting] = useState(false);

  // Brand form
  const [brandName, setBrandName] = useState('');
  const [brandOrigin, setBrandOrigin] = useState('Switzerland');
  const [brandDesc, setBrandDesc] = useState('');
  const [brandFeatured, setBrandFeatured] = useState(false);

  const filteredProducts = useMemo(() => {
    const q = prodSearch.trim().toLowerCase();
    return products.filter((p) => {
      if (prodStateFilter === 'published' && (!p.published || p.archived)) return false;
      if (prodStateFilter === 'draft' && (p.published || p.archived)) return false;
      if (prodStateFilter === 'needs_image' && (p.images || []).length > 0) return false;
      if (
        q &&
        !`${p.brandName} ${p.name} ${p.collectionName || ''} ${p.referenceNumber}`
          .toLowerCase()
          .includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [products, prodSearch, prodStateFilter]);

  const totalPages = Math.max(1, Math.ceil(filteredProducts.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const pagedProducts = filteredProducts.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE);

  const handleCsvFile = async (file: File | undefined) => {
    if (!file) return;
    const text = await file.text();
    const lines = text.split(/\r?\n/).filter((l) => l.trim().length > 0);
    if (lines.length < 2) {
      setFeedback({ type: 'err', text: 'CSV needs a header row and at least one watch row.' });
      return;
    }
    const headers = parseCsvLine(lines[0]).map((h) => h.toLowerCase());
    const idx = (names: string[]) => headers.findIndex((h) => names.some((n) => h.includes(n)));
    const iBrand = idx(['brand']);
    const iCol = idx(['collection']);
    const iName = idx(['name', 'title', 'model']);
    const iRef = idx(['ref']);
    const iPrice = idx(['price', 'ngn']);
    const iDia = idx(['diameter', 'size']);
    const iMat = idx(['material', 'case']);
    const iDial = idx(['dial']);
    const iMov = idx(['movement']);

    const existingKeys = new Set(
      products.map((p) => `${p.brandId}::${p.referenceNumber.trim().toLowerCase()}`),
    );

    const parsed: CsvRowPreview[] = [];
    for (const line of lines.slice(1, 101)) {
      const cols = parseCsvLine(line);
      const bName = (iBrand >= 0 ? cols[iBrand] : '') || 'MVWC Studio';
      const name = (iName >= 0 ? cols[iName] : '') || '';
      const ref = (iRef >= 0 ? cols[iRef] : '') || '';
      if (!name) continue;
      const key = `${slugify(bName)}::${ref.trim().toLowerCase()}`;
      const isDuplicate = Boolean(ref && existingKeys.has(key));
      if (ref) existingKeys.add(key);
      const rawPrice = iPrice >= 0 ? Number((cols[iPrice] || '').replace(/[^\d.]/g, '')) : 0;
      parsed.push({
        brandName: bName,
        collectionName: iCol >= 0 ? cols[iCol] || '' : '',
        name,
        referenceNumber: ref,
        price: Number.isFinite(rawPrice) && rawPrice > 0 ? Math.round(rawPrice) : 0,
        caseDiameter: iDia >= 0 ? cols[iDia] || '' : '',
        caseMaterial: iMat >= 0 ? cols[iMat] || '' : '',
        dialColor: iDial >= 0 ? cols[iDial] || '' : '',
        movementType: iMov >= 0 ? cols[iMov] || '' : '',
        isDuplicate,
      });
    }
    setCsvRows(parsed);
  };

  const handleConfirmCsvImport = async () => {
    const valid = csvRows.filter((r) => !r.isDuplicate);
    if (valid.length === 0) return;
    setCsvImporting(true);
    setFeedback(null);
    try {
      let count = 0;
      for (const r of valid) {
        await adminSaveProduct({
          ...EMPTY_PRODUCT,
          brandId: slugify(r.brandName) || 'mvwc-studio',
          brandName: r.brandName,
          collectionName: r.collectionName,
          name: r.name,
          model: r.name,
          referenceNumber: r.referenceNumber,
          caseDiameter: r.caseDiameter,
          caseMaterial: r.caseMaterial,
          dialColor: r.dialColor,
          movementType: r.movementType,
          price: r.price,
          stockQuantity: 0,
          availability: 'by_request',
          published: false,
          archived: false,
          priceVerificationStatus: r.price > 0 ? 'draft_pending_approval' : 'missing_price',
          imageNeedsVerification: true,
        });
        count++;
      }
      await onRefresh();
      setCsvOpen(false);
      setCsvRows([]);
      setFeedback({
        type: 'ok',
        text: `Imported ${count} watches as unpublished drafts. Upload real photos & approve prices before publishing.`,
      });
    } catch (err) {
      setFeedback({ type: 'err', text: parseReadableFirestoreError(err) });
    } finally {
      setCsvImporting(false);
    }
  };

  const openNewProduct = () => {
    setFeedback(null);
    setEditing({
      ...EMPTY_PRODUCT,
      brandId: brands[0]?.id || 'mvwc-studio',
      brandName: brands[0]?.name || 'MVWC Studio',
    });
  };

  const openEditProduct = (p: ProductRecord) => {
    setFeedback(null);
    setEditing({
      id: p.id,
      brandId: p.brandId,
      brandName: p.brandName,
      name: p.name,
      model: p.model,
      collectionName: p.collectionName || '',
      referenceNumber: p.referenceNumber,
      description: p.description,
      categoryIds: [...(p.categoryIds || [])],
      images: [...(p.images || [])],
      caseMaterial: p.caseMaterial,
      caseDiameter: p.caseDiameter,
      dialColor: p.dialColor || '',
      movementType: p.movementType,
      waterResistance: p.waterResistance,
      braceletDetails: p.braceletDetails,
      availableColors: [...(p.availableColors || [])],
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
      priceVerificationStatus: p.priceVerificationStatus || 'approved',
      sourceCurrency: p.sourceCurrency,
      sourcePrice: p.sourcePrice,
      sourceExchangeRate: p.sourceExchangeRate,
      sourceName: p.sourceName,
      researchDate: p.researchDate,
      imageNeedsVerification: p.imageNeedsVerification,
    });
  };

  const handleFileUpload = async (file: File | undefined) => {
    if (!file || !editing) return;
    setUploading(true);
    setFeedback(null);
    try {
      const url = await adminUploadProductImage(file);
      setEditing({
        ...editing,
        images: [
          ...editing.images,
          { url, label: `${imageViewDraft.toUpperCase()} view`, view: imageViewDraft },
        ],
      });
      setFeedback({ type: 'ok', text: 'Image uploaded securely.' });
    } catch (err) {
      setFeedback({ type: 'err', text: parseReadableFirestoreError(err) });
    } finally {
      setUploading(false);
    }
  };

  const handleSaveProduct = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editing) return;
    if (!editing.name.trim()) {
      setFeedback({ type: 'err', text: 'Product name is required.' });
      return;
    }
    if (editing.published && editing.images.length === 0) {
      setFeedback({
        type: 'err',
        text: 'Products without at least one verified image must remain unpublished.',
      });
      return;
    }

    setSaving(true);
    setFeedback(null);
    try {
      await adminSaveProduct({ ...editing, currency: 'NGN' });
      await onRefresh();
      setEditing(null);
      setFeedback({ type: 'ok', text: 'Product saved and synced with storefront.' });
    } catch (err) {
      setFeedback({ type: 'err', text: parseReadableFirestoreError(err) });
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteProduct = async (id: string) => {
    try {
      await adminDeleteProduct(id);
      await onRefresh();
      setFeedback({ type: 'ok', text: 'Product removed.' });
    } catch (err) {
      setFeedback({ type: 'err', text: parseReadableFirestoreError(err) });
    }
  };

  const handleAddBrand = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!brandName.trim()) return;
    setSaving(true);
    try {
      await adminSaveBrand({
        name: brandName.trim(),
        slug: slugify(brandName),
        origin: brandOrigin.trim() || 'International',
        description: brandDesc.trim(),
        featured: brandFeatured,
        sortOrder: brands.length + 1,
        active: true,
      });
      setBrandName('');
      setBrandDesc('');
      setBrandFeatured(false);
      await onRefresh();
      setFeedback({ type: 'ok', text: 'Brand added to directory.' });
    } catch (err) {
      setFeedback({ type: 'err', text: parseReadableFirestoreError(err) });
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setSubTab('products')}
            className={`h-9 px-4 text-xs tracking-[0.1em] uppercase border cursor-pointer ${
              subTab === 'products'
                ? 'border-[#D4AF37] bg-[#D4AF37]/12 text-[#E8CF87]'
                : 'border-white/12 text-[#ABA8A0]'
            }`}
          >
            Watches ({products.length})
          </button>
          <button
            type="button"
            onClick={() => setSubTab('brands')}
            className={`h-9 px-4 text-xs tracking-[0.1em] uppercase border cursor-pointer ${
              subTab === 'brands'
                ? 'border-[#D4AF37] bg-[#D4AF37]/12 text-[#E8CF87]'
                : 'border-white/12 text-[#ABA8A0]'
            }`}
          >
            Brands ({brands.length})
          </button>
        </div>

        {subTab === 'products' && (
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => {
                setCsvRows([]);
                setCsvOpen(true);
              }}
              className="h-10 px-4 border border-white/20 text-xs uppercase tracking-[0.12em] text-[#F5F3EE] hover:border-[#D4AF37] flex items-center gap-1.5 cursor-pointer"
            >
              <FileSpreadsheet className="w-4 h-4 text-[#D4AF37]" />
              CSV Bulk Import
            </button>
            <button
              type="button"
              onClick={openNewProduct}
              className="h-10 px-4 bg-[#D4AF37] text-[#070709] text-xs font-semibold tracking-[0.12em] uppercase hover:bg-[#E8CF87] flex items-center gap-1.5 cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              Add Watch
            </button>
          </div>
        )}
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

      {subTab === 'products' ? (
        <div className="space-y-4">
          <div className="flex flex-col sm:flex-row gap-3 items-stretch sm:items-center justify-between">
            <div className="relative flex-1 max-w-md">
              <Search className="w-4 h-4 text-[#8E8C85] absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={prodSearch}
                onChange={(e) => {
                  setProdSearch(e.target.value);
                  setPage(1);
                }}
                placeholder="Search brand, model, collection, or reference..."
                className="w-full h-10 pl-9 pr-3 bg-[#0D0E12] border border-white/12 text-xs text-[#F5F3EE]"
              />
            </div>
            <select
              value={prodStateFilter}
              onChange={(e) => {
                setProdStateFilter(e.target.value as 'all' | 'published' | 'draft' | 'needs_image');
                setPage(1);
              }}
              className="h-10 px-3 bg-[#0D0E12] border border-white/12 text-xs text-[#F5F3EE]"
            >
              <option value="all">All Watches ({products.length})</option>
              <option value="published">Published</option>
              <option value="draft">Drafts (Unpublished)</option>
              <option value="needs_image">Missing Real Photo</option>
            </select>
          </div>

          <div className="border border-white/10 bg-[#0B0C10] overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-white/10 text-[11px] uppercase tracking-[0.1em] text-[#8E8C85]">
                  <th className="py-3 px-4">Watch</th>
                  <th className="py-3 px-4">Ref</th>
                  <th className="py-3 px-4 text-right">Price</th>
                  <th className="py-3 px-4 text-right">Stock</th>
                  <th className="py-3 px-4">State</th>
                  <th className="py-3 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/8">
                {pagedProducts.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="py-12 text-center text-[#8E8C85]">
                      No products match this filter.
                    </td>
                  </tr>
                ) : (
                  pagedProducts.map((p) => (
                    <tr key={p.id} className="hover:bg-white/4">
                      <td className="py-3 px-4">
                        <div className="flex items-center gap-3">
                          <SafeImage
                            src={p.images[0]?.url}
                            alt={p.name}
                            className="w-11 h-9 object-cover border border-white/10 shrink-0"
                          />
                          <div>
                            <p className="text-[#F5F3EE] font-medium">{p.name}</p>
                            <p className="text-[11px] text-[#8E8C85]">
                              {p.brandName}
                              {p.collectionName ? ` · ${p.collectionName}` : ''}
                            </p>
                          </div>
                        </div>
                      </td>
                      <td className="py-3 px-4 font-mono-tabular text-[#ABA8A0]">
                        {p.referenceNumber || '—'}
                      </td>
                      <td className="py-3 px-4 text-right font-mono-tabular text-[#E8CF87] whitespace-nowrap">
                        {p.price > 0 ? formatMoney(p.price, 'NGN') : 'Review'}
                      </td>
                      <td className="py-3 px-4 text-right tabular-nums text-[#F5F3EE]">
                        {p.stockQuantity}
                      </td>
                      <td className="py-3 px-4 text-[#ABA8A0]">
                        {p.archived
                          ? 'Archived'
                          : p.published
                            ? `Published · ${availabilityLabel(p.availability)}`
                            : `Draft${p.images.length === 0 ? ' (No photo)' : ''}`}
                      </td>
                      <td className="py-3 px-4 text-right space-x-3 whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => openEditProduct(p)}
                          className="text-[#D4AF37] hover:text-[#E8CF87] cursor-pointer"
                        >
                          Edit
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteProduct(p.id)}
                          className="text-[#E88B8B] hover:text-red-300 cursor-pointer"
                        >
                          Delete
                        </button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>

          {totalPages > 1 && (
            <div className="flex items-center justify-between text-xs text-[#ABA8A0]">
              <span>
                Page {safePage} of {totalPages} ({filteredProducts.length} watches)
              </span>
              <div className="flex gap-2">
                <button
                  type="button"
                  disabled={safePage <= 1}
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                  className="h-8 px-3 border border-white/15 disabled:opacity-40 cursor-pointer"
                >
                  Previous
                </button>
                <button
                  type="button"
                  disabled={safePage >= totalPages}
                  onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                  className="h-8 px-3 border border-white/15 disabled:opacity-40 cursor-pointer"
                >
                  Next
                </button>
              </div>
            </div>
          )}
        </div>
      ) : (
        <div className="space-y-6">
          <form
            onSubmit={handleAddBrand}
            className="p-5 border border-white/10 bg-[#0B0C10] grid grid-cols-1 sm:grid-cols-4 gap-3 items-end"
          >
            <div>
              <label className="block text-[10px] uppercase tracking-[0.12em] text-[#8E8C85] mb-1">
                Brand Name
              </label>
              <input
                type="text"
                required
                value={brandName}
                onChange={(e) => setBrandName(e.target.value)}
                className="w-full h-10 px-3 bg-[#12141A] border border-white/12 text-xs text-[#F5F3EE]"
              />
            </div>
            <div>
              <label className="block text-[10px] uppercase tracking-[0.12em] text-[#8E8C85] mb-1">
                Origin
              </label>
              <input
                type="text"
                value={brandOrigin}
                onChange={(e) => setBrandOrigin(e.target.value)}
                className="w-full h-10 px-3 bg-[#12141A] border border-white/12 text-xs text-[#F5F3EE]"
              />
            </div>
            <div>
              <label className="block text-[10px] uppercase tracking-[0.12em] text-[#8E8C85] mb-1">
                Description
              </label>
              <input
                type="text"
                value={brandDesc}
                onChange={(e) => setBrandDesc(e.target.value)}
                className="w-full h-10 px-3 bg-[#12141A] border border-white/12 text-xs text-[#F5F3EE]"
              />
            </div>
            <button
              type="submit"
              disabled={saving}
              className="h-10 bg-[#D4AF37] text-[#070709] text-xs font-semibold uppercase tracking-[0.12em] cursor-pointer"
            >
              Add Brand
            </button>
          </form>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {brands.map((b) => (
              <div
                key={b.id}
                className="p-4 border border-white/10 bg-[#0B0C10] flex items-start justify-between gap-3"
              >
                <div>
                  <p className="text-sm text-[#F5F3EE] font-medium">{b.name}</p>
                  <p className="text-[11px] text-[#8E8C85]">{b.origin}</p>
                </div>
                <button
                  type="button"
                  aria-label={`Delete ${b.name}`}
                  onClick={() => adminDeleteBrand(b.id).then(onRefresh)}
                  className="text-[#8E8C85] hover:text-[#E88B8B] cursor-pointer"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Product Editor Modal */}
      {editing && (
        <div
          onClick={() => setEditing(null)}
          className="fixed inset-0 z-[90] bg-black/85 flex items-center justify-center p-4"
        >
          <form
            onSubmit={handleSaveProduct}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-3xl max-h-[90vh] overflow-y-auto bg-[#0A0B0F] border border-white/15 p-6 space-y-5"
          >
            <div className="flex items-center justify-between pb-4 border-b border-white/10">
              <h3 className="font-display text-2xl text-[#F5F3EE]">
                {editing.id ? 'Edit Timepiece' : 'Add New Timepiece'}
              </h3>
              <button
                type="button"
                onClick={() => setEditing(null)}
                className="text-[#8E8C85] hover:text-[#F5F3EE] cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
              <div>
                <label className="block text-[10px] uppercase tracking-[0.12em] text-[#8E8C85] mb-1">
                  Brand Category
                </label>
                <select
                  value={editing.brandId}
                  onChange={(e) => {
                    const b = brands.find((x) => x.id === e.target.value);
                    setEditing({
                      ...editing,
                      brandId: e.target.value,
                      brandName: b?.name || e.target.value,
                    });
                  }}
                  className="w-full h-10 px-3 bg-[#12141A] border border-white/12 text-[#F5F3EE]"
                >
                  <option value="mvwc-studio">MVWC Studio Preview</option>
                  {brands.map((b) => (
                    <option key={b.id} value={b.id}>
                      {b.name}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-[10px] uppercase tracking-[0.12em] text-[#8E8C85] mb-1">
                  Product Name *
                </label>
                <input
                  required
                  value={editing.name}
                  onChange={(e) => setEditing({ ...editing, name: e.target.value })}
                  className="w-full h-10 px-3 bg-[#12141A] border border-white/12 text-[#F5F3EE]"
                />
              </div>
              <div>
                <label className="block text-[10px] uppercase tracking-[0.12em] text-[#8E8C85] mb-1">
                  Model
                </label>
                <input
                  value={editing.model}
                  onChange={(e) => setEditing({ ...editing, model: e.target.value })}
                  className="w-full h-10 px-3 bg-[#12141A] border border-white/12 text-[#F5F3EE]"
                />
              </div>
              <div>
                <label className="block text-[10px] uppercase tracking-[0.12em] text-[#8E8C85] mb-1">
                  Reference Number
                </label>
                <input
                  value={editing.referenceNumber}
                  onChange={(e) => setEditing({ ...editing, referenceNumber: e.target.value })}
                  className="w-full h-10 px-3 bg-[#12141A] border border-white/12 text-[#F5F3EE]"
                />
              </div>
              <div>
                <label className="block text-[10px] uppercase tracking-[0.12em] text-[#8E8C85] mb-1">
                  Collection Name
                </label>
                <input
                  value={editing.collectionName || ''}
                  onChange={(e) => setEditing({ ...editing, collectionName: e.target.value })}
                  placeholder="e.g. Submariner, PRX, G-Shock"
                  className="w-full h-10 px-3 bg-[#12141A] border border-white/12 text-[#F5F3EE]"
                />
              </div>
              <div>
                <label className="block text-[10px] uppercase tracking-[0.12em] text-[#8E8C85] mb-1">
                  Dial Colour
                </label>
                <input
                  value={editing.dialColor || ''}
                  onChange={(e) => setEditing({ ...editing, dialColor: e.target.value })}
                  placeholder="e.g. Black, Blue, Champagne"
                  className="w-full h-10 px-3 bg-[#12141A] border border-white/12 text-[#F5F3EE]"
                />
              </div>
              <div>
                <label className="block text-[10px] uppercase tracking-[0.12em] text-[#8E8C85] mb-1">
                  Price (₦ NGN)
                </label>
                <input
                  type="number"
                  min="0"
                  step="1"
                  value={editing.price}
                  onChange={(e) => setEditing({ ...editing, price: Number(e.target.value) })}
                  placeholder="e.g. 85000"
                  className="w-full h-10 px-3 bg-[#12141A] border border-white/12 text-[#F5F3EE] tabular-nums"
                />
              </div>
              <div>
                <label className="block text-[10px] uppercase tracking-[0.12em] text-[#8E8C85] mb-1">
                  Price Approval Status
                </label>
                <select
                  value={editing.priceVerificationStatus || 'approved'}
                  onChange={(e) =>
                    setEditing({
                      ...editing,
                      priceVerificationStatus: e.target.value as PriceVerificationStatus,
                    })
                  }
                  className="w-full h-10 px-3 bg-[#12141A] border border-white/12 text-[#F5F3EE]"
                >
                  <option value="approved">Approved Selling Price (₦)</option>
                  <option value="draft_pending_approval">Draft — Needs Approval</option>
                  <option value="missing_price">Missing Price</option>
                  <option value="rejected">Rejected</option>
                </select>
              </div>
              <div>
                <label className="block text-[10px] uppercase tracking-[0.12em] text-[#8E8C85] mb-1">
                  Stock Quantity
                </label>
                <input
                  type="number"
                  min="0"
                  value={editing.stockQuantity}
                  onChange={(e) =>
                    setEditing({ ...editing, stockQuantity: Number(e.target.value) })
                  }
                  className="w-full h-10 px-3 bg-[#12141A] border border-white/12 text-[#F5F3EE] tabular-nums"
                />
              </div>
              <div>
                <label className="block text-[10px] uppercase tracking-[0.12em] text-[#8E8C85] mb-1">
                  Availability
                </label>
                <select
                  value={editing.availability}
                  onChange={(e) =>
                    setEditing({ ...editing, availability: e.target.value as ProductAvailability })
                  }
                  className="w-full h-10 px-3 bg-[#12141A] border border-white/12 text-[#F5F3EE]"
                >
                  <option value="in_stock">Available</option>
                  <option value="low_stock">Limited Availability</option>
                  <option value="by_request">Available Upon Request</option>
                  <option value="reserved">Reserved</option>
                  <option value="out_of_stock">Sold Out</option>
                </select>
              </div>
              <div>
                <label className="block text-[10px] uppercase tracking-[0.12em] text-[#8E8C85] mb-1">
                  Case Material
                </label>
                <input
                  value={editing.caseMaterial}
                  onChange={(e) => setEditing({ ...editing, caseMaterial: e.target.value })}
                  className="w-full h-10 px-3 bg-[#12141A] border border-white/12 text-[#F5F3EE]"
                />
              </div>
              <div>
                <label className="block text-[10px] uppercase tracking-[0.12em] text-[#8E8C85] mb-1">
                  Case Diameter
                </label>
                <input
                  value={editing.caseDiameter}
                  onChange={(e) => setEditing({ ...editing, caseDiameter: e.target.value })}
                  placeholder="40 mm"
                  className="w-full h-10 px-3 bg-[#12141A] border border-white/12 text-[#F5F3EE]"
                />
              </div>
              <div>
                <label className="block text-[10px] uppercase tracking-[0.12em] text-[#8E8C85] mb-1">
                  Movement Type
                </label>
                <input
                  value={editing.movementType}
                  onChange={(e) => setEditing({ ...editing, movementType: e.target.value })}
                  className="w-full h-10 px-3 bg-[#12141A] border border-white/12 text-[#F5F3EE]"
                />
              </div>
              <div>
                <label className="block text-[10px] uppercase tracking-[0.12em] text-[#8E8C85] mb-1">
                  Condition
                </label>
                <select
                  value={editing.condition}
                  onChange={(e) =>
                    setEditing({ ...editing, condition: e.target.value as WatchCondition })
                  }
                  className="w-full h-10 px-3 bg-[#12141A] border border-white/12 text-[#F5F3EE]"
                >
                  {(['New', 'Unworn', 'Pre-Owned', 'Exhibition'] as WatchCondition[]).map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </div>
              <div className="sm:col-span-2">
                <label className="block text-[10px] uppercase tracking-[0.12em] text-[#8E8C85] mb-1">
                  Description
                </label>
                <textarea
                  rows={3}
                  value={editing.description}
                  onChange={(e) => setEditing({ ...editing, description: e.target.value })}
                  className="w-full p-3 bg-[#12141A] border border-white/12 text-[#F5F3EE]"
                />
              </div>
            </div>

            {/* Categories */}
            <div>
              <p className="text-[10px] uppercase tracking-[0.12em] text-[#8E8C85] mb-2">
                Collections (max 8)
              </p>
              <div className="flex flex-wrap gap-2">
                {categories.map((c) => {
                  const selected = editing.categoryIds.includes(c.id);
                  return (
                    <button
                      key={c.id}
                      type="button"
                      onClick={() => {
                        setEditing({
                          ...editing,
                          categoryIds: selected
                            ? editing.categoryIds.filter((id) => id !== c.id)
                            : [...editing.categoryIds, c.id].slice(0, 8),
                        });
                      }}
                      className={`px-2.5 py-1 text-[11px] border cursor-pointer ${
                        selected
                          ? 'border-[#D4AF37] bg-[#D4AF37]/15 text-[#E8CF87]'
                          : 'border-white/12 text-[#8E8C85]'
                      }`}
                    >
                      {c.name}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Colors */}
            <div>
              <p className="text-[10px] uppercase tracking-[0.12em] text-[#8E8C85] mb-2">
                Available Colours / Finishes
              </p>
              <div className="flex gap-2 mb-2">
                <input
                  value={colorDraft}
                  onChange={(e) => setColorDraft(e.target.value)}
                  placeholder="e.g. Black Dial / Steel"
                  className="flex-1 h-9 px-3 bg-[#12141A] border border-white/12 text-xs text-[#F5F3EE]"
                />
                <button
                  type="button"
                  onClick={() => {
                    if (!colorDraft.trim()) return;
                    setEditing({
                      ...editing,
                      availableColors: [...editing.availableColors, colorDraft.trim()].slice(0, 10),
                    });
                    setColorDraft('');
                  }}
                  className="h-9 px-3 border border-white/20 text-xs text-[#F5F3EE] cursor-pointer"
                >
                  Add
                </button>
              </div>
              <div className="flex flex-wrap gap-2">
                {editing.availableColors.map((col, idx) => (
                  <button
                    key={col + idx}
                    type="button"
                    onClick={() =>
                      setEditing({
                        ...editing,
                        availableColors: editing.availableColors.filter((_, i) => i !== idx),
                      })
                    }
                    className="px-2.5 py-1 text-[11px] bg-white/8 text-[#F5F3EE] hover:bg-red-900/40 cursor-pointer"
                  >
                    {col} ×
                  </button>
                ))}
              </div>
            </div>

            {/* Photos Upload / URL */}
            <div className="space-y-3 pt-3 border-t border-white/10">
              <p className="text-[10px] uppercase tracking-[0.12em] text-[#8E8C85]">
                Product Photography ({editing.images.length}/10)
              </p>
              <div className="flex flex-wrap gap-2">
                <select
                  value={imageViewDraft}
                  onChange={(e) => setImageViewDraft(e.target.value as ProductImage['view'])}
                  className="h-9 px-2.5 bg-[#12141A] border border-white/12 text-xs text-[#F5F3EE]"
                >
                  <option value="front">Front</option>
                  <option value="side">Side</option>
                  <option value="rear">Rear</option>
                  <option value="detail">Detail</option>
                  <option value="bracelet">Bracelet</option>
                </select>

                <label className="h-9 px-3.5 border border-[#D4AF37]/45 text-xs text-[#E8CF87] flex items-center gap-1.5 cursor-pointer hover:bg-[#D4AF37]/10">
                  {uploading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Upload className="w-3.5 h-3.5" />}
                  Upload File
                  <input
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    className="hidden"
                    onChange={(e) => handleFileUpload(e.target.files?.[0])}
                  />
                </label>

                <input
                  value={imageUrlDraft}
                  onChange={(e) => setImageUrlDraft(e.target.value)}
                  placeholder="Or paste verified https:// image URL"
                  className="flex-1 min-w-[180px] h-9 px-3 bg-[#12141A] border border-white/12 text-xs text-[#F5F3EE]"
                />
                <button
                  type="button"
                  onClick={() => {
                    if (!imageUrlDraft.trim()) return;
                    setEditing({
                      ...editing,
                      images: [
                        ...editing.images,
                        {
                          url: imageUrlDraft.trim(),
                          label: `${imageViewDraft.toUpperCase()} view`,
                          view: imageViewDraft,
                        },
                      ].slice(0, 10),
                    });
                    setImageUrlDraft('');
                  }}
                  className="h-9 px-3 border border-white/20 text-xs text-[#F5F3EE] cursor-pointer"
                >
                  Add URL
                </button>
              </div>

              <div className="grid grid-cols-3 sm:grid-cols-5 gap-2">
                {editing.images.map((img, idx) => (
                  <div key={img.url + idx} className="relative border border-white/10">
                    <SafeImage src={img.url} alt={img.label} className="w-full h-20 object-cover" />
                    <button
                      type="button"
                      onClick={() =>
                        setEditing({
                          ...editing,
                          images: editing.images.filter((_, i) => i !== idx),
                        })
                      }
                      className="absolute top-1 right-1 w-5 h-5 bg-black/80 text-white text-xs cursor-pointer"
                    >
                      ×
                    </button>
                  </div>
                ))}
              </div>
            </div>

            {/* Publish Toggles */}
            <div className="flex flex-wrap gap-5 pt-3 border-t border-white/10 text-xs text-[#F5F3EE]">
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={editing.published}
                  onChange={(e) => setEditing({ ...editing, published: e.target.checked })}
                  className="accent-[#D4AF37]"
                />
                Published on Storefront
              </label>
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={editing.featured}
                  onChange={(e) => setEditing({ ...editing, featured: e.target.checked })}
                  className="accent-[#D4AF37]"
                />
                Featured on Homepage
              </label>
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={editing.archived}
                  onChange={(e) => setEditing({ ...editing, archived: e.target.checked })}
                  className="accent-[#D4AF37]"
                />
                Archived
              </label>
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={editing.isStudioPreview}
                  onChange={(e) => setEditing({ ...editing, isStudioPreview: e.target.checked })}
                  className="accent-[#D4AF37]"
                />
                Studio Preview Item
              </label>
            </div>

            <div className="flex justify-end gap-3 pt-4 border-t border-white/10">
              <button
                type="button"
                onClick={() => setEditing(null)}
                className="h-10 px-5 border border-white/15 text-xs uppercase tracking-[0.12em] text-[#ABA8A0] cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={saving}
                className="h-10 px-6 bg-[#D4AF37] text-[#070709] text-xs font-semibold uppercase tracking-[0.14em] flex items-center gap-2 cursor-pointer"
              >
                {saving && <Loader2 className="w-4 h-4 animate-spin" />}
                Save Watch
              </button>
            </div>
          </form>
        </div>
      )}
      {/* CSV Bulk Import Modal */}
      {csvOpen && (
        <div
          onClick={() => setCsvOpen(false)}
          className="fixed inset-0 z-[90] bg-black/85 flex items-center justify-center p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-2xl max-h-[85vh] overflow-y-auto bg-[#0A0B0F] border border-white/15 p-6 space-y-5"
          >
            <div className="flex items-center justify-between pb-3 border-b border-white/10">
              <h3 className="font-display text-2xl text-[#F5F3EE]">CSV Bulk Import (Draft Only)</h3>
              <button
                type="button"
                onClick={() => setCsvOpen(false)}
                className="text-[#8E8C85] hover:text-[#F5F3EE] cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <p className="text-xs text-[#ABA8A0] leading-relaxed">
              Upload a CSV with columns such as <code>brand, collection, name, reference, price, diameter, material, dial, movement</code>.
              Duplicate brand + reference combinations are automatically skipped. Imported items are
              always saved as <strong>unpublished drafts</strong> until photos and prices are verified.
            </p>
            <label className="inline-flex items-center gap-2 h-10 px-4 border border-[#D4AF37]/45 text-xs text-[#E8CF87] cursor-pointer hover:bg-[#D4AF37]/10">
              <Upload className="w-4 h-4" />
              Select CSV File
              <input
                type="file"
                accept=".csv,text/csv"
                className="hidden"
                onChange={(e) => handleCsvFile(e.target.files?.[0])}
              />
            </label>

            {csvRows.length > 0 && (
              <div className="space-y-3">
                <p className="text-xs text-[#E8CF87]">
                  Preview: {csvRows.filter((r) => !r.isDuplicate).length} new rows ·{' '}
                  {csvRows.filter((r) => r.isDuplicate).length} duplicates skipped
                </p>
                <div className="max-h-60 overflow-y-auto border border-white/10 divide-y divide-white/8 text-xs">
                  {csvRows.map((r, i) => (
                    <div key={`${r.name}-${i}`} className="p-2.5 flex justify-between gap-3">
                      <span className={r.isDuplicate ? 'text-[#6E6D68] line-through' : 'text-[#F5F3EE]'}>
                        {r.brandName} — {r.name} ({r.referenceNumber || 'No ref'})
                      </span>
                      <span className="text-[11px] text-[#8E8C85]">
                        {r.isDuplicate ? 'Duplicate skipped' : priceStatusLabel(r.price > 0 ? 'draft_pending_approval' : 'missing_price')}
                      </span>
                    </div>
                  ))}
                </div>
                <div className="flex justify-end gap-3 pt-2">
                  <button
                    type="button"
                    onClick={() => setCsvOpen(false)}
                    className="h-10 px-4 border border-white/15 text-xs text-[#ABA8A0] cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    disabled={csvImporting || csvRows.filter((r) => !r.isDuplicate).length === 0}
                    onClick={handleConfirmCsvImport}
                    className="h-10 px-5 bg-[#D4AF37] text-[#070709] text-xs font-semibold uppercase tracking-[0.12em] flex items-center gap-2 cursor-pointer disabled:opacity-50"
                  >
                    {csvImporting && <Loader2 className="w-4 h-4 animate-spin" />}
                    Import Drafts
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
