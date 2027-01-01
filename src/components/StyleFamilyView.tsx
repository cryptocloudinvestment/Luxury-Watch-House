import { useEffect, useMemo, useState } from 'react';
import { ArrowLeft, ArrowRight, Film, Layers, Play, ShieldCheck, Truck } from 'lucide-react';
import { motion } from 'motion/react';
import type { ProductRecord } from '../../shared/types';
import {
  getFamilyPriceStats,
  getFamilyProducts,
  getFamilyVideos,
  type StyleFamily,
} from '../data/ownerStyleFamilies';
import { formatNaira } from '../lib/format';
import { ProductCard } from './ProductCard';
import { SafeImage } from './SafeImage';

interface StyleFamilyViewProps {
  family: StyleFamily;
  allProducts: ProductRecord[];
  onBack: () => void;
  onViewProduct: (product: ProductRecord) => void;
  onAddToCart: (product: ProductRecord) => void;
  onOpenOtherFamily: (familyId: string) => void;
  otherFamilies: StyleFamily[];
}

export function StyleFamilyView({
  family,
  allProducts,
  onBack,
  onViewProduct,
  onAddToCart,
  onOpenOtherFamily,
  otherFamilies,
}: StyleFamilyViewProps) {
  const familyProducts = useMemo(
    () => getFamilyProducts(family, allProducts),
    [family, allProducts],
  );
  const familyVideos = useMemo(() => getFamilyVideos(family), [family]);
  const priceStats = useMemo(
    () => getFamilyPriceStats(family, allProducts),
    [family, allProducts],
  );

  const [selectedVideoIndex, setSelectedVideoIndex] = useState(0);
  const [failedVideoIds, setFailedVideoIds] = useState<Record<string, boolean>>({});

  useEffect(() => {
    setSelectedVideoIndex(0);
  }, [family.id]);

  const activeVideo = familyVideos[selectedVideoIndex] ?? familyVideos[0] ?? null;
  const activeVideoProduct = activeVideo
    ? familyProducts.find((p) => p.id === activeVideo.productId) ||
      allProducts.find((p) => p.id === activeVideo.productId) ||
      null
    : null;

  const totalColourOptions = useMemo(() => {
    const unique = new Set<string>();
    for (const p of familyProducts) {
      for (const c of p.availableColors || []) {
        unique.add(c);
      }
    }
    return unique.size;
  }, [familyProducts]);

  return (
    <div className="min-h-screen bg-[#070709] text-[#F5F3EE] pt-24 pb-24">
      <div className="max-w-[1320px] mx-auto px-5 sm:px-8">
        {/* Back button */}
        <button
          type="button"
          onClick={onBack}
          className="inline-flex items-center gap-2 text-xs tracking-[0.14em] uppercase text-[#ABA8A0] hover:text-[#E8CF87] transition-colors cursor-pointer mb-8"
        >
          <ArrowLeft className="w-4 h-4" />
          Back to Ready Stock Styles
        </button>

        {/* Family Header */}
        <div className="border-b border-white/10 pb-8 mb-10 flex flex-col lg:flex-row lg:items-end justify-between gap-6">
          <div className="max-w-3xl">
            <div className="flex flex-wrap items-center gap-2.5 text-[11px] tracking-[0.18em] uppercase text-[#D4AF37] mb-3">
              <span className="inline-flex items-center gap-1.5">
                <Layers className="w-3.5 h-3.5" />
                Style Family Dashboard
              </span>
              {familyVideos.length > 0 && (
                <>
                  <span className="text-white/25">·</span>
                  <span className="inline-flex items-center gap-1.5 text-[#E8CF87]">
                    <Film className="w-3.5 h-3.5" />
                    {familyVideos.length} Live {familyVideos.length === 1 ? 'Video' : 'Videos'} Included
                  </span>
                </>
              )}
              <span className="text-white/25">·</span>
              <span>
                {familyProducts.length} {familyProducts.length === 1 ? 'Edition' : 'Matching Editions'}
              </span>
            </div>

            <h1 className="font-display text-3xl sm:text-5xl font-medium text-[#F5F3EE] leading-tight">
              {family.name}
            </h1>
            <p className="mt-2.5 text-sm sm:text-base text-[#D4AF37]/90">{family.subtitle}</p>
            <p className="mt-4 text-xs sm:text-sm text-[#ABA8A0] leading-relaxed max-w-2xl">
              {family.description}
            </p>

            {family.badges.length > 0 && (
              <div className="mt-5 flex flex-wrap gap-2">
                {family.badges.map((badge) => (
                  <span
                    key={badge}
                    className="px-2.5 py-1 border border-white/12 bg-[#0E1015] text-[10px] tracking-[0.1em] uppercase text-[#D6D3CB]"
                  >
                    {badge}
                  </span>
                ))}
              </div>
            )}
          </div>

          <div className="lg:text-right shrink-0 border-t lg:border-t-0 lg:border-l border-white/10 pt-5 lg:pt-0 lg:pl-8">
            <p className="text-[10px] tracking-[0.16em] uppercase text-[#8E8C85]">
              {priceStats.isRange ? 'Price Range (Per Watch)' : 'Price (Per Watch)'}
            </p>
            <p className="mt-1.5 font-mono-tabular text-2xl sm:text-3xl font-semibold text-[#E8CF87]">
              {priceStats.isRange
                ? `${formatNaira(priceStats.min)} – ${formatNaira(priceStats.max)}`
                : formatNaira(priceStats.min)}
            </p>
            <p className="mt-1.5 text-xs text-[#8E8C85]">
              {totalColourOptions} colour / finish {totalColourOptions === 1 ? 'option' : 'options'} · Ready Stock
            </p>
          </div>
        </div>

        {/* Matching Live Videos Panel — RIGHT INSIDE the same style family */}
        {activeVideo && (
          <motion.section
            initial={{ opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.45, ease: [0.16, 1, 0.3, 1] }}
            className="mb-14 border border-[#D4AF37]/35 bg-[#0A0B0F] overflow-hidden"
          >
            <div className="grid grid-cols-1 lg:grid-cols-12">
              <div className="lg:col-span-6 bg-black relative aspect-[4/5] max-h-[600px] w-full flex items-center justify-center">
                {failedVideoIds[activeVideo.id] ? (
                  activeVideo.posterUrl ? (
                    <SafeImage
                      src={activeVideo.posterUrl}
                      alt={activeVideo.title}
                      fallbackLabel={activeVideo.title}
                      className="w-full h-full object-contain"
                    />
                  ) : (
                    <p className="text-xs text-[#ABA8A0] px-6 text-center">
                      Live video preview could not load on this browser right now. You can still
                      view photos and order any variant below.
                    </p>
                  )
                ) : (
                  <video
                    key={activeVideo.videoUrl}
                    src={activeVideo.videoUrl}
                    poster={activeVideo.posterUrl}
                    controls
                    playsInline
                    preload="metadata"
                    onError={() =>
                      setFailedVideoIds((prev) => ({ ...prev, [activeVideo.id]: true }))
                    }
                    className="w-full h-full object-contain"
                  />
                )}
                <span className="pointer-events-none absolute top-3 left-3 px-2.5 py-1 bg-black/75 border border-[#D4AF37]/45 text-[10px] tracking-[0.14em] uppercase text-[#E8CF87] inline-flex items-center gap-1.5">
                  <Play className="w-3 h-3 fill-[#E8CF87]" />
                  Live Clip {selectedVideoIndex + 1} of {familyVideos.length}
                </span>
              </div>

              <div className="lg:col-span-6 p-6 sm:p-8 flex flex-col justify-between gap-6">
                <div>
                  <p className="text-[11px] tracking-[0.18em] uppercase text-[#D4AF37] inline-flex items-center gap-2">
                    <Film className="w-3.5 h-3.5" />
                    Real Hand-Recorded Video of This Watch Style
                  </p>
                  <h2 className="mt-3 font-display text-2xl sm:text-3xl font-medium text-[#F5F3EE]">
                    {activeVideo.title}
                  </h2>
                  <p className="mt-2 text-sm text-[#ABA8A0] leading-relaxed">
                    {activeVideo.subtitle}
                  </p>
                  <p className="mt-4 font-mono-tabular text-xl font-semibold text-[#E8CF87]">
                    {formatNaira(activeVideoProduct?.price ?? activeVideo.price)}
                  </p>

                  {familyVideos.length > 1 && (
                    <div className="mt-7">
                      <p className="text-[10px] tracking-[0.14em] uppercase text-[#8E8C85] mb-3">
                        Switch Videos in This Style Group ({familyVideos.length})
                      </p>
                      <div className="space-y-2">
                        {familyVideos.map((vid, idx) => {
                          const isCurrent = idx === selectedVideoIndex;
                          const matchedProd = familyProducts.find((p) => p.id === vid.productId);
                          return (
                            <button
                              key={vid.id}
                              type="button"
                              onClick={() => setSelectedVideoIndex(idx)}
                              className={`w-full text-left p-3 border transition-colors cursor-pointer flex items-center justify-between gap-3 ${
                                isCurrent
                                  ? 'border-[#D4AF37] bg-[#D4AF37]/12'
                                  : 'border-white/10 bg-[#0F1117] hover:border-white/25'
                              }`}
                            >
                              <div className="flex items-center gap-3 min-w-0">
                                <span
                                  className={`w-7 h-7 shrink-0 flex items-center justify-center border text-xs ${
                                    isCurrent
                                      ? 'border-[#D4AF37] bg-[#D4AF37] text-[#070709]'
                                      : 'border-white/20 text-[#E8CF87]'
                                  }`}
                                >
                                  <Play className="w-3 h-3 fill-current ml-0.5" />
                                </span>
                                <div className="min-w-0">
                                  <p className="text-xs sm:text-sm text-[#F5F3EE] truncate">
                                    {vid.title}
                                  </p>
                                  <p className="text-[11px] text-[#8E8C85] truncate">
                                    {vid.subtitle}
                                  </p>
                                </div>
                              </div>
                              <span className="font-mono-tabular text-xs text-[#E8CF87] shrink-0">
                                {formatNaira(matchedProd?.price ?? vid.price)}
                              </span>
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  )}
                </div>

                <div className="pt-5 border-t border-white/10 flex flex-col sm:flex-row sm:items-center gap-3">
                  {activeVideoProduct && (
                    <>
                      <button
                        type="button"
                        onClick={() => onAddToCart(activeVideoProduct)}
                        className="h-11 px-6 bg-[#D4AF37] text-[#070709] hover:bg-[#E8CF87] text-xs font-semibold tracking-[0.14em] uppercase transition-colors cursor-pointer"
                      >
                        Add This Version to Bag
                      </button>
                      <button
                        type="button"
                        onClick={() => onViewProduct(activeVideoProduct)}
                        className="h-11 px-6 border border-[#D4AF37]/45 text-[#E8CF87] hover:bg-[#D4AF37]/12 text-xs tracking-[0.14em] uppercase inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
                      >
                        Inspect Full Details
                        <ArrowRight className="w-3.5 h-3.5" />
                      </button>
                    </>
                  )}
                </div>
              </div>
            </div>
          </motion.section>
        )}

        {/* All Matching Colour / Style Variants Grid */}
        <section className="mb-16">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-8">
            <div>
              <p className="text-xs tracking-[0.2em] uppercase text-[#D4AF37] mb-2">
                All Colours, Finishes &amp; Variations
              </p>
              <h2 className="font-display text-2xl sm:text-4xl font-medium text-[#F5F3EE]">
                Choose Your Exact {family.name.split('(')[0].trim()}
              </h2>
            </div>
            <p className="text-xs text-[#8E8C85]">
              Showing {familyProducts.length} matching {familyProducts.length === 1 ? 'listing' : 'listings'} in this style box
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 sm:gap-7">
            {familyProducts.map((product, idx) => (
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

        {/* Boutique Reassurance Strip */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 border-y border-white/10 py-6 mb-16">
          <div className="flex items-start gap-3">
            <ShieldCheck className="w-5 h-5 text-[#D4AF37] shrink-0 mt-0.5" />
            <div>
              <p className="text-xs tracking-[0.12em] uppercase text-[#F5F3EE]">
                Direct Stock Photo &amp; Video Match
              </p>
              <p className="mt-1 text-xs text-[#8E8C85] leading-relaxed">
                Every colour option and video clip above belongs to this exact style group inside
                our curated ready-stock collection.
              </p>
            </div>
          </div>
          <div className="flex items-start gap-3">
            <Truck className="w-5 h-5 text-[#D4AF37] shrink-0 mt-0.5" />
            <div>
              <p className="text-xs tracking-[0.12em] uppercase text-[#F5F3EE]">
                Nationwide Delivery in Nigeria
              </p>
              <p className="mt-1 text-xs text-[#8E8C85] leading-relaxed">
                Fast coordinated dispatch to Lagos, Abuja, Port Harcourt, and all 36 states after
                Mr. Victory confirms your exact colour pick.
              </p>
            </div>
          </div>
        </div>

        {/* Browse More Style Families */}
        {otherFamilies.length > 0 && (
          <section>
            <p className="text-xs tracking-[0.2em] uppercase text-[#D4AF37] mb-2">
              More Ready Stock Styles
            </p>
            <h3 className="font-display text-2xl sm:text-3xl font-medium text-[#F5F3EE] mb-7">
              Explore Other Watch Boxes
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
              {otherFamilies.map((other) => {
                const items = getFamilyProducts(other, allProducts);
                const coverProd =
                  items.find((p) => p.id === other.coverProductId) || items[0] || null;
                const stats = getFamilyPriceStats(other, allProducts);
                const vids = getFamilyVideos(other);
                return (
                  <button
                    key={other.id}
                    type="button"
                    onClick={() => onOpenOtherFamily(other.id)}
                    className="group border border-white/10 hover:border-[#D4AF37]/50 bg-[#0C0D11] text-left overflow-hidden transition-colors cursor-pointer flex flex-col"
                  >
                    <div className="relative aspect-[4/3] w-full overflow-hidden bg-[#08090C]">
                      {coverProd?.images[0]?.url ? (
                        <SafeImage
                          src={coverProd.images[0].url}
                          alt={other.name}
                          fallbackLabel={other.name}
                          className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                        />
                      ) : coverProd?.videoUrl ? (
                        <video
                          src={coverProd.videoUrl}
                          muted
                          loop
                          playsInline
                          preload="metadata"
                          className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                        />
                      ) : (
                        <SafeImage
                          src=""
                          alt={other.name}
                          fallbackLabel={other.name}
                          className="w-full h-full object-cover"
                        />
                      )}
                      {vids.length > 0 && (
                        <span className="absolute top-2 left-2 px-2 py-0.5 bg-black/75 border border-[#D4AF37]/40 text-[9px] tracking-[0.12em] uppercase text-[#E8CF87] inline-flex items-center gap-1">
                          <Film className="w-2.5 h-2.5" />
                          {vids.length} {vids.length === 1 ? 'Video' : 'Videos'}
                        </span>
                      )}
                    </div>
                    <div className="p-4 flex-1 flex flex-col justify-between gap-2">
                      <div>
                        <p className="font-display text-lg text-[#F5F3EE] group-hover:text-[#E8CF87] transition-colors leading-snug">
                          {other.name}
                        </p>
                        <p className="mt-1 text-[11px] text-[#8E8C85]">
                          {items.length} {items.length === 1 ? 'edition' : 'styles in box'}
                        </p>
                      </div>
                      <p className="font-mono-tabular text-xs font-semibold text-[#E8CF87]">
                        {stats.isRange
                          ? `${formatNaira(stats.min)} – ${formatNaira(stats.max)}`
                          : formatNaira(stats.min)}
                      </p>
                    </div>
                  </button>
                );
              })}
            </div>
          </section>
        )}
      </div>
    </div>
  );
}
