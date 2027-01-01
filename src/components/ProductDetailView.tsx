import { useEffect, useState } from 'react';
import { ArrowLeft, Check, Film, Minus, Plus, ShieldCheck, Truck, X, ZoomIn } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import type { ProductRecord } from '../../shared/types';
import {
  isLowBudgetWatch,
  LOW_BUDGET_DELIVERY_FEE_NGN,
} from '../../shared/affordablePricing';
import { availabilityColorClass, availabilityLabel, formatNaira } from '../lib/format';
import { ProductCard } from './ProductCard';
import { SafeImage } from './SafeImage';

interface ProductDetailViewProps {
  product: ProductRecord;
  relatedProducts: ProductRecord[];
  onBack: () => void;
  onAddToCart: (product: ProductRecord, color: string, quantity: number) => void;
  onBuyNow: (product: ProductRecord, color: string, quantity: number) => void;
  onViewProduct: (product: ProductRecord) => void;
}

export function ProductDetailView({
  product,
  relatedProducts,
  onBack,
  onAddToCart,
  onBuyNow,
  onViewProduct,
}: ProductDetailViewProps) {
  const [activeImgIdx, setActiveImgIdx] = useState(0);
  const [showVideo, setShowVideo] = useState(Boolean(product.videoUrl && product.images.length === 0));
  const [zoomModalOpen, setZoomModalOpen] = useState(false);
  const [selectedColor, setSelectedColor] = useState(product.availableColors?.[0] || 'Standard');
  const [quantity, setQuantity] = useState(1);
  const [addedFeedback, setAddedFeedback] = useState(false);

  useEffect(() => {
    setActiveImgIdx(0);
    setShowVideo(Boolean(product.videoUrl && product.images.length === 0));
    setSelectedColor(product.availableColors?.[0] || 'Standard');
    setQuantity(1);
  }, [product.id, product.videoUrl, product.images.length, product.availableColors]);

  const images =
    product.images.length > 0 ? product.images : [{ url: '', label: product.name, view: 'front' as const }];
  const currentImg = images[Math.min(activeImgIdx, images.length - 1)];
  const isOutOfStock =
    product.availability === 'out_of_stock' ||
    (product.availability !== 'by_request' && product.stockQuantity <= 0);
  const maxQty =
    product.availability === 'by_request'
      ? Math.max(5, Math.min(20, product.stockQuantity || 5))
      : Math.max(1, Math.min(20, product.stockQuantity || 1));
  const lineTotal = product.price * quantity;

  const handleAdd = () => {
    if (isOutOfStock) return;
    onAddToCart(product, selectedColor, quantity);
    setAddedFeedback(true);
    window.setTimeout(() => setAddedFeedback(false), 1800);
  };

  const handleBuyNow = () => {
    if (isOutOfStock) return;
    onBuyNow(product, selectedColor, quantity);
  };

  const specs = [
    { label: 'Brand', value: product.brandName },
    { label: 'Collection', value: product.collectionName || '' },
    { label: 'Model', value: product.model || '' },
    { label: 'Reference Number', value: product.referenceNumber || '' },
    { label: 'Case Material', value: product.caseMaterial || '' },
    { label: 'Case Diameter', value: product.caseDiameter || '' },
    { label: 'Dial Colour', value: product.dialColor || '' },
    { label: 'Movement Type', value: product.movementType || '' },
    { label: 'Water Resistance', value: product.waterResistance || '' },
    { label: 'Bracelet / Strap', value: product.braceletDetails || '' },
    { label: 'Condition', value: product.condition },
  ].filter((s) => Boolean(s.value && s.value.trim() && s.value !== '—'));

  return (
    <div className="min-h-screen bg-[#070709] pt-[92px] pb-28 lg:pb-24">
      <div className="max-w-[1320px] mx-auto px-5 sm:px-8">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex items-center gap-2 text-xs tracking-[0.14em] uppercase text-[#ABA8A0] hover:text-[#D4AF37] transition-colors mb-8 cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" />
          Back to Catalogue
        </button>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-14 items-start">
          {/* Gallery */}
          <div className="lg:col-span-7 space-y-4">
            <div className="relative aspect-[4/3] w-full overflow-hidden bg-[#0D0E12] border border-white/10">
              <AnimatePresence mode="wait">
                {showVideo && product.videoUrl ? (
                  <motion.div
                    key={`video-${product.id}`}
                    initial={{ opacity: 0.2 }}
                    animate={{ opacity: 1 }}
                    exit={{ opacity: 0.2 }}
                    transition={{ duration: 0.3 }}
                    className="w-full h-full bg-black"
                  >
                    <video
                      src={product.videoUrl}
                      poster={product.images[0]?.url || undefined}
                      controls
                      autoPlay
                      loop
                      muted
                      playsInline
                      className="w-full h-full object-contain bg-black"
                    />
                  </motion.div>
                ) : (
                  <motion.div
                    key={currentImg.url + activeImgIdx}
                    initial={{ opacity: 0.2, scale: 1.02 }}
                    animate={{ opacity: 1, scale: 1 }}
                    exit={{ opacity: 0.2 }}
                    transition={{ duration: 0.35 }}
                    className="w-full h-full"
                  >
                    <SafeImage
                      src={currentImg.url}
                      alt={currentImg.label || product.name}
                      fallbackLabel={product.name}
                      loading="eager"
                      className="w-full h-full object-cover"
                    />
                  </motion.div>
                )}
              </AnimatePresence>

              {!showVideo && currentImg.url && (
                <button
                  type="button"
                  onClick={() => setZoomModalOpen(true)}
                  aria-label="Zoom watch image"
                  className="absolute bottom-4 right-4 h-10 px-3.5 bg-[#070709]/80 border border-white/20 text-xs tracking-[0.1em] uppercase text-[#F5F3EE] hover:border-[#D4AF37] flex items-center gap-2 backdrop-blur-sm cursor-pointer"
                >
                  <ZoomIn className="w-4 h-4 text-[#D4AF37]" />
                  Zoom
                </button>
              )}
            </div>

            {(images.length > 1 || (product.videoUrl && product.images.length > 0)) && (
              <div className="grid grid-cols-4 gap-3">
                {product.images.length > 0 &&
                  images.map((img, idx) => (
                    <button
                      key={img.url + idx}
                      type="button"
                      onClick={() => {
                        setShowVideo(false);
                        setActiveImgIdx(idx);
                      }}
                      className={`relative aspect-[4/3] overflow-hidden border transition-colors cursor-pointer ${
                        !showVideo && idx === activeImgIdx
                          ? 'border-[#D4AF37]'
                          : 'border-white/10 opacity-70 hover:opacity-100'
                      }`}
                    >
                      <SafeImage
                        src={img.url}
                        alt={img.label || `View ${idx + 1}`}
                        className="w-full h-full object-cover"
                      />
                    </button>
                  ))}
                {product.videoUrl && (
                  <button
                    type="button"
                    onClick={() => setShowVideo(true)}
                    className={`relative aspect-[4/3] overflow-hidden border bg-[#0E0F14] flex flex-col items-center justify-center gap-1 transition-colors cursor-pointer ${
                      showVideo
                        ? 'border-[#D4AF37] text-[#E8CF87]'
                        : 'border-white/10 text-[#ABA8A0] hover:border-[#D4AF37]/60'
                    }`}
                  >
                    <Film className="w-5 h-5" />
                    <span className="text-[10px] tracking-[0.12em] uppercase">Play Video</span>
                  </button>
                )}
              </div>
            )}
            <p className="text-xs text-[#8E8C85]">
              {showVideo
                ? `${product.name} · Live Stock Video Clip`
                : `${currentImg.label} · ${currentImg.view.toUpperCase()} view`}
            </p>
          </div>

          {/* Purchase Module */}
          <div className="lg:col-span-5 lg:sticky lg:top-[96px] space-y-6">
            <div>
              <div className="flex items-center gap-2 text-xs tracking-[0.16em] uppercase text-[#D4AF37]">
                <span>{product.brandName}</span>
                {product.referenceNumber && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono-tabular text-[#ABA8A0]">
                      {product.referenceNumber}
                    </span>
                  </>
                )}
              </div>
              <h1 className="mt-2 font-display text-3xl sm:text-5xl font-medium text-[#F5F3EE] leading-tight">
                {product.name}
              </h1>
              {product.model && <p className="mt-1.5 text-sm text-[#ABA8A0]">{product.model}</p>}
            </div>

            {/* Boutique Collection Notice */}
            <div className="p-3.5 border border-[#D4AF37]/30 bg-[#D4AF37]/6">
              <p className="text-[10px] uppercase tracking-[0.16em] text-[#D4AF37]">
                {product.price >= 300000
                  ? 'Executive Signature Reserve'
                  : product.isReadyStock
                    ? 'In-Hand Ready Stock'
                    : product.brandId === 'mvwc-ladies'
                      ? 'Ladies Fashion Collection'
                      : 'Luxury Watch House · Signature Collection'}
              </p>
              <p className="mt-1 text-xs text-[#D6D3CB]">
                {product.isReadyStock
                  ? 'Actual stock photograph & live video supplied directly by Mr. Victory. Confirmed before dispatch.'
                  : product.price >= 300000
                    ? 'Flagship reserve piece curated by Luxury Watch House (owned by Mr. Victory). Insured nationwide delivery.'
                    : product.brandId === 'mvwc-ladies'
                      ? 'Curated ladies beaded, gold-tone & iced rhinestone/CZ fashion timepiece.'
                      : 'Curated reference edition by Luxury Watch House. Final finish & live stock confirmed before bank transfer.'}
              </p>
            </div>

            {/* Price & Availability */}
            <div className="py-5 border-y border-white/10">
              <div className="flex items-baseline justify-between gap-4">
                <div>
                  <p className="font-mono-tabular text-3xl sm:text-4xl text-[#E8CF87]">
                    {product.price > 0 ? formatNaira(lineTotal) : 'Price on Review'}
                  </p>
                  {product.price > 0 && quantity > 1 && (
                    <p className="mt-1 font-mono-tabular text-xs text-[#ABA8A0]">
                      {formatNaira(product.price)} × {quantity} watches
                    </p>
                  )}
                  {isLowBudgetWatch({
                    productId: product.id,
                    unitPrice: product.price,
                    tier: product.priceTier,
                  }) && (
                    <p className="mt-1 font-mono-tabular text-xs text-[#D4AF37]">
                      + {formatNaira(LOW_BUDGET_DELIVERY_FEE_NGN)} flat delivery fee per order
                    </p>
                  )}
                </div>
                <span className={`text-xs tracking-[0.06em] ${availabilityColorClass(product.availability)}`}>
                  {availabilityLabel(product.availability)}
                </span>
              </div>
              <p className="mt-2 text-xs text-[#8E8C85] tabular-nums">
                {product.isReadyStock
                  ? `Nigerian Naira (NGN) · Ready Stock · Stock available: ${product.stockQuantity} · ${product.condition}`
                  : product.price >= 300000
                    ? `Nigerian Naira (NGN) · Executive Reserve · Stock available: ${product.stockQuantity} · ${product.condition}`
                    : product.brandId === 'mvwc-ladies'
                      ? `Nigerian Naira (NGN) · Ladies Collection · Stock available: ${product.stockQuantity} · ${product.condition}`
                      : `Nigerian Naira (NGN) · Signature Collection · Final finish & stock confirmed before transfer · ${product.condition}`}
              </p>
            </div>

            {product.availableColors && product.availableColors.length > 0 && (
              <div>
                <p className="text-[11px] tracking-[0.16em] uppercase text-[#8E8C85] mb-2.5">
                  Finish / Strap Option
                </p>
                <div className="flex flex-wrap gap-2">
                  {product.availableColors.map((color) => (
                    <button
                      key={color}
                      type="button"
                      onClick={() => setSelectedColor(color)}
                      className={`px-3.5 py-2 text-xs border transition-colors cursor-pointer ${
                        selectedColor === color
                          ? 'border-[#D4AF37] bg-[#D4AF37]/12 text-[#F5F3EE]'
                          : 'border-white/12 text-[#ABA8A0] hover:border-white/30'
                      }`}
                    >
                      {color}
                    </button>
                  ))}
                </div>
              </div>
            )}

            <div className="space-y-3">
              <div className="flex items-stretch gap-3">
                <div className="flex items-center border border-white/15 bg-[#0D0E12]">
                  <button
                    type="button"
                    aria-label="Decrease quantity"
                    onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                    className="w-11 h-12 flex items-center justify-center text-[#ABA8A0] hover:text-[#F5F3EE] cursor-pointer"
                  >
                    <Minus className="w-4 h-4" />
                  </button>
                  <span className="w-10 text-center font-mono-tabular text-sm text-[#F5F3EE]">
                    {quantity}
                  </span>
                  <button
                    type="button"
                    aria-label="Increase quantity"
                    onClick={() => setQuantity((q) => Math.min(maxQty, q + 1))}
                    className="w-11 h-12 flex items-center justify-center text-[#ABA8A0] hover:text-[#F5F3EE] cursor-pointer"
                  >
                    <Plus className="w-4 h-4" />
                  </button>
                </div>

                <button
                  type="button"
                  disabled={isOutOfStock}
                  onClick={handleAdd}
                  className={`flex-1 h-12 px-6 text-xs font-semibold tracking-[0.16em] uppercase flex items-center justify-center gap-2 transition-colors cursor-pointer ${
                    isOutOfStock
                      ? 'bg-white/5 text-[#6E6D68] border border-white/10 cursor-not-allowed'
                      : addedFeedback
                        ? 'bg-[#2C4A38] text-[#B9E8C9] border border-[#4CA66E]/40'
                        : 'bg-[#D4AF37] text-[#070709] hover:bg-[#E8CF87]'
                  }`}
                >
                  {addedFeedback ? (
                    <>
                      <Check className="w-4 h-4" />
                      Added to Bag
                    </>
                  ) : isOutOfStock ? (
                    'Sold Out'
                  ) : product.price > 0 ? (
                    `Add to Bag · ${formatNaira(lineTotal)}`
                  ) : (
                    'Add to Shopping Bag'
                  )}
                </button>
              </div>

              {!isOutOfStock && (
                <button
                  type="button"
                  onClick={handleBuyNow}
                  className="w-full h-11 border border-[#D4AF37]/50 text-xs font-semibold tracking-[0.16em] uppercase text-[#E8CF87] hover:bg-[#D4AF37]/12 transition-colors cursor-pointer"
                >
                  {product.price > 0
                    ? `Buy Now · ${formatNaira(lineTotal)}`
                    : 'Buy Now · Bank Transfer'}
                </button>
              )}
            </div>

            <p className="text-xs text-[#ABA8A0] leading-relaxed">{product.description}</p>

            <div className="space-y-3 pt-4 border-t border-white/10 text-xs text-[#ABA8A0]">
              <div className="flex items-start gap-3">
                <Truck className="w-4 h-4 text-[#D4AF37] shrink-0 mt-0.5" />
                <div>
                  <p className="text-[#F5F3EE] font-medium">Nigeria Delivery</p>
                  <p className="mt-0.5 text-[#9C9A93]">{product.deliveryInfo}</p>
                </div>
              </div>
              <div className="flex items-start gap-3">
                <ShieldCheck className="w-4 h-4 text-[#D4AF37] shrink-0 mt-0.5" />
                <div>
                  <p className="text-[#F5F3EE] font-medium">Authenticity &amp; Notes</p>
                  <p className="mt-0.5 text-[#9C9A93]">{product.authenticityInfo}</p>
                  {product.warrantyInfo && (
                    <p className="mt-1 text-[#8E8C85]">{product.warrantyInfo}</p>
                  )}
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Specifications */}
        <section className="mt-20 pt-14 border-t border-white/10">
          <h2 className="font-display text-3xl font-medium text-[#F5F3EE] mb-8">
            Timepiece Specifications
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 border-t border-l border-white/10">
            {specs.map((s) => (
              <div key={s.label} className="p-5 border-r border-b border-white/10 bg-[#0B0C10]">
                <p className="text-[11px] tracking-[0.14em] uppercase text-[#8E8C85]">{s.label}</p>
                <p className="mt-1.5 text-sm text-[#F5F3EE]">{s.value}</p>
              </div>
            ))}
          </div>
        </section>

        {/* Related */}
        {relatedProducts.length > 0 && (
          <section className="mt-20 pt-14 border-t border-white/10">
            <h2 className="font-display text-3xl font-medium text-[#F5F3EE] mb-8">
              More Timepieces
            </h2>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {relatedProducts.slice(0, 3).map((rel, idx) => (
                <ProductCard
                  key={rel.id}
                  product={rel}
                  index={idx}
                  onViewDetails={(p) => {
                    setActiveImgIdx(0);
                    onViewProduct(p);
                  }}
                  onAddToCart={(p) => onAddToCart(p, p.availableColors?.[0] || 'Standard', 1)}
                />
              ))}
            </div>
          </section>
        )}
      </div>

      {/* Mobile sticky buy bar */}
      <div className="lg:hidden fixed bottom-0 left-0 right-0 z-40 bg-[#090A0D]/95 backdrop-blur-md border-t border-white/12 px-4 py-3 flex items-center justify-between gap-3">
        <div className="min-w-0">
          <p className="text-xs text-[#ABA8A0] truncate">{product.name}</p>
          <p className="font-mono-tabular text-sm text-[#E8CF87]">
            {product.price > 0
              ? quantity > 1
                ? `${formatNaira(lineTotal)} (${quantity} × ${formatNaira(product.price)})`
                : formatNaira(lineTotal)
              : 'Price on review'}
          </p>
        </div>
        <button
          type="button"
          disabled={isOutOfStock}
          onClick={handleAdd}
          className="h-10 px-5 bg-[#D4AF37] text-[#070709] text-xs font-semibold tracking-[0.12em] uppercase shrink-0 cursor-pointer disabled:opacity-40"
        >
          {addedFeedback ? 'Added' : 'Add to Bag'}
        </button>
      </div>

      <AnimatePresence>
        {zoomModalOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setZoomModalOpen(false)}
            className="fixed inset-0 z-[90] bg-black/95 flex items-center justify-center p-4 sm:p-8"
          >
            <button
              type="button"
              aria-label="Close zoom view"
              onClick={() => setZoomModalOpen(false)}
              className="absolute top-5 right-5 w-11 h-11 flex items-center justify-center border border-white/20 text-[#F5F3EE] hover:border-[#D4AF37] cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
            <div
              onClick={(e) => e.stopPropagation()}
              className="max-w-5xl w-full max-h-[85vh] overflow-hidden border border-white/10"
            >
              <SafeImage
                src={currentImg.url}
                alt={currentImg.label || product.name}
                className="w-full h-full max-h-[85vh] object-contain bg-black"
              />
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
