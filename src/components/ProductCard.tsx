import { useState } from 'react';
import { Check, Film, Plus } from 'lucide-react';
import { motion } from 'motion/react';
import type { ProductRecord } from '../../shared/types';
import { availabilityColorClass, availabilityLabel, formatNaira } from '../lib/format';
import { SafeImage } from './SafeImage';

interface ProductCardProps {
  product: ProductRecord;
  index?: number;
  onViewDetails: (product: ProductRecord) => void;
  onAddToCart: (product: ProductRecord) => void;
}

export function ProductCard({
  product,
  index = 0,
  onViewDetails,
  onAddToCart,
}: ProductCardProps) {
  const [justAdded, setJustAdded] = useState(false);
  const coverImage = product.images[0]?.url || '';
  const isOutOfStock =
    product.availability === 'out_of_stock' ||
    (product.availability !== 'by_request' && product.stockQuantity <= 0);

  const handleQuickAdd = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (isOutOfStock) return;
    onAddToCart(product);
    setJustAdded(true);
    window.setTimeout(() => setJustAdded(false), 1400);
  };

  return (
    <motion.article
      initial={{ opacity: 0, y: 24 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, amount: 0.1 }}
      transition={{ duration: 0.6, delay: Math.min(index * 0.045, 0.28), ease: [0.16, 1, 0.3, 1] }}
      whileHover={{ y: -3 }}
      className="group relative flex flex-col bg-[#0C0D11] border border-white/8 hover:border-[#D4AF37]/40 transition-colors duration-500 overflow-hidden"
    >
      {/* Expanding gold hairline top accent on hover */}
      <span
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-0 h-[1.5px] z-20 origin-center scale-x-0 group-hover:scale-x-100 transition-transform duration-500 ease-[cubic-bezier(0.16,1,0.3,1)] bg-gradient-to-r from-transparent via-[#F0D98F] to-transparent"
      />

      {/* Image or Live Video Container */}
      <button
        type="button"
        onClick={() => onViewDetails(product)}
        className="relative aspect-[4/3] w-full overflow-hidden bg-[#08090C] cursor-pointer text-left focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[#D4AF37]"
      >
        {coverImage ? (
          <SafeImage
            src={coverImage}
            alt={`${product.brandName} ${product.name}`}
            fallbackLabel={product.name}
            className="w-full h-full object-cover transition-transform duration-700 ease-[cubic-bezier(0.16,1,0.3,1)] group-hover:scale-107"
          />
        ) : product.videoUrl ? (
          <video
            src={product.videoUrl}
            muted
            loop
            playsInline
            autoPlay
            preload="metadata"
            aria-label={`${product.brandName} ${product.name} video preview`}
            className="w-full h-full object-cover transition-transform duration-700 ease-[cubic-bezier(0.16,1,0.3,1)] group-hover:scale-105"
          />
        ) : (
          <SafeImage
            src=""
            alt={`${product.brandName} ${product.name}`}
            fallbackLabel={product.name}
            className="w-full h-full object-cover"
          />
        )}
        {product.videoUrl && (
          <span className="absolute top-3 left-3 z-10 inline-flex items-center gap-1 px-2 py-0.5 bg-black/75 border border-[#D4AF37]/45 text-[9px] tracking-[0.14em] uppercase text-[#E8CF87] backdrop-blur-sm">
            <Film className="w-2.5 h-2.5" />
            Video
          </span>
        )}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 -translate-x-full group-hover:translate-x-full transition-transform duration-1000 ease-[cubic-bezier(0.22,1,0.36,1)] bg-[linear-gradient(110deg,transparent_25%,rgba(242,222,159,0.2)_50%,transparent_75%)]"
        />
        <div className="pointer-events-none absolute inset-x-0 bottom-0 h-20 bg-gradient-to-t from-[#0C0D11] via-[#0C0D11]/30 to-transparent" />
      </button>

      {/* Card Content */}
      <div className="flex flex-col flex-1 p-5 sm:p-6">
        <div className="flex items-center justify-between gap-2 text-[11px] tracking-[0.14em] uppercase text-[#ABA8A0]">
          <span className="truncate">{product.brandName}</span>
          {product.referenceNumber && (
            <span className="font-mono-tabular text-[#8E8C85] shrink-0">
              {product.referenceNumber}
            </span>
          )}
        </div>

        <button
          type="button"
          onClick={() => onViewDetails(product)}
          className="mt-2 text-left cursor-pointer focus-visible:outline-none"
        >
          <h3 className="font-display text-2xl font-medium text-[#F5F3EE] group-hover:text-[#E8CF87] transition-colors duration-300 leading-tight">
            {product.name}
          </h3>
        </button>

        <div className="mt-2 flex items-center gap-2 text-xs text-[#9C9A93]">
          <span>{product.caseDiameter || 'Standard'}</span>
          <span aria-hidden="true">·</span>
          <span className={availabilityColorClass(product.availability)}>
            {availabilityLabel(product.availability)}
          </span>
        </div>

        {/* Naira Price Row */}
        <div className="mt-4 pt-4 border-t border-white/8 flex items-end justify-between gap-3">
          <p className="font-mono-tabular text-lg sm:text-xl text-[#E8CF87]">
            {product.price > 0 ? formatNaira(product.price) : 'Price on Review'}
          </p>
          {product.price >= 300000 ? (
            <span className="text-[10px] tracking-[0.08em] uppercase text-[#E8CF87] shrink-0">
              Executive Reserve
            </span>
          ) : product.isReadyStock ? (
            <span className="text-[10px] tracking-[0.08em] uppercase text-[#E8CF87] shrink-0">
              Ready Stock
            </span>
          ) : product.affordableOnly ? (
            <span className="text-[10px] tracking-[0.08em] uppercase text-[#E8CF87] shrink-0">
              Ladies Collection
            </span>
          ) : product.priceTier === 'affordable' ? (
            <span className="text-[10px] tracking-[0.08em] uppercase text-[#D4AF37] shrink-0">
              Signature Ed.
            </span>
          ) : product.isStudioPreview ? (
            <span className="text-[11px] text-[#8E8C85] shrink-0">Showcase</span>
          ) : product.availability === 'by_request' ? (
            <span className="text-[10px] tracking-[0.08em] uppercase text-[#8E8C85] shrink-0">
              Curated Order
            </span>
          ) : null}
        </div>

        {/* Actions */}
        <div className="mt-5 grid grid-cols-2 gap-2.5">
          <motion.button
            type="button"
            whileTap={{ scale: 0.97 }}
            onClick={() => onViewDetails(product)}
            className="h-10 px-3 border border-white/15 text-xs tracking-[0.12em] uppercase text-[#F5F3EE] hover:border-[#D4AF37]/60 hover:text-[#E8CF87] transition-colors cursor-pointer whitespace-nowrap"
          >
            View Details
          </motion.button>
          <motion.button
            type="button"
            whileTap={{ scale: 0.97 }}
            disabled={isOutOfStock}
            onClick={handleQuickAdd}
            className={`h-10 px-3 text-xs tracking-[0.12em] uppercase font-medium flex items-center justify-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap ${
              isOutOfStock
                ? 'bg-white/5 text-[#6E6D68] border border-white/8 cursor-not-allowed'
                : justAdded
                  ? 'bg-[#2C4A38] text-[#B9E8C9] border border-[#4CA66E]/40'
                  : 'bg-[#D4AF37] text-[#070709] hover:bg-[#E8CF87]'
            }`}
          >
            {justAdded ? (
              <>
                <Check className="w-3.5 h-3.5" />
                Added
              </>
            ) : isOutOfStock ? (
              'Sold Out'
            ) : (
              <>
                <Plus className="w-3.5 h-3.5" />
                Add to Bag
              </>
            )}
          </motion.button>
        </div>
      </div>
    </motion.article>
  );
}
