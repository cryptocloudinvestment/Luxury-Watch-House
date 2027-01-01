import { useMemo, useState } from 'react';
import { ArrowRight, Search } from 'lucide-react';
import type { BrandRecord, ProductRecord } from '../../shared/types';
import { BRAND_GALLERIES, getBrandCoverImage } from '../data/brandGalleries';
import { getBrandPriceSummary } from '../data/full400Catalog';
import { formatNaira } from '../lib/format';
import { SafeImage } from './SafeImage';

interface BrandsViewProps {
  brands: BrandRecord[];
  products: ProductRecord[];
  onSelectBrand: (brand: BrandRecord) => void;
}

export function BrandsView({
  brands,
  products,
  onSelectBrand,
}: BrandsViewProps) {
  const [search, setSearch] = useState('');
  const [originFilter, setOriginFilter] = useState('all');

  const activeBrands = useMemo(
    () => brands.filter((b) => products.some((p) => p.brandId === b.id)),
    [brands, products],
  );

  const origins = useMemo(() => {
    const set = new Set<string>();
    activeBrands.forEach((b) => {
      if (b.origin) set.add(b.origin);
    });
    return ['all', ...Array.from(set).sort()];
  }, [activeBrands]);

  const totalPhotos = useMemo(
    () => activeBrands.reduce((sum, b) => sum + (BRAND_GALLERIES[b.slug]?.length || 0), 0),
    [activeBrands],
  );

  const totalPriced = useMemo(
    () => products.filter((p) => p.price > 0 && activeBrands.some((b) => b.id === p.brandId)).length,
    [activeBrands, products],
  );

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return activeBrands.filter((b) => {
      if (originFilter !== 'all' && b.origin !== originFilter) return false;
      if (
        q &&
        !`${b.name} ${b.origin} ${b.description} ${(b.collections || []).join(' ')}`
          .toLowerCase()
          .includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [activeBrands, search, originFilter]);

  return (
    <div className="min-h-screen bg-[#070709] pt-[96px] pb-24">
      <div className="max-w-[1320px] mx-auto px-5 sm:px-8">
        <div className="pb-10 border-b border-white/10">
          <p className="text-xs tracking-[0.22em] text-[#D4AF37] uppercase mb-2">
            {activeBrands.length} Watch Houses · {totalPriced} Curated Watches · {totalPhotos} Reference Photos
          </p>
          <h1 className="font-display text-4xl sm:text-5xl font-medium text-[#F5F3EE]">
            Shop by Watch Brand
          </h1>
          <p className="mt-4 text-sm text-[#ABA8A0] max-w-2xl leading-relaxed">
            Explore our curated international watch house directory featuring real wristwatch
            photography and transparent Nigerian Naira (₦) pricing by Luxury Watch House.
          </p>
        </div>

        {/* Search & Origin Filter */}
        <div className="py-6 flex flex-col sm:flex-row gap-3 items-stretch sm:items-center justify-between border-b border-white/8">
          <div className="relative max-w-md w-full">
            <Search className="w-4 h-4 text-[#8E8C85] absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search brand, origin, or collection (e.g. Submariner, PRX)..."
              className="w-full h-11 pl-10 pr-4 bg-[#0F1014] border border-white/12 text-sm text-[#F5F3EE] placeholder:text-[#6E6D68] focus:outline-none focus:border-[#D4AF37]/60"
            />
          </div>

          <select
            value={originFilter}
            onChange={(e) => setOriginFilter(e.target.value)}
            className="h-11 px-3.5 bg-[#0F1014] border border-white/12 text-xs text-[#F5F3EE]"
          >
            {origins.map((origin) => (
              <option key={origin} value={origin}>
                {origin === 'all' ? 'All Origins' : origin}
              </option>
            ))}
          </select>
        </div>

        {/* Brand Grid with Real Photos */}
        <div className="mt-10 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 border-t border-l border-white/8">
          {filtered.map((brand) => {
            const gallery = BRAND_GALLERIES[brand.slug] || [];
            const cover = getBrandCoverImage(brand.slug);
            const priceInfo = getBrandPriceSummary(products, brand.id);
            const collectionPreview = (brand.collections || []).slice(0, 3).join(' · ');
            return (
              <button
                key={brand.id}
                type="button"
                onClick={() => onSelectBrand(brand)}
                className="group border-r border-b border-white/8 bg-[#0B0C10] hover:bg-[#121318] transition-colors text-left flex flex-col justify-between cursor-pointer overflow-hidden"
              >
                <div>
                  <div className="relative aspect-[16/10] w-full overflow-hidden bg-[#0E0F14]">
                    <SafeImage
                      src={cover?.url}
                      alt={`${brand.name} watch reference photograph`}
                      fallbackLabel={brand.name}
                      className="w-full h-full object-cover transition-transform duration-700 group-hover:scale-105 opacity-90 group-hover:opacity-100"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-[#0B0C10] via-[#0B0C10]/20 to-transparent" />
                    <div className="absolute top-3 right-3 px-2 py-1 bg-black/75 border border-white/15 text-[10px] font-mono-tabular text-[#E8CF87]">
                      {priceInfo.count > 0 ? `${priceInfo.count} models` : `${gallery.length} photos`}
                    </div>
                  </div>

                  <div className="p-6 pb-4">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[11px] tracking-[0.14em] uppercase text-[#8E8C85]">
                        {brand.origin}
                      </span>
                      <span className="text-[11px] font-mono-tabular text-[#D4AF37]">
                        {priceInfo.minPrice > 0 ? `From ${formatNaira(priceInfo.minPrice)}` : 'Gallery open'}
                      </span>
                    </div>
                    <h2 className="mt-2 font-display text-2xl sm:text-3xl text-[#F5F3EE] group-hover:text-[#D4AF37] transition-colors">
                      {brand.name}
                    </h2>
                    <p className="mt-2 text-xs text-[#9C9A93] leading-relaxed line-clamp-2">
                      {brand.description}
                    </p>
                    {priceInfo.minPrice > 0 && priceInfo.maxPrice > priceInfo.minPrice ? (
                      <p className="mt-2.5 text-[11px] font-mono-tabular text-[#ABA8A0] truncate">
                        {formatNaira(priceInfo.minPrice)} – {formatNaira(priceInfo.maxPrice)}
                      </p>
                    ) : collectionPreview ? (
                      <p className="mt-2.5 text-[11px] text-[#7E7C76] truncate">
                        {collectionPreview}
                      </p>
                    ) : null}
                  </div>
                </div>

                <div className="px-6 pb-6 pt-1">
                  <span className="text-[11px] tracking-[0.14em] uppercase text-[#ABA8A0] group-hover:text-[#E8CF87] flex items-center gap-1.5">
                    Explore {brand.name} Watches (₦)
                    <ArrowRight className="w-3.5 h-3.5" />
                  </span>
                </div>
              </button>
            );
          })}
        </div>

        {filtered.length === 0 && (
          <div className="mt-12 border border-white/10 bg-[#0B0C10] p-10 text-center">
            <p className="text-sm text-[#ABA8A0]">No watch brands matched your search.</p>
          </div>
        )}
      </div>
    </div>
  );
}
