import { useState } from 'react';
import { Mail, MapPin, MessageCircle, Phone, Search, X } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import type { ProductRecord, WebsiteSettings } from '../../shared/types';
import { MVWC_MEDIA } from '../lib/catalogData';
import { formatMoney } from '../lib/format';
import { SafeImage } from './SafeImage';

export function AboutView({ settings }: { settings: WebsiteSettings }) {
  return (
    <div className="min-h-screen bg-[#070709] pt-[96px] pb-24">
      <div className="max-w-[1160px] mx-auto px-5 sm:px-8">
        <p className="text-xs tracking-[0.22em] text-[#D4AF37] uppercase mb-3">
          {settings.businessName}
        </p>
        <h1 className="font-display text-4xl sm:text-6xl font-medium text-[#F5F3EE] max-w-3xl leading-tight text-balance">
          {settings.aboutHeading}
        </h1>

        <div className="mt-12 grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
          <div className="lg:col-span-6 border border-white/10 overflow-hidden">
            <SafeImage
              src={MVWC_MEDIA.macroMovement}
              alt="Mechanical watch exhibition movement"
              className="w-full aspect-[4/3] object-cover"
            />
          </div>
          <div className="lg:col-span-6 space-y-5 text-sm sm:text-[15px] text-[#ABA8A0] leading-relaxed">
            <p>{settings.aboutBody}</p>
            <p>
              Our online platform is designed for effortless discovery across mobile and desktop
              devices. Clients browse curated listings, inspect multi-angle photography, and submit
              orders without creating an account. Every order is reviewed personally before
              confirmation and courier dispatch.
            </p>
            <div className="pt-4 border-t border-white/10 text-xs text-[#8E8C85]">
              {settings.tagline}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

export function ContactView({ settings }: { settings: WebsiteSettings }) {
  const cleanPhone = settings.contactPhone.trim() || '08107753090';
  const cleanWhatsapp = (settings.whatsappNumber.replace(/[^\d]/g, '') || '2348107753090');

  return (
    <div className="min-h-screen bg-[#070709] pt-[96px] pb-24">
      <div className="max-w-[1000px] mx-auto px-5 sm:px-8">
        <p className="text-xs tracking-[0.22em] text-[#D4AF37] uppercase mb-3">
          Customer Service &amp; Custom Watches
        </p>
        <h1 className="font-display text-4xl sm:text-5xl font-medium text-[#F5F3EE]">
          Contact Luxury Watch House
        </h1>
        <p className="mt-4 text-sm text-[#ABA8A0] max-w-2xl leading-relaxed">
          Reach <strong className="text-[#F5F3EE]">LUXURY WATCH HOUSE</strong> (OWNED BY MR. VICTORY) on{' '}
          <strong className="text-[#E8CF87]">{cleanPhone}</strong> for customer service,
          post-payment receipt &amp; watch photo confirmation, and customized watch orders.
        </p>

        <div className="mt-10 grid grid-cols-1 sm:grid-cols-2 gap-5">
          {cleanWhatsapp && (
            <a
              href={`https://wa.me/${cleanWhatsapp}?text=${encodeURIComponent(
                `Hello Luxury Watch House (${cleanPhone}), I would like to reach customer service / order support.`,
              )}`}
              target="_blank"
              rel="noopener noreferrer"
              className="p-6 border border-[#D4AF37]/35 bg-[#0D0E12] hover:border-[#D4AF37] transition-colors"
            >
              <MessageCircle className="w-5 h-5 text-[#D4AF37] mb-3" />
              <p className="text-[11px] tracking-[0.14em] uppercase text-[#D4AF37]">
                WhatsApp · Service &amp; Orders
              </p>
              <p className="mt-1 text-base font-medium text-[#F5F3EE]">{cleanPhone}</p>
              <p className="mt-1 text-xs text-[#8E8C85]">
                Customer service &amp; Step 2 post-payment verification
              </p>
            </a>
          )}

          {cleanPhone && (
            <a
              href={`tel:${cleanPhone}`}
              className="p-6 border border-white/10 bg-[#0D0E12] hover:border-[#D4AF37]/50 transition-colors"
            >
              <Phone className="w-5 h-5 text-[#D4AF37] mb-3" />
              <p className="text-[11px] tracking-[0.14em] uppercase text-[#8E8C85]">
                Direct Call Line
              </p>
              <p className="mt-1 text-base font-medium text-[#F5F3EE]">{cleanPhone}</p>
              <p className="mt-1 text-xs text-[#8E8C85]">
                Same number for inquiries &amp; custom watch requests
              </p>
            </a>
          )}

          {settings.contactEmail && (
            <a
              href={`mailto:${settings.contactEmail}`}
              className="p-6 border border-white/10 bg-[#0D0E12] hover:border-[#D4AF37]/50 transition-colors"
            >
              <Mail className="w-5 h-5 text-[#D4AF37] mb-3" />
              <p className="text-[11px] tracking-[0.14em] uppercase text-[#8E8C85]">Email</p>
              <p className="mt-1 text-sm text-[#F5F3EE] break-all">{settings.contactEmail}</p>
            </a>
          )}

          {settings.showroomLocation && (
            <div className="p-6 border border-white/10 bg-[#0D0E12]">
              <MapPin className="w-5 h-5 text-[#D4AF37] mb-3" />
              <p className="text-[11px] tracking-[0.14em] uppercase text-[#8E8C85]">Location</p>
              <p className="mt-1 text-sm text-[#F5F3EE]">{settings.showroomLocation}</p>
            </div>
          )}
        </div>

        {/* Dedicated Customized Watch CTA */}
        <div className="mt-8 p-6 sm:p-7 border border-[#D4AF37]/35 bg-[#0C0D11] flex flex-col sm:flex-row sm:items-center justify-between gap-5">
          <div>
            <p className="text-[11px] tracking-[0.18em] uppercase text-[#D4AF37]">
              Bespoke &amp; Personalized Timepieces
            </p>
            <h2 className="font-display text-2xl sm:text-3xl text-[#F5F3EE] mt-1">
              Want a Customized Watch?
            </h2>
            <p className="mt-2 text-xs sm:text-sm text-[#ABA8A0] max-w-xl leading-relaxed">
              Send your custom dial, engraving, iced stone finish, or special color request directly
              to Mr. Victory on WhatsApp at <strong className="text-[#E8CF87]">{cleanPhone}</strong>.
            </p>
          </div>
          <a
            href={`https://wa.me/${cleanWhatsapp}?text=${encodeURIComponent(
              `Hello Luxury Watch House (${cleanPhone}), I would like to request a customized watch.`,
            )}`}
            target="_blank"
            rel="noopener noreferrer"
            className="h-12 px-6 bg-[#D4AF37] text-[#070709] text-xs font-semibold uppercase tracking-[0.12em] hover:bg-[#E8CF87] flex items-center justify-center gap-2 shrink-0"
          >
            <MessageCircle className="w-4 h-4" />
            Custom Watch WhatsApp
          </a>
        </div>

        <div className="mt-8 p-6 border border-white/10 bg-[#0B0C10] text-xs text-[#ABA8A0] space-y-2">
          <p className="text-[#F5F3EE] font-medium">Business Hours &amp; Delivery</p>
          <p>{settings.businessHours}</p>
          <p className="pt-2 text-[#8E8C85] leading-relaxed">{settings.deliveryInfo}</p>
        </div>
      </div>
    </div>
  );
}

interface SearchModalProps {
  open: boolean;
  products: ProductRecord[];
  onClose: () => void;
  onSelectProduct: (product: ProductRecord) => void;
  onSearchAll: (query: string) => void;
}

export function SearchModal({
  open,
  products,
  onClose,
  onSelectProduct,
  onSearchAll,
}: SearchModalProps) {
  const [query, setQuery] = useState('');

  const matches = query.trim()
    ? products
        .filter((p) =>
          `${p.brandName} ${p.name} ${p.model} ${p.referenceNumber} ${p.movementType}`
            .toLowerCase()
            .includes(query.trim().toLowerCase()),
        )
        .slice(0, 8)
    : products.slice(0, 6);

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={onClose}
          className="fixed inset-0 z-[80] bg-black/80 backdrop-blur-xs flex items-start justify-center pt-20 px-4"
        >
          <motion.div
            initial={{ opacity: 0, y: -16 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -16 }}
            transition={{ duration: 0.2 }}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-2xl bg-[#0A0B0F] border border-white/15 p-5 sm:p-6"
          >
            <form
              onSubmit={(e) => {
                e.preventDefault();
                onSearchAll(query.trim());
                onClose();
              }}
              className="flex items-center gap-3 pb-4 border-b border-white/12"
            >
              <Search className="w-5 h-5 text-[#D4AF37] shrink-0" />
              <input
                autoFocus
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search gold, iced, everyday, diver, or reference..."
                className="flex-1 bg-transparent text-sm sm:text-base text-[#F5F3EE] placeholder:text-[#6E6D68] focus:outline-none"
              />
              <button
                type="button"
                aria-label="Close search"
                onClick={onClose}
                className="text-[#8E8C85] hover:text-[#F5F3EE] cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </form>

            <div className="mt-4 divide-y divide-white/8 max-h-[55vh] overflow-y-auto">
              {matches.length > 0 ? (
                matches.map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => {
                      onSelectProduct(p);
                      onClose();
                    }}
                    className="w-full py-3 flex items-center gap-4 text-left hover:bg-white/4 px-2 transition-colors cursor-pointer"
                  >
                    <SafeImage
                      src={p.images[0]?.url}
                      alt={p.name}
                      className="w-14 h-12 object-cover border border-white/10 shrink-0"
                    />
                    <div className="flex-1 min-w-0">
                      <p className="text-[11px] uppercase tracking-[0.12em] text-[#8E8C85] truncate">
                        {p.brandName} · {p.referenceNumber}
                      </p>
                      <p className="font-display text-lg text-[#F5F3EE] truncate">{p.name}</p>
                    </div>
                    <span className="font-mono-tabular text-xs text-[#E8CF87] shrink-0">
                      {p.price > 0 ? formatMoney(p.price, 'NGN') : 'On review'}
                    </span>
                  </button>
                ))
              ) : (
                <p className="py-8 text-center text-sm text-[#8E8C85]">
                  No matching watches for &ldquo;{query}&rdquo;.
                </p>
              )}
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

export function PrivacyModal({
  open,
  notice,
  onClose,
}: {
  open: boolean;
  notice: string;
  onClose: () => void;
}) {
  return (
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={onClose}
          className="fixed inset-0 z-[85] bg-black/80 flex items-center justify-center p-5"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="max-w-lg w-full bg-[#0C0D11] border border-white/15 p-7"
          >
            <div className="flex items-center justify-between mb-4">
              <h2 className="font-display text-2xl text-[#F5F3EE]">Privacy Notice</h2>
              <button type="button" onClick={onClose} className="text-[#8E8C85] hover:text-[#F5F3EE] cursor-pointer">
                <X className="w-5 h-5" />
              </button>
            </div>
            <p className="text-sm text-[#ABA8A0] leading-relaxed">{notice}</p>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
