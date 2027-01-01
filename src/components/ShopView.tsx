import { useEffect, useMemo, useState } from 'react';
import { Search, SlidersHorizontal, X } from 'lucide-react';
import type { BrandRecord, CategoryRecord, ProductRecord } from '../../shared/types';
import { AFFORDABLE_PRICE_RANGES, timestampToMs } from '../lib/format';
import { ProductCard } from './ProductCard';

interface ShopViewProps {
  products: ProductRecord[];
  brands: BrandRecord[];
  categories: CategoryRecord[];
  initialBrandId?: string;
  initialCategoryId?: string;
  initialSearch?: string;
  onSearchTracked: (query: string) => void;
  onViewProduct: (product: ProductRecord) => void;
  onAddToCart: (product: ProductRecord) => void;
}

type SortOption = 'featured' | 'newest' | 'price_asc' | 'price_desc';

export function ShopView({
  products,
  brands,
  categories,
  initialBrandId = '',
  initialCategoryId = '',
  initialSearch = '',
  onSearchTracked,
  onViewProduct,
  onAddToCart,
}: ShopViewProps) {
  const [searchQuery, setSearchQuery] = useState(initialSearch);
  const [brandId, setBrandId] = useState(initialBrandId);
  const [categoryId, setCategoryId] = useState(initialCategoryId);
  const [availabilityFilter, setAvailabilityFilter] = useState<string>('all');
  const [activePriceRangeId, setActivePriceRangeId] = useState('');
  const [minPrice, setMinPrice] = useState('');
  const [maxPrice, setMaxPrice] = useState('');
  const [sortBy, setSortBy] = useState<SortOption>('featured');
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [page, setPage] = useState(1);
  const PAGE_SIZE = 24;

  const activeBrands = useMemo(
    () => brands.filter((b) => products.some((p) => p.brandId === b.id)),
    [brands, products],
  );

  useEffect(() => setBrandId(initialBrandId), [initialBrandId]);
  useEffect(() => setCategoryId(initialCategoryId), [initialCategoryId]);
  useEffect(() => setSearchQuery(initialSearch), [initialSearch]);
  useEffect(() => setPage(1), [searchQuery, brandId, categoryId, availabilityFilter, minPrice, maxPrice, sortBy]);

  useEffect(() => {
    const trimmed = searchQuery.trim();
    if (trimmed.length < 2) return;
    const t = window.setTimeout(() => onSearchTracked(trimmed), 900);
    return () => window.clearTimeout(t);
  }, [searchQuery, onSearchTracked]);

  const activePriceRanges = AFFORDABLE_PRICE_RANGES;

  const selectPricePreset = (rangeId: string) => {
    if (activePriceRangeId === rangeId) {
      setActivePriceRangeId('');
      setMinPrice('');
      setMaxPrice('');
      return;
    }
    const bucket = activePriceRanges.find((r) => r.id === rangeId);
    if (!bucket) return;
    setActivePriceRangeId(rangeId);
    setMinPrice(bucket.min > 0 ? String(bucket.min) : '');
    setMaxPrice(bucket.max !== null ? String(bucket.max) : '');
  };

  const filtered = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const min = minPrice.trim() ? Number(minPrice) : null;
    const max = maxPrice.trim() ? Number(maxPrice) : null;

    const list = products.filter((p) => {
      if (brandId && p.brandId !== brandId) return false;
      if (categoryId && !(p.categoryIds || []).includes(categoryId)) return false;
      if (availabilityFilter !== 'all' && p.availability !== availabilityFilter) return false;

      if (q) {
        const hay = [
          p.brandName,
          p.name,
          p.model,
          p.collectionName || '',
          p.dialColor || '',
          p.referenceNumber,
          p.caseMaterial,
          p.movementType,
          p.description,
        ]
          .join(' ')
          .toLowerCase();
        if (!hay.includes(q)) return false;
      }

      if (min !== null && Number.isFinite(min) && p.price < min) return false;
      if (max !== null && Number.isFinite(max) && p.price > max) return false;

      return true;
    });

    return [...list].sort((a, b) => {
      if (sortBy === 'featured') {
        if (a.featured !== b.featured) return a.featured ? -1 : 1;
        return timestampToMs(b.createdAt) - timestampToMs(a.createdAt);
      }
      if (sortBy === 'newest') {
        return timestampToMs(b.createdAt) - timestampToMs(a.createdAt);
      }
      return sortBy === 'price_asc' ? a.price - b.price : b.price - a.price;
    });
  }, [products, searchQuery, brandId, categoryId, availabilityFilter, minPrice, maxPrice, sortBy]);

  const hasActiveFilters = Boolean(
    searchQuery || brandId || categoryId || availabilityFilter !== 'all' || minPrice || maxPrice,
  );

  const resetFilters = () => {
    setSearchQuery('');
    setBrandId('');
    setCategoryId('');
    setAvailabilityFilter('all');
    setActivePriceRangeId('');
    setMinPrice('');
    setMaxPrice('');
    setSortBy('featured');
  };

  const selectedBrandName = brandId ? brands.find((b) => b.id === brandId)?.name || brandId : '';
  const selectedCategoryName = categoryId
    ? categories.find((c) => c.id === categoryId)?.name || categoryId
    : '';

  return (
    <div className="min-h-screen bg-[#070709] pt-[96px] pb-24">
      <div className="max-w-[1320px] mx-auto px-5 sm:px-8">
        <div className="pb-10 border-b border-white/10">
          <p className="text-xs tracking-[0.22em] text-[#D4AF37] uppercase mb-2">
            Luxury Watch House · Signature Collection
          </p>
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
            <h1 className="font-display text-4xl sm:text-5xl font-medium text-[#F5F3EE]">
              {selectedBrandName
                ? selectedBrandName
                : selectedCategoryName
                  ? selectedCategoryName
                  : 'Curated Watch Collection'}
            </h1>
            <p className="text-xs text-[#8E8C85] tabular-nums">
              Showing {filtered.length} {filtered.length === 1 ? 'timepiece' : 'timepieces'}
            </p>
          </div>
        </div>

        {/* Toolbar */}
        <div className="py-6 flex flex-col lg:flex-row gap-3 items-stretch lg:items-center justify-between border-b border-white/8">
          <div className="relative flex-1 max-w-xl">
            <Search className="w-4 h-4 text-[#8E8C85] absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search gold, iced, diver, everyday, reference..."
              className="w-full h-11 pl-10 pr-9 bg-[#0F1014] border border-white/12 text-sm text-[#F5F3EE] placeholder:text-[#6E6D68] focus:outline-none focus:border-[#D4AF37]/60"
            />
            {searchQuery && (
              <button
                type="button"
                aria-label="Clear search"
                onClick={() => setSearchQuery('')}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-[#8E8C85] hover:text-[#F5F3EE] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={() => setFiltersOpen((prev) => !prev)}
              className="h-11 px-4 border border-white/15 bg-[#0F1014] text-xs tracking-[0.1em] uppercase text-[#F5F3EE] hover:border-[#D4AF37]/60 flex items-center gap-2 cursor-pointer"
            >
              <SlidersHorizontal className="w-3.5 h-3.5 text-[#D4AF37]" />
              Filters
            </button>

            <label className="sr-only" htmlFor="shop-sort-select">
              Sort watches
            </label>
            <select
              id="shop-sort-select"
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as SortOption)}
              className="h-11 px-3.5 bg-[#0F1014] border border-white/15 text-xs tracking-[0.06em] text-[#F5F3EE] focus:outline-none focus:border-[#D4AF37]/60 cursor-pointer"
            >
              <option value="featured">Sort: Featured</option>
              <option value="newest">Sort: Newest Arrivals</option>
              <option value="price_asc">Sort: Lowest Price (₦)</option>
              <option value="price_desc">Sort: Highest Price (₦)</option>
            </select>

            {hasActiveFilters && (
              <button
                type="button"
                onClick={resetFilters}
                className="h-11 px-3 text-xs text-[#D4AF37] hover:text-[#E8CF87] cursor-pointer"
              >
                Reset
              </button>
            )}
          </div>
        </div>

        {/* Naira Price Range Presets */}
        <div className="py-4 flex items-center gap-2 overflow-x-auto border-b border-white/8">
          <span className="text-[10px] tracking-[0.14em] uppercase text-[#8E8C85] shrink-0 mr-1">
            Price (₦):
          </span>
          {activePriceRanges.map((bucket) => (
            <button
              key={bucket.id}
              type="button"
              onClick={() => selectPricePreset(bucket.id)}
              className={`px-3 py-1.5 text-[11px] whitespace-nowrap shrink-0 border transition-colors cursor-pointer tabular-nums ${
                activePriceRangeId === bucket.id
                  ? 'border-[#D4AF37] bg-[#D4AF37]/14 text-[#E8CF87]'
                  : 'border-white/12 text-[#ABA8A0] hover:border-white/30 hover:text-[#F5F3EE]'
              }`}
            >
              {bucket.label}
            </button>
          ))}
        </div>

        {/* Filters */}
        {filtersOpen && (
          <div className="py-6 px-5 bg-[#0C0D11] border-b border-white/10 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
            <div>
              <label className="block text-[11px] tracking-[0.14em] uppercase text-[#8E8C85] mb-2">
                Brand
              </label>
              <select
                value={brandId}
                onChange={(e) => setBrandId(e.target.value)}
                className="w-full h-10 px-3 bg-[#12141A] border border-white/12 text-xs text-[#F5F3EE]"
              >
                <option value="">All Brands</option>
                {activeBrands.map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-[11px] tracking-[0.14em] uppercase text-[#8E8C85] mb-2">
                Collection
              </label>
              <select
                value={categoryId}
                onChange={(e) => setCategoryId(e.target.value)}
                className="w-full h-10 px-3 bg-[#12141A] border border-white/12 text-xs text-[#F5F3EE]"
              >
                <option value="">All Collections</option>
                {categories.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-[11px] tracking-[0.14em] uppercase text-[#8E8C85] mb-2">
                Availability
              </label>
              <select
                value={availabilityFilter}
                onChange={(e) => setAvailabilityFilter(e.target.value)}
                className="w-full h-10 px-3 bg-[#12141A] border border-white/12 text-xs text-[#F5F3EE]"
              >
                <option value="all">Any Status</option>
                <option value="in_stock">Available</option>
                <option value="low_stock">Limited Stock</option>
                <option value="by_request">Available on Order</option>
                <option value="reserved">Reserved</option>
                <option value="out_of_stock">Sold Out</option>
              </select>
            </div>

            <div>
              <label className="block text-[11px] tracking-[0.14em] uppercase text-[#8E8C85] mb-2">
                Min Price (₦)
              </label>
              <input
                type="number"
                min="0"
                step="5000"
                value={minPrice}
                onChange={(e) => setMinPrice(e.target.value)}
                placeholder="e.g. 40000"
                className="w-full h-10 px-3 bg-[#12141A] border border-white/12 text-xs text-[#F5F3EE] tabular-nums"
              />
            </div>

            <div>
              <label className="block text-[11px] tracking-[0.14em] uppercase text-[#8E8C85] mb-2">
                Max Price (₦)
              </label>
              <input
                type="number"
                min="0"
                step="5000"
                value={maxPrice}
                onChange={(e) => setMaxPrice(e.target.value)}
                placeholder="e.g. 500000"
                className="w-full h-10 px-3 bg-[#12141A] border border-white/12 text-xs text-[#F5F3EE] tabular-nums"
              />
            </div>
          </div>
        )}

        {filtered.length > 0 ? (() => {
          const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
          const safePage = Math.min(page, totalPages);
          const pageItems = filtered.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE);
          return (
            <>
              <div className="mt-10 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 sm:gap-7">
                {pageItems.map((product, idx) => (
                  <ProductCard
                    key={product.id}
                    product={product}
                    index={idx}
                    onViewDetails={onViewProduct}
                    onAddToCart={onAddToCart}
                  />
                ))}
              </div>
              {totalPages > 1 && (
                <div className="mt-12 flex flex-wrap items-center justify-between gap-4 border-t border-white/10 pt-6">
                  <p className="text-xs text-[#8E8C85] tabular-nums">
                    Page {safePage} of {totalPages} · Showing {(safePage - 1) * PAGE_SIZE + 1}–
                    {Math.min(safePage * PAGE_SIZE, filtered.length)} of {filtered.length} watches
                  </p>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      disabled={safePage <= 1}
                      onClick={() => {
                        setPage(Math.max(1, safePage - 1));
                        window.scrollTo({ top: 0, behavior: 'smooth' });
                      }}
                      className="h-10 px-4 border border-white/15 text-xs uppercase tracking-[0.12em] text-[#F5F3EE] hover:border-[#D4AF37] disabled:opacity-35 cursor-pointer disabled:cursor-not-allowed"
                    >
                      Previous
                    </button>
                    <button
                      type="button"
                      disabled={safePage >= totalPages}
                      onClick={() => {
                        setPage(Math.min(totalPages, safePage + 1));
                        window.scrollTo({ top: 0, behavior: 'smooth' });
                      }}
                      className="h-10 px-4 border border-white/15 text-xs uppercase tracking-[0.12em] text-[#F5F3EE] hover:border-[#D4AF37] disabled:opacity-35 cursor-pointer disabled:cursor-not-allowed"
                    >
                      Next
                    </button>
                  </div>
                </div>
              )}
            </>
          );
        })() : (
          <div className="mt-16 border border-white/10 bg-[#0D0E12] p-12 text-center">
            <p className="font-display text-3xl text-[#F5F3EE] mb-3">
              No matching timepieces found
            </p>
            <p className="text-sm text-[#ABA8A0] max-w-md mx-auto leading-relaxed">
              {selectedBrandName
                ? `No published watches are listed under ${selectedBrandName} right now. Explore our full Naira watch collection below.`
                : 'Try clearing your search or widening your Naira (₦) price range.'}
            </p>
            <button
              type="button"
              onClick={resetFilters}
              className="mt-6 h-11 px-6 bg-[#D4AF37] text-[#070709] text-xs font-semibold tracking-[0.14em] uppercase hover:bg-[#E8CF87] transition-colors cursor-pointer"
            >
              View All Watches
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
