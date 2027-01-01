import { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  ChevronLeft,
  ChevronRight,
  ExternalLink,
  Search,
  X,
  ZoomIn,
} from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import type { BrandRecord, ProductRecord } from '../../shared/types';
import { BRAND_GALLERIES } from '../data/brandGalleries';
import { safeUrl, timestampToMs } from '../lib/format';
import { ProductCard } from './ProductCard';
import { SafeImage } from './SafeImage';

interface BrandPageViewProps {
  brand: BrandRecord;
  products: ProductRecord[];
  onBackToBrands: () => void;
  onExploreAllWatches: () => void;
  onViewProduct: (product: ProductRecord) => void;
  onAddToCart: (product: ProductRecord) => void;
}

type SortOption = 'featured' | 'newest' | 'price_asc' | 'price_desc';

export function BrandPageView({
  brand,
  products,
  onBackToBrands,
  onExploreAllWatches,
  onViewProduct,
  onAddToCart,
}: BrandPageViewProps) {
  const [selectedCollection, setSelectedCollection] = useState('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [sortBy, setSortBy] = useState<SortOption>('featured');
  const [lightboxIdx, setLightboxIdx] = useState<number | null>(null);

  const gallery = BRAND_GALLERIES[brand.slug] || [];

  useEffect(() => {
    setSelectedCollection('all');
    setSearchQuery('');
    setLightboxIdx(null);
  }, [brand.slug]);

  useEffect(() => {
    if (lightboxIdx === null) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setLightboxIdx(null);
      if (e.key === 'ArrowRight') {
        setLightboxIdx((i) => (i === null ? null : (i + 1) % gallery.length));
      }
      if (e.key === 'ArrowLeft') {
        setLightboxIdx((i) =>
          i === null ? null : (i - 1 + gallery.length) % gallery.length,
        );
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [lightboxIdx, gallery.length]);

  const brandProducts = useMemo(
    () => products.filter((p) => p.brandId === brand.id),
    [products, brand.id],
  );

  const filtered = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const list = brandProducts.filter((p) => {
      if (
        selectedCollection !== 'all' &&
        (p.collectionName || '').trim().toLowerCase() !== selectedCollection.toLowerCase() &&
        !`${p.name} ${p.model}`.toLowerCase().includes(selectedCollection.toLowerCase())
      ) {
        return false;
      }
      if (q) {
        const hay = [
          p.name,
          p.model,
          p.collectionName || '',
          p.referenceNumber,
          p.dialColor || '',
          p.caseMaterial,
          p.movementType,
        ]
          .join(' ')
          .toLowerCase();
        if (!hay.includes(q)) return false;
      }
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
  }, [brandProducts, selectedCollection, searchQuery, sortBy]);

  const activePhoto = lightboxIdx !== null ? gallery[lightboxIdx] : null;

  return (
    <div className="min-h-screen bg-[#070709] pt-[96px] pb-24">
      <div className="max-w-[1320px] mx-auto px-5 sm:px-8">
        <button
          type="button"
          onClick={onBackToBrands}
          className="inline-flex items-center gap-2 text-xs tracking-[0.14em] uppercase text-[#ABA8A0] hover:text-[#D4AF37] transition-colors mb-8 cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" />
          All Watch Brands
        </button>

        {/* Brand Header */}
        <div className="pb-10 border-b border-white/10">
          <p className="text-xs tracking-[0.22em] text-[#D4AF37] uppercase mb-2.5">
            {brand.origin} · Nigerian Naira (₦)
          </p>
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
            <div>
              <h1 className="font-display text-4xl sm:text-6xl font-medium text-[#F5F3EE]">
                {brand.name}
              </h1>
              <p className="mt-4 text-sm sm:text-[15px] text-[#ABA8A0] max-w-2xl leading-relaxed">
                {brand.description}
              </p>
            </div>
            <p className="text-xs text-[#8E8C85] tabular-nums shrink-0">
              {brandProducts.length} priced {brandProducts.length === 1 ? 'watch' : 'watches'} ·{' '}
              {gallery.length} reference {gallery.length === 1 ? 'photo' : 'photos'}
            </p>
          </div>

          <p className="mt-5 text-[11px] text-[#7E7C76] leading-relaxed max-w-2xl">
            Showing {brand.name} Signature Collection listings curated by Luxury Watch House
            (owned by Mr. Victory). We operate independently in Nigeria and are not affiliated with
            or an authorised dealer for {brand.name}. Final finish and stock are confirmed before
            transfer.
          </p>
        </div>

        {/* Model / Collection Filter Strip */}
        {brandProducts.length > 0 && (
          <div className="py-6 border-b border-white/8">
            <p className="text-[11px] tracking-[0.16em] uppercase text-[#8E8C85] mb-3">
              {brand.name} Watch Models ({brandProducts.length})
            </p>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => setSelectedCollection('all')}
                className={`px-3.5 py-2 text-xs tracking-[0.06em] border transition-colors cursor-pointer ${
                  selectedCollection === 'all'
                    ? 'border-[#D4AF37] bg-[#D4AF37]/12 text-[#E8CF87]'
                    : 'border-white/12 text-[#ABA8A0] hover:border-white/30 hover:text-[#F5F3EE]'
                }`}
              >
                All Models
              </button>
              {brandProducts.map((p) => (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => setSelectedCollection(p.name)}
                  className={`px-3.5 py-2 text-xs tracking-[0.06em] border transition-colors cursor-pointer ${
                    selectedCollection.toLowerCase() === p.name.toLowerCase()
                      ? 'border-[#D4AF37] bg-[#D4AF37]/12 text-[#E8CF87]'
                      : 'border-white/12 text-[#ABA8A0] hover:border-white/30 hover:text-[#F5F3EE]'
                  }`}
                >
                  {p.name}
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Search & Sort when products exist */}
        {brandProducts.length > 0 && (
          <div className="py-6 flex flex-col sm:flex-row gap-3 items-stretch sm:items-center justify-between border-b border-white/8">
            <div className="relative max-w-md w-full">
              <Search className="w-4 h-4 text-[#8E8C85] absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder={`Search ${brand.name} models or references...`}
                className="w-full h-11 pl-10 pr-4 bg-[#0F1014] border border-white/12 text-sm text-[#F5F3EE] placeholder:text-[#6E6D68] focus:outline-none focus:border-[#D4AF37]/60"
              />
            </div>

            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as SortOption)}
              className="h-11 px-3.5 bg-[#0F1014] border border-white/15 text-xs text-[#F5F3EE] focus:outline-none focus:border-[#D4AF37]/60"
            >
              <option value="featured">Sort: Featured</option>
              <option value="newest">Sort: Newest Arrivals</option>
              <option value="price_asc">Sort: Lowest Price (₦)</option>
              <option value="price_desc">Sort: Highest Price (₦)</option>
            </select>
          </div>
        )}

        {/* Priced Watch Models Grid */}
        {filtered.length > 0 ? (
          <section className="py-10 border-b border-white/10">
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 sm:gap-7">
              {filtered.map((product, idx) => (
                <ProductCard
                  key={product.id}
                  product={product}
                  index={idx}
                  onViewDetails={onViewProduct}
                  onAddToCart={onAddToCart}
                />
              ))}
            </div>
          </section>
        ) : (
          <div className="mt-12 border border-white/10 bg-[#0B0C10] p-10 text-center">
            <p className="text-xs tracking-[0.22em] text-[#D4AF37] uppercase mb-2.5">
              {brand.name}
            </p>
            <h2 className="font-display text-2xl sm:text-3xl font-medium text-[#F5F3EE]">
              No matching models found
            </h2>
            <p className="mt-3 text-sm text-[#ABA8A0] max-w-lg mx-auto leading-relaxed">
              Clear your filter to view all {brand.name} models priced in Nigerian Naira (₦).
            </p>
            <div className="mt-7 flex flex-col sm:flex-row items-center justify-center gap-3">
              {selectedCollection !== 'all' || searchQuery ? (
                <button
                  type="button"
                  onClick={() => {
                    setSelectedCollection('all');
                    setSearchQuery('');
                  }}
                  className="h-11 px-6 bg-[#D4AF37] text-[#070709] text-xs font-semibold tracking-[0.14em] uppercase hover:bg-[#E8CF87] cursor-pointer"
                >
                  Show All {brand.name} Models
                </button>
              ) : (
                <button
                  type="button"
                  onClick={onExploreAllWatches}
                  className="h-11 px-7 bg-[#D4AF37] text-[#070709] text-xs font-semibold tracking-[0.14em] uppercase hover:bg-[#E8CF87] transition-colors cursor-pointer"
                >
                  Shop All Watches (₦)
                </button>
              )}
            </div>
          </div>
        )}

        {/* Real Watch Reference Gallery */}
        {gallery.length > 0 && (
          <section className="py-12">
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3 mb-7">
              <div>
                <p className="text-[11px] tracking-[0.2em] text-[#D4AF37] uppercase mb-1.5">
                  Reference Photography Archive
                </p>
                <h2 className="font-display text-3xl sm:text-4xl font-medium text-[#F5F3EE]">
                  {brand.name} Gallery
                </h2>
              </div>
              <p className="text-xs text-[#8E8C85] max-w-md">
                Click any photograph to zoom. Freely licensed Wikimedia Commons imagery with source
                credits shown for horological reference.
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
              {gallery.map((photo, idx) => (
                <motion.button
                  key={photo.url}
                  type="button"
                  initial={{ opacity: 0, y: 14 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true, amount: 0.12 }}
                  transition={{ duration: 0.45, delay: idx * 0.04 }}
                  onClick={() => setLightboxIdx(idx)}
                  className="group border border-white/10 hover:border-[#D4AF37]/45 bg-[#0B0C10] overflow-hidden text-left cursor-pointer transition-colors"
                >
                  <div className="relative aspect-[4/3] w-full overflow-hidden bg-[#101116]">
                    <SafeImage
                      src={photo.url}
                      alt={photo.title}
                      fallbackLabel={brand.name}
                      className="w-full h-full object-cover transition-transform duration-700 group-hover:scale-105"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-transparent to-transparent opacity-0 group-hover:opacity-100 transition-opacity flex items-end justify-end p-3">
                      <span className="inline-flex items-center gap-1.5 px-2.5 py-1 bg-black/80 border border-white/20 text-[10px] uppercase tracking-[0.12em] text-[#E8CF87]">
                        <ZoomIn className="w-3.5 h-3.5" />
                        Inspect
                      </span>
                    </div>
                  </div>
                  <div className="p-4">
                    <p className="text-xs sm:text-[13px] text-[#F5F3EE] line-clamp-1 font-medium group-hover:text-[#E8CF87] transition-colors">
                      {photo.title}
                    </p>
                    <p className="mt-1 text-[10px] text-[#7E7C76] truncate">
                      {photo.license} · {photo.author}
                    </p>
                  </div>
                </motion.button>
              ))}
            </div>
          </section>
        )}
      </div>

      {/* Lightbox Modal */}
      <AnimatePresence>
        {activePhoto && lightboxIdx !== null && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setLightboxIdx(null)}
            className="fixed inset-0 z-[95] bg-black/95 flex items-center justify-center p-4 sm:p-8"
          >
            <button
              type="button"
              aria-label="Close gallery"
              onClick={() => setLightboxIdx(null)}
              className="absolute top-5 right-5 w-11 h-11 flex items-center justify-center border border-white/20 text-[#F5F3EE] hover:border-[#D4AF37] cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>

            {gallery.length > 1 && (
              <>
                <button
                  type="button"
                  aria-label="Previous photo"
                  onClick={(e) => {
                    e.stopPropagation();
                    setLightboxIdx((lightboxIdx - 1 + gallery.length) % gallery.length);
                  }}
                  className="absolute left-3 sm:left-6 top-1/2 -translate-y-1/2 w-11 h-11 flex items-center justify-center border border-white/20 bg-black/70 text-[#F5F3EE] hover:border-[#D4AF37] cursor-pointer"
                >
                  <ChevronLeft className="w-5 h-5" />
                </button>
                <button
                  type="button"
                  aria-label="Next photo"
                  onClick={(e) => {
                    e.stopPropagation();
                    setLightboxIdx((lightboxIdx + 1) % gallery.length);
                  }}
                  className="absolute right-3 sm:right-6 top-1/2 -translate-y-1/2 w-11 h-11 flex items-center justify-center border border-white/20 bg-black/70 text-[#F5F3EE] hover:border-[#D4AF37] cursor-pointer"
                >
                  <ChevronRight className="w-5 h-5" />
                </button>
              </>
            )}

            <div
              onClick={(e) => e.stopPropagation()}
              className="max-w-4xl w-full bg-[#0A0B0F] border border-white/15 overflow-hidden"
            >
              <img
                src={activePhoto.url}
                alt={activePhoto.title}
                className="w-full max-h-[70vh] object-contain bg-black"
              />
              <div className="p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-t border-white/10">
                <div>
                  <p className="text-sm text-[#F5F3EE] font-medium">{activePhoto.title}</p>
                  <p className="text-[11px] text-[#8E8C85] mt-0.5">
                    {brand.name} · Photo by {activePhoto.author} ({activePhoto.license})
                  </p>
                </div>
                {safeUrl(activePhoto.sourceUrl) && (
                  <a
                    href={safeUrl(activePhoto.sourceUrl)}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 text-xs text-[#D4AF37] hover:text-[#E8CF87] shrink-0"
                  >
                    Wikimedia Source
                    <ExternalLink className="w-3.5 h-3.5" />
                  </a>
                )}
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
