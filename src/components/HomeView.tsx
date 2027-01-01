import { useMemo, useState } from 'react';
import { ArrowRight, Film, Layers, Mail, MapPin, MessageCircle, Phone } from 'lucide-react';
import { motion, useReducedMotion } from 'motion/react';
import type {
  BrandRecord,
  CategoryRecord,
  ProductRecord,
  WebsiteSettings,
} from '../../shared/types';
import { MVWC_MEDIA } from '../lib/catalogData';
import { BRAND_GALLERIES, getBrandCoverImage } from '../data/brandGalleries';
import { getBrandPriceSummary } from '../data/full400Catalog';
import {
  OWNER_STYLE_FAMILIES,
  getFamilyPriceStats,
  getFamilyProducts,
  getFamilyVideos,
} from '../data/ownerStyleFamilies';
import { formatNaira } from '../lib/format';
import { ProductCard } from './ProductCard';
import { SafeImage } from './SafeImage';

interface HomeViewProps {
  settings: WebsiteSettings;
  products: ProductRecord[];
  brands: BrandRecord[];
  categories: CategoryRecord[];
  onExploreShop: (opts?: { categoryId?: string; brandId?: string }) => void;
  onSelectBrand: (brand: BrandRecord) => void;
  onViewBrands: () => void;
  onViewProduct: (product: ProductRecord) => void;
  onOpenStyleFamily: (familyId: string) => void;
  onAddToCart: (product: ProductRecord) => void;
}

const QUICK_TABS = [
  { id: 'all', label: 'All Watches' },
  { id: 'diamond-watches', label: 'Iced & Diamond' },
  { id: 'gold-watches', label: 'Gold' },
  { id: 'luxury-watches', label: 'Prestige' },
  { id: 'sport-watches', label: 'Sport & Diver' },
  { id: 'everyday-watches', label: 'Everyday' },
];

export function HomeView({
  settings,
  products,
  brands,
  categories,
  onExploreShop,
  onSelectBrand,
  onViewBrands,
  onViewProduct,
  onOpenStyleFamily,
  onAddToCart,
}: HomeViewProps) {
  const prefersReducedMotion = useReducedMotion();
  const [homeTab, setHomeTab] = useState('all');
  const [readyFilter, setReadyFilter] = useState<'all' | 'top' | 'mid' | 'budget'>('all');
  const [readySort, setReadySort] = useState<'high' | 'low'>('high');
  const [failedVideoIds, setFailedVideoIds] = useState<Record<string, boolean>>({});

  const visibleTabs = useMemo(
    () => [
      QUICK_TABS[0],
      { id: 'womens-watches', label: 'Ladies Watches' },
      ...QUICK_TABS.slice(1),
    ],
    [],
  );

  // Only show brands that actually have real watch listings
  const activeBrands = useMemo(
    () => brands.filter((b) => products.some((p) => p.brandId === b.id)),
    [brands, products],
  );

  const executiveProducts = useMemo(
    () => products.filter((p) => p.brandId === 'lwh-executive'),
    [products],
  );

  const readyStockProducts = useMemo(
    () => products.filter((p) => p.isReadyStock),
    [products],
  );

  const styleFamilyEntries = useMemo(
    () =>
      OWNER_STYLE_FAMILIES.map((family) => {
        const items = getFamilyProducts(family, readyStockProducts);
        const videos = getFamilyVideos(family);
        const priceStats = getFamilyPriceStats(family, readyStockProducts);
        const coverProduct = items.find((p) => p.id === family.coverProductId) || items[0] || null;
        return { family, items, videos, priceStats, coverProduct };
      }).filter((entry) => entry.items.length > 0),
    [readyStockProducts],
  );

  const filteredStyleFamilies = useMemo(() => {
    let list = styleFamilyEntries;
    if (readyFilter !== 'all') {
      list = list.filter((e) => e.family.tierGroup === readyFilter);
    }
    return [...list].sort((a, b) =>
      readySort === 'high'
        ? b.priceStats.max - a.priceStats.max
        : a.priceStats.min - b.priceStats.min,
    );
  }, [styleFamilyEntries, readyFilter, readySort]);

  const readyCounts = useMemo(
    () => ({
      all: styleFamilyEntries.length,
      top: styleFamilyEntries.filter((e) => e.family.tierGroup === 'top').length,
      mid: styleFamilyEntries.filter((e) => e.family.tierGroup === 'mid').length,
      budget: styleFamilyEntries.filter((e) => e.family.tierGroup === 'budget').length,
      totalItems: readyStockProducts.length,
      totalVideos: styleFamilyEntries.reduce((sum, e) => sum + e.videos.length, 0),
    }),
    [styleFamilyEntries, readyStockProducts.length],
  );

  const ladiesProducts = useMemo(
    () => products.filter((p) => p.brandId === 'mvwc-ladies'),
    [products],
  );

  const filteredHomeProducts = useMemo(() => {
    const base = products.filter((p) => !p.isReadyStock);
    if (homeTab === 'all') return base.slice(0, 12);
    return base.filter((p) => p.categoryIds?.includes(homeTab)).slice(0, 12);
  }, [products, homeTab]);

  // Only show categories that have relevant published products available
  const activeCategories = categories.filter((cat) =>
    products.some((p) => p.categoryIds?.includes(cat.id)),
  );

  const [brandQuickSearch, setBrandQuickSearch] = useState('');
  const homeBrands = useMemo(() => {
    const q = brandQuickSearch.trim().toLowerCase();
    if (!q) return activeBrands;
    return activeBrands.filter((b) =>
      `${b.name} ${b.origin} ${(b.collections || []).join(' ')}`.toLowerCase().includes(q),
    );
  }, [activeBrands, brandQuickSearch]);

  const cleanPhone = settings.contactPhone.trim() || '08107753090';
  const cleanWhatsapp = settings.whatsappNumber.replace(/[^\d]/g, '') || '2348107753090';

  const reasons = [
    {
      index: '01',
      title: 'Refined Style for Every Occasion',
      text: 'From sleek everyday leather and sport pieces to gold fluted classics, executive reserve editions, and sparkling iced-out statements.',
    },
    {
      index: '02',
      title: 'Clear Naira (₦) Pricing',
      text: 'Built exclusively for Nigeria—every watch is priced transparently in Nigerian Naira with zero foreign currency confusion.',
    },
    {
      index: '03',
      title: 'Multi-Angle Studio Photography',
      text: 'Inspect dial texture, case finish, bezel detailing, and exhibition backs clearly before you order.',
    },
    {
      index: '04',
      title: 'Easy Guest Ordering',
      text: 'Shop and place your order without creating an account—quick and smooth on Android, iPhone, and desktop.',
    },
    {
      index: '05',
      title: 'Personal Review by Mr. Victory',
      text: 'Every submitted order is reviewed personally for stock confirmation and client support before dispatch.',
    },
    {
      index: '06',
      title: 'Nationwide Nigeria Delivery',
      text: 'Reliable delivery coordinated across Lagos, Abuja, Port Harcourt, and all 36 Nigerian states.',
    },
  ];

  return (
    <div className="bg-[#070709] text-[#F5F3EE] pt-[68px]">

      {/* Silk-smooth Watch Houses horizontal marquee band */}
      {activeBrands.length > 0 && (
        <div
          aria-label="Featured watch brands"
          className="relative overflow-hidden border-y border-[#D4AF37]/15 bg-[#090A0D] py-4"
        >
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-y-0 left-0 w-16 sm:w-28 z-10 bg-gradient-to-r from-[#090A0D] to-transparent"
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-y-0 right-0 w-16 sm:w-28 z-10 bg-gradient-to-l from-[#090A0D] to-transparent"
          />
          <div className="flex w-max animate-mvwc-marquee">
            {[...activeBrands, ...activeBrands].map((brand, idx) => (
              <button
                key={`${brand.id}-${idx}`}
                type="button"
                onClick={() => onSelectBrand(brand)}
                className="flex items-center gap-8 px-4 sm:px-5 text-[#ABA8A0] hover:text-[#E8CF87] transition-colors cursor-pointer whitespace-nowrap group"
              >
                <span className="font-display text-base sm:text-lg tracking-[0.12em] uppercase">
                  {brand.name}
                </span>
                <span
                  aria-hidden="true"
                  className="w-1 h-1 rotate-45 bg-[#D4AF37]/50 group-hover:bg-[#E8CF87] transition-colors"
                />
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Complete Naira Watch Showcase right on Homepage */}
      <section id="featured-watches" className="max-w-[1320px] mx-auto px-5 sm:px-8 py-20 sm:py-24">
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6 mb-10">
          <div>
            <p className="text-xs tracking-[0.22em] text-[#D4AF37] uppercase mb-2.5">
              Signature Collection · Curated by Luxury Watch House
            </p>
            <h2 className="font-display text-3xl sm:text-5xl font-medium text-[#F5F3EE]">
              Iconic Watches, Refined Value
            </h2>
          </div>

          <button
            type="button"
            onClick={() => onExploreShop()}
            className="text-xs tracking-[0.14em] uppercase text-[#D4AF37] hover:text-[#E8CF87] flex items-center gap-1.5 cursor-pointer self-start lg:self-auto"
          >
            Open Search &amp; Filters
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>

        {/* Category Filter Tabs */}
        <div className="flex items-center gap-2 overflow-x-auto pb-4 mb-8 border-b border-white/10">
          {visibleTabs.map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setHomeTab(tab.id)}
              className={`px-4 py-2 text-xs tracking-[0.08em] uppercase whitespace-nowrap shrink-0 border transition-colors cursor-pointer ${
                homeTab === tab.id
                  ? 'border-[#D4AF37] bg-[#D4AF37]/12 text-[#E8CF87]'
                  : 'border-white/12 text-[#ABA8A0] hover:border-white/30 hover:text-[#F5F3EE]'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 sm:gap-7">
          {filteredHomeProducts.map((product, idx) => (
            <ProductCard
              key={product.id}
              product={product}
              index={idx}
              onViewDetails={onViewProduct}
              onAddToCart={onAddToCart}
            />
          ))}
        </div>

        <p className="mt-8 text-xs text-[#8E8C85] leading-relaxed max-w-2xl">
          Every listing above displays real watch photography and clear Nigerian Naira (₦)
          pricing. Scroll below for our Executive Signature pieces, Mr. Victory&apos;s Ready Stock
          style boxes with live videos, and our dedicated Ladies Collection.
        </p>
      </section>

      {/* Executive Signature Reserve (₦300,000 – ₦395,000) */}
      {executiveProducts.length > 0 && (
        <section
          id="executive-reserve"
          className="border-t border-[#D4AF37]/25 bg-[#090A0E] py-20 sm:py-24"
        >
          <div className="max-w-[1320px] mx-auto px-5 sm:px-8">
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-10">
              <div>
                <p className="text-xs tracking-[0.22em] text-[#D4AF37] uppercase mb-2.5">
                  Luxury Watch House · Executive Reserve
                </p>
                <h2 className="font-display text-3xl sm:text-5xl font-medium text-[#F5F3EE]">
                  Signature Executive Pieces
                </h2>
                <p className="mt-3 text-xs sm:text-sm text-[#ABA8A0] max-w-xl leading-relaxed">
                  Distinguished flagship chronographs, fluted gold dress watches, openworked
                  skeletons, and pavé statement pieces personally curated by Mr. Victory.
                </p>
              </div>
              <button
                type="button"
                onClick={() => onExploreShop({ categoryId: 'limited-collections' })}
                className="text-xs tracking-[0.14em] uppercase text-[#D4AF37] hover:text-[#E8CF87] flex items-center gap-1.5 cursor-pointer self-start sm:self-auto whitespace-nowrap"
              >
                View Executive Reserve
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 sm:gap-7">
              {executiveProducts.map((product, idx) => (
                <ProductCard
                  key={product.id}
                  product={product}
                  index={idx}
                  onViewDetails={onViewProduct}
                  onAddToCart={onAddToCart}
                />
              ))}
            </div>
          </div>
        </section>
      )}

      {/* Mr. Victory Ready Stock — Grouped by Look-Alike Watch Style WITH Matching Videos Inside */}
      {styleFamilyEntries.length > 0 && (
        <section
          id="ready-stock"
          className="border-t border-[#D4AF37]/25 bg-[#0A0B0F] py-20 sm:py-24"
        >
          <div className="max-w-[1320px] mx-auto px-5 sm:px-8">
            <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6 mb-10">
              <div>
                <p className="text-xs tracking-[0.22em] text-[#D4AF37] uppercase mb-2.5">
                  Grouped by Style · {readyCounts.totalItems} Ready Stock Items &amp;{' '}
                  {readyCounts.totalVideos} Live Videos Together
                </p>
                <h2 className="font-display text-3xl sm:text-5xl font-medium text-[#F5F3EE]">
                  Mr. Victory Ready Stock
                </h2>
                <p className="mt-3 text-xs sm:text-sm text-[#ABA8A0] max-w-2xl leading-relaxed">
                  Look-alike watches in different colours, iced finishes, straps, and live showcase
                  videos are grouped inside one box. Tap any watch box to open its dedicated view
                  with every matching colour and live video right in the same place.
                </p>
              </div>

              <div className="flex items-center gap-2 shrink-0 self-start lg:self-auto">
                <span className="text-[11px] tracking-[0.1em] uppercase text-[#8E8C85]">
                  Sort:
                </span>
                <button
                  type="button"
                  onClick={() => setReadySort('high')}
                  className={`px-3 py-1.5 text-[11px] tracking-[0.08em] uppercase border transition-colors cursor-pointer ${
                    readySort === 'high'
                      ? 'border-[#D4AF37] bg-[#D4AF37]/12 text-[#E8CF87]'
                      : 'border-white/12 text-[#ABA8A0] hover:border-white/30'
                  }`}
                >
                  Highest First
                </button>
                <button
                  type="button"
                  onClick={() => setReadySort('low')}
                  className={`px-3 py-1.5 text-[11px] tracking-[0.08em] uppercase border transition-colors cursor-pointer ${
                    readySort === 'low'
                      ? 'border-[#D4AF37] bg-[#D4AF37]/12 text-[#E8CF87]'
                      : 'border-white/12 text-[#ABA8A0] hover:border-white/30'
                  }`}
                >
                  Lowest First
                </button>
              </div>
            </div>

            <div className="flex items-center gap-2 overflow-x-auto pb-4 mb-8 border-b border-white/10">
              {(
                [
                  { id: 'all', label: `All Styles (${readyCounts.all})` },
                  { id: 'top', label: `Iced & Boxed · ₦105k–₦150k (${readyCounts.top})` },
                  { id: 'mid', label: `Chrono & Sport · ₦65k–₦100k (${readyCounts.mid})` },
                  { id: 'budget', label: `Budget Picks · ₦35k–₦65k (${readyCounts.budget})` },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setReadyFilter(tab.id)}
                  className={`px-4 py-2 text-xs tracking-[0.08em] uppercase whitespace-nowrap shrink-0 border transition-colors cursor-pointer ${
                    readyFilter === tab.id
                      ? 'border-[#D4AF37] bg-[#D4AF37]/12 text-[#E8CF87]'
                      : 'border-white/12 text-[#ABA8A0] hover:border-white/30 hover:text-[#F5F3EE]'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 sm:gap-7">
              {filteredStyleFamilies.map(({ family, items, videos, priceStats, coverProduct }, idx) => {
                const isGroupedOrVideo = items.length > 1 || videos.length > 0;
                const coverImg = coverProduct?.images[0]?.url || '';
                const coverVid = coverProduct?.videoUrl || videos[0]?.videoUrl || '';
                const coverKey = `fam-${family.id}`;
                const handleOpenBox = () => {
                  if (isGroupedOrVideo) {
                    onOpenStyleFamily(family.id);
                  } else if (items[0]) {
                    onViewProduct(items[0]);
                  }
                };
                return (
                  <motion.article
                    key={family.id}
                    initial={{ opacity: 0, y: 20 }}
                    whileInView={{ opacity: 1, y: 0 }}
                    viewport={{ once: true, amount: 0.1 }}
                    transition={{
                      duration: 0.55,
                      delay: Math.min(idx * 0.04, 0.25),
                      ease: [0.16, 1, 0.3, 1],
                    }}
                    whileHover={{ y: -3 }}
                    className="group relative flex flex-col bg-[#0C0D11] border border-white/10 hover:border-[#D4AF37]/50 transition-colors duration-500 overflow-hidden"
                  >
                    <span
                      aria-hidden="true"
                      className="pointer-events-none absolute inset-x-0 top-0 h-[1.5px] z-20 origin-center scale-x-0 group-hover:scale-x-100 transition-transform duration-500 bg-gradient-to-r from-transparent via-[#F0D98F] to-transparent"
                    />

                    <button
                      type="button"
                      onClick={handleOpenBox}
                      className="relative aspect-[4/3] w-full overflow-hidden bg-[#08090C] cursor-pointer text-left"
                    >
                      {coverImg ? (
                        <SafeImage
                          src={coverImg}
                          alt={family.name}
                          fallbackLabel={family.name}
                          className="w-full h-full object-cover transition-transform duration-700 group-hover:scale-107"
                        />
                      ) : coverVid && !failedVideoIds[coverKey] ? (
                        <video
                          src={coverVid}
                          muted
                          loop
                          playsInline
                          autoPlay
                          preload="metadata"
                          onError={() =>
                            setFailedVideoIds((prev) => ({ ...prev, [coverKey]: true }))
                          }
                          aria-label={`${family.name} live video preview`}
                          className="w-full h-full object-cover transition-transform duration-700 group-hover:scale-105"
                        />
                      ) : (
                        <SafeImage
                          src=""
                          alt={family.name}
                          fallbackLabel={family.name}
                          className="w-full h-full object-cover"
                        />
                      )}

                      <div className="pointer-events-none absolute inset-x-0 bottom-0 h-24 bg-gradient-to-t from-[#0C0D11] via-[#0C0D11]/35 to-transparent" />

                      <div className="absolute top-3 left-3 z-10 flex flex-wrap items-center gap-1.5">
                        {items.length > 1 && (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 bg-black/80 border border-white/20 text-[9px] tracking-[0.12em] uppercase text-[#F5F3EE] backdrop-blur-sm">
                            <Layers className="w-2.5 h-2.5 text-[#D4AF37]" />
                            {items.length} Styles
                          </span>
                        )}
                        {videos.length > 0 && (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 bg-black/80 border border-[#D4AF37]/50 text-[9px] tracking-[0.12em] uppercase text-[#E8CF87] backdrop-blur-sm">
                            <Film className="w-2.5 h-2.5" />
                            {videos.length} {videos.length === 1 ? 'Video' : 'Videos'}
                          </span>
                        )}
                      </div>
                    </button>

                    <div className="flex flex-col flex-1 p-5 sm:p-6">
                      <button
                        type="button"
                        onClick={handleOpenBox}
                        className="text-left cursor-pointer"
                      >
                        <h3 className="font-display text-2xl font-medium text-[#F5F3EE] group-hover:text-[#E8CF87] transition-colors leading-tight">
                          {family.name}
                        </h3>
                        <p className="mt-1.5 text-xs text-[#9C9A93] line-clamp-2">
                          {family.subtitle}
                        </p>
                      </button>

                      {family.badges.length > 0 && (
                        <div className="mt-3.5 flex flex-wrap gap-1.5">
                          {family.badges.slice(0, 4).map((badge) => (
                            <span
                              key={badge}
                              className="px-2 py-0.5 border border-white/10 bg-[#12141B] text-[10px] tracking-[0.06em] text-[#C9C6BE]"
                            >
                              {badge}
                            </span>
                          ))}
                        </div>
                      )}

                      <div className="mt-auto pt-4">
                        <div className="pt-4 border-t border-white/8 flex items-end justify-between gap-3">
                          <p className="font-mono-tabular text-lg sm:text-xl text-[#E8CF87]">
                            {priceStats.isRange
                              ? `${formatNaira(priceStats.min)} – ${formatNaira(priceStats.max)}`
                              : formatNaira(priceStats.min)}
                          </p>
                          <span className="text-[10px] tracking-[0.08em] uppercase text-[#ABA8A0] shrink-0">
                            {isGroupedOrVideo ? 'Style Box' : 'Ready Stock'}
                          </span>
                        </div>

                        <button
                          type="button"
                          onClick={handleOpenBox}
                          className={`mt-4 h-10 w-full px-4 text-xs tracking-[0.12em] uppercase font-medium flex items-center justify-center gap-2 transition-colors cursor-pointer ${
                            isGroupedOrVideo
                              ? 'bg-[#D4AF37] text-[#070709] hover:bg-[#E8CF87]'
                              : 'border border-white/15 text-[#F5F3EE] hover:border-[#D4AF37]/60 hover:text-[#E8CF87]'
                          }`}
                        >
                          {videos.length > 0
                            ? `Open Box & ${videos.length === 1 ? 'Video' : `${videos.length} Videos`}`
                            : items.length > 1
                              ? `Compare All ${items.length} Styles`
                              : 'View Details'}
                          <ArrowRight className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  </motion.article>
                );
              })}
            </div>
          </div>
        </section>
      )}

      {/* Dedicated Ladies Fashion Watches Section */}
      {ladiesProducts.length > 0 && (
        <section className="border-t border-[#D4AF37]/20 bg-[#0A0B0F] py-20 sm:py-24">
          <div className="max-w-[1320px] mx-auto px-5 sm:px-8">
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-10">
              <div>
                <p className="text-xs tracking-[0.22em] text-[#D4AF37] uppercase mb-2.5">
                  Luxury Watch House · Ladies Collection
                </p>
                <h2 className="font-display text-3xl sm:text-5xl font-medium text-[#F5F3EE]">
                  Ladies Beaded, Gold-Tone &amp; Iced
                </h2>
                <p className="mt-3 text-xs sm:text-sm text-[#ABA8A0] max-w-xl leading-relaxed">
                  Simulated pearl &amp; crystal-beaded straps, gold-tone plated bangles, and
                  sparkling rhinestone/CZ iced fashion watches curated for effortless elegance.
                </p>
              </div>
              <button
                type="button"
                onClick={() => onExploreShop({ categoryId: 'womens-watches' })}
                className="text-xs tracking-[0.14em] uppercase text-[#D4AF37] hover:text-[#E8CF87] flex items-center gap-1.5 cursor-pointer self-start sm:self-auto whitespace-nowrap"
              >
                View All Ladies Watches
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 sm:gap-7">
              {ladiesProducts.map((product, idx) => (
                <ProductCard
                  key={product.id}
                  product={product}
                  index={idx}
                  onViewDetails={onViewProduct}
                  onAddToCart={onAddToCart}
                />
              ))}
            </div>
          </div>
        </section>
      )}

      {/* Section C: Featured Collections */}
      {activeCategories.length > 0 && (
        <section id="collections" className="border-t border-white/8 bg-[#0A0B0F] py-20 sm:py-24">
          <div className="max-w-[1320px] mx-auto px-5 sm:px-8">
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-12">
              <div>
                <p className="text-xs tracking-[0.22em] text-[#D4AF37] uppercase mb-2.5">
                  Curated Styles
                </p>
                <h2 className="font-display text-3xl sm:text-5xl font-medium text-[#F5F3EE]">
                  Browse Collections
                </h2>
              </div>
              <button
                type="button"
                onClick={() => onExploreShop()}
                className="text-xs tracking-[0.14em] uppercase text-[#D4AF37] hover:text-[#E8CF87] flex items-center gap-1.5 cursor-pointer self-start sm:self-auto"
              >
                View All Timepieces
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
              {activeCategories.slice(0, 8).map((cat, idx) => (
                <motion.button
                  key={cat.id}
                  type="button"
                  initial={{ opacity: 0, y: 18 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  whileHover={prefersReducedMotion ? undefined : { y: -3 }}
                  viewport={{ once: true, amount: 0.15 }}
                  transition={{ duration: 0.5, delay: idx * 0.04, ease: [0.16, 1, 0.3, 1] }}
                  onClick={() => onExploreShop({ categoryId: cat.id })}
                  className="group relative aspect-[4/3] overflow-hidden bg-[#0D0E12] border border-white/8 hover:border-[#D4AF37]/45 text-left cursor-pointer transition-colors"
                >
                  <SafeImage
                    src={cat.imageUrl}
                    alt={cat.name}
                    fallbackLabel={cat.name}
                    className="w-full h-full object-cover transition-transform duration-700 group-hover:scale-107 opacity-85 group-hover:opacity-100"
                  />
                  <div
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-0 opacity-0 group-hover:opacity-100 transition-opacity duration-500 bg-[linear-gradient(115deg,transparent_25%,rgba(232,207,135,0.16)_50%,transparent_75%)]"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-[#070709]/92 via-[#070709]/30 to-transparent" />
                  <span
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-x-0 bottom-0 h-[1.5px] bg-gradient-to-r from-[#D4AF37] via-[#F5E4AD] to-transparent origin-left scale-x-0 group-hover:scale-x-100 transition-transform duration-500"
                  />
                  <div className="absolute inset-x-0 bottom-0 p-5">
                    <h3 className="font-display text-xl sm:text-2xl text-[#F5F3EE] group-hover:text-[#E8CF87] transition-colors">
                      {cat.name}
                    </h3>
                    <p className="mt-1 text-xs text-[#ABA8A0] line-clamp-1">{cat.description}</p>
                  </div>
                </motion.button>
              ))}
            </div>
          </div>
        </section>
      )}

      {/* Animated Craftsmanship Macro Showcase */}
      <section
        className="border-t border-white/8 bg-[#070709] py-20 sm:py-24 overflow-hidden"
      >
        <div className="max-w-[1320px] mx-auto px-5 sm:px-8 space-y-20">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-14 items-center">
            <motion.div
              initial={{ opacity: 0, x: -24 }}
              whileInView={{ opacity: 1, x: 0 }}
              viewport={{ once: true, amount: 0.2 }}
              transition={{ duration: 0.75, ease: [0.16, 1, 0.3, 1] }}
              className="lg:col-span-7 relative overflow-hidden border border-white/10 group"
            >
              <div className="w-full">
                <SafeImage
                  src={MVWC_MEDIA.macroDial}
                  alt="Macro view of deep black watch dial with applied champagne gold indices"
                  className="w-full aspect-[4/3] object-cover group-hover:scale-105 transition-transform duration-1000"
                />
              </div>
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 animate-mvwc-sheen bg-[linear-gradient(108deg,transparent_30%,rgba(232,207,135,0.14)_50%,transparent_70%)]"
              />
            </motion.div>

            <motion.div
              initial={{ opacity: 0, y: 20 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, amount: 0.25 }}
              transition={{ duration: 0.7, delay: 0.1 }}
              className="lg:col-span-5"
            >
              <p className="text-xs tracking-[0.22em] text-[#D4AF37] uppercase mb-3">
                Close-Up Craftsmanship
              </p>
              <h2 className="font-display text-3xl sm:text-4xl font-medium leading-tight text-[#F5F3EE] text-balance">
                Dials, Bezels &amp; Sparkling Finishes
              </h2>
              <p className="mt-5 text-sm sm:text-[15px] text-[#ABA8A0] leading-relaxed">
                Whether you choose a clean everyday dial, a fluted champagne-gold case, or an
                iced-out pavé statement watch, every piece is photographed clearly so you can
                examine fine reflections and details before ordering.
              </p>
            </motion.div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-14 items-center">
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, amount: 0.25 }}
              transition={{ duration: 0.7, delay: 0.1 }}
              className="lg:col-span-5 order-2 lg:order-1"
            >
              <p className="text-xs tracking-[0.22em] text-[#D4AF37] uppercase mb-3">
                Inside the Caseback
              </p>
              <h2 className="font-display text-3xl sm:text-4xl font-medium leading-tight text-[#F5F3EE] text-balance">
                Mechanical Precision &amp; Daily Reliability
              </h2>
              <p className="mt-5 text-sm sm:text-[15px] text-[#ABA8A0] leading-relaxed">
                From sweeping automatic rotors and openworked skeleton bridges to dependable
                everyday quartz timepieces, Luxury Watch House makes it simple to choose the watch
                that matches your personal style in Naira (₦).
              </p>
              <button
                type="button"
                onClick={() => onExploreShop()}
                className="mt-7 h-11 px-6 border border-[#D4AF37]/45 text-xs tracking-[0.14em] uppercase text-[#E8CF87] hover:bg-[#D4AF37] hover:text-[#070709] transition-colors cursor-pointer"
              >
                Explore All Watches
              </button>
            </motion.div>

            <motion.div
              initial={{ opacity: 0, x: 24 }}
              whileInView={{ opacity: 1, x: 0 }}
              viewport={{ once: true, amount: 0.2 }}
              transition={{ duration: 0.75, ease: [0.16, 1, 0.3, 1] }}
              className="lg:col-span-7 order-1 lg:order-2 relative overflow-hidden border border-white/10 group"
            >
              <div className="w-full">
                <SafeImage
                  src={MVWC_MEDIA.macroMovement}
                  alt="Macro view of mechanical watch movement through sapphire exhibition caseback"
                  className="w-full aspect-[4/3] object-cover group-hover:scale-105 transition-transform duration-1000"
                />
              </div>
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 animate-mvwc-sheen bg-[linear-gradient(108deg,transparent_30%,rgba(232,207,135,0.12)_50%,transparent_70%)]"
                style={{ animationDelay: '3.2s' }}
              />
            </motion.div>
          </div>
        </div>
      </section>

      {/* Section E: Shop By Watch Brand */}
      <section className="border-t border-white/8 bg-[#0A0B0F] py-20 sm:py-24">
        <div className="max-w-[1320px] mx-auto px-5 sm:px-8">
          <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6 mb-10">
            <div>
              <p className="text-xs tracking-[0.22em] text-[#D4AF37] uppercase mb-2.5">
                {activeBrands.length} International Houses
              </p>
              <h2 className="font-display text-3xl sm:text-5xl font-medium text-[#F5F3EE]">
                Shop by Watch Brand
              </h2>
            </div>
            <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
              <input
                type="text"
                value={brandQuickSearch}
                onChange={(e) => setBrandQuickSearch(e.target.value)}
                placeholder={`Filter ${activeBrands.length} brands...`}
                className="h-10 px-3.5 bg-[#101114] border border-white/15 text-xs text-[#F5F3EE] placeholder:text-[#6E6D68] focus:outline-none focus:border-[#D4AF37]/60 sm:w-56"
              />
              <button
                type="button"
                onClick={onViewBrands}
                className="text-xs tracking-[0.14em] uppercase text-[#D4AF37] hover:text-[#E8CF87] flex items-center gap-1.5 cursor-pointer self-start sm:self-auto whitespace-nowrap"
              >
                Full Directory ({activeBrands.length})
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 border-t border-l border-white/8">
            {homeBrands.map((brand) => {
              const cover = getBrandCoverImage(brand.slug);
              const photoCount = BRAND_GALLERIES[brand.slug]?.length || 0;
              const priceInfo = getBrandPriceSummary(products, brand.id);
              return (
                <button
                  key={brand.id}
                  type="button"
                  onClick={() => onSelectBrand(brand)}
                  className="group relative border-r border-b border-white/8 bg-[#0B0C10] hover:bg-[#121318] transition-colors text-left cursor-pointer overflow-hidden flex flex-col"
                >
                  <span
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-x-0 top-0 h-[1.5px] z-10 bg-gradient-to-r from-[#D4AF37] via-[#F5E4AD] to-transparent origin-left scale-x-0 group-hover:scale-x-100 transition-transform duration-500"
                  />
                  <div className="relative aspect-[4/3] w-full overflow-hidden bg-[#0E0F14]">
                    <SafeImage
                      src={cover?.url}
                      alt={`${brand.name} watch photograph`}
                      fallbackLabel={brand.name}
                      className="w-full h-full object-cover transition-transform duration-700 group-hover:scale-107 opacity-90 group-hover:opacity-100"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-[#0B0C10] via-transparent to-transparent" />
                    <span className="absolute top-2 right-2 px-1.5 py-0.5 bg-black/75 border border-white/15 text-[10px] font-mono-tabular text-[#E8CF87]">
                      {priceInfo.count > 0 ? `${priceInfo.count} watches` : `${photoCount} photos`}
                    </span>
                  </div>
                  <div className="p-3.5 sm:p-4 flex-1 flex flex-col justify-between">
                    <div>
                      <p className="font-display text-lg sm:text-xl text-[#F5F3EE] group-hover:text-[#D4AF37] transition-colors leading-snug">
                        {brand.name}
                      </p>
                      <p className="mt-1 text-[10px] tracking-[0.1em] uppercase text-[#8E8C85]">
                        {brand.origin}
                      </p>
                    </div>
                    {priceInfo.minPrice > 0 && (
                      <p className="mt-2.5 text-[11px] font-mono-tabular text-[#E8CF87] truncate">
                        From {formatNaira(priceInfo.minPrice)}
                      </p>
                    )}
                  </div>
                </button>
              );
            })}
          </div>

          <p className="mt-6 text-xs text-[#8E8C85] max-w-2xl leading-relaxed">
            Brand galleries feature freely licensed real reference photographs (Wikimedia Commons)
            showing watches created by each house. LUXURY WATCH HOUSE (owned by Mr. Victory)
            operates independently in Nigeria and is not an authorised dealer for any listed
            manufacturer.
          </p>
        </div>
      </section>

      {/* Section F: Why Choose Luxury Watch House */}
      <section className="max-w-[1320px] mx-auto px-5 sm:px-8 py-20 sm:py-24">
        <div className="max-w-xl mb-14">
          <p className="text-xs tracking-[0.22em] text-[#D4AF37] uppercase mb-2.5">
            OWNED BY MR. VICTORY
          </p>
          <h2 className="font-display text-3xl sm:text-5xl font-medium text-[#F5F3EE] text-balance">
            Why Choose Luxury Watch House
          </h2>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-x-10 gap-y-12">
          {reasons.map((item, idx) => (
            <motion.div
              key={item.index}
              initial={{ opacity: 0, y: 16 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, amount: 0.2 }}
              transition={{ duration: 0.55, delay: idx * 0.06, ease: [0.16, 1, 0.3, 1] }}
              className="relative pt-6 border-t border-white/10 group"
            >
              <motion.span
                aria-hidden="true"
                initial={{ scaleX: 0 }}
                whileInView={{ scaleX: 1 }}
                viewport={{ once: true, amount: 0.3 }}
                transition={{ duration: 0.85, delay: idx * 0.08, ease: [0.16, 1, 0.3, 1] }}
                className="pointer-events-none absolute -top-px left-0 h-[1.5px] w-full origin-left bg-gradient-to-r from-[#D4AF37]/80 via-[#F5E4AD]/55 to-transparent"
              />
              <span className="font-mono-tabular text-xs text-[#D4AF37]">{item.index}.</span>
              <h3 className="mt-3 font-display text-2xl font-medium text-[#F5F3EE] group-hover:text-[#E8CF87] transition-colors">
                {item.title}
              </h3>
              <p className="mt-2.5 text-sm text-[#ABA8A0] leading-relaxed">{item.text}</p>
            </motion.div>
          ))}
        </div>
      </section>

      {/* Section G: Customer Support */}
      <section className="border-t border-white/8 bg-[#0A0B0F] py-20">
        <div className="max-w-[1320px] mx-auto px-5 sm:px-8 flex flex-col lg:flex-row lg:items-center justify-between gap-10">
          <div className="max-w-xl">
            <p className="text-xs tracking-[0.22em] text-[#D4AF37] uppercase mb-2.5">
              Client Assistance · Nigeria
            </p>
            <h2 className="font-display text-3xl sm:text-4xl font-medium text-[#F5F3EE]">
              Direct Concierge Support
            </h2>
            <p className="mt-3 text-sm text-[#ABA8A0] leading-relaxed">
              Questions on sizing, availability, iced/gold editions, or delivery to your state?
              Reach our boutique desk directly.
            </p>
            <p className="mt-3 text-xs text-[#8E8C85]">{settings.businessHours}</p>
          </div>

          <div className="flex flex-col sm:flex-row flex-wrap gap-3">
            {settings.contactEmail && (
              <a
                href={`mailto:${settings.contactEmail}`}
                className="h-12 px-5 border border-white/15 bg-[#101114] hover:border-[#D4AF37]/60 text-xs tracking-[0.1em] text-[#F5F3EE] flex items-center gap-2.5 transition-colors"
              >
                <Mail className="w-4 h-4 text-[#D4AF37]" />
                {settings.contactEmail}
              </a>
            )}
            {cleanPhone && (
              <a
                href={`tel:${cleanPhone}`}
                className="h-12 px-5 border border-white/15 bg-[#101114] hover:border-[#D4AF37]/60 text-xs tracking-[0.1em] text-[#F5F3EE] flex items-center gap-2.5 transition-colors"
              >
                <Phone className="w-4 h-4 text-[#D4AF37]" />
                {cleanPhone}
              </a>
            )}
            {cleanWhatsapp && (
              <>
                <a
                  href={`https://wa.me/${cleanWhatsapp}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="h-12 px-5 bg-[#D4AF37] text-[#070709] hover:bg-[#E8CF87] text-xs font-semibold tracking-[0.12em] uppercase flex items-center gap-2.5 transition-colors"
                >
                  <MessageCircle className="w-4 h-4" />
                  WhatsApp Desk
                </a>
                <a
                  href={`https://wa.me/${cleanWhatsapp}?text=${encodeURIComponent(
                    `Hello Luxury Watch House (${cleanPhone || '08107753090'}), I would like to request a customized watch.`,
                  )}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="h-12 px-5 border border-[#D4AF37]/50 text-[#E8CF87] hover:bg-[#D4AF37] hover:text-[#070709] text-xs font-semibold tracking-[0.12em] uppercase flex items-center gap-2.5 transition-colors"
                >
                  <MessageCircle className="w-4 h-4" />
                  Custom Watch
                </a>
              </>
            )}
            {settings.showroomLocation && (
              <div className="h-12 px-5 border border-white/12 bg-[#101114] text-xs text-[#ABA8A0] flex items-center gap-2.5">
                <MapPin className="w-4 h-4 text-[#D4AF37]" />
                {settings.showroomLocation}
              </div>
            )}
          </div>
        </div>
      </section>

    </div>
  );
}
