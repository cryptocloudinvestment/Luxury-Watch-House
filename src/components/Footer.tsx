import type { ReactNode } from 'react';
import type { WebsiteSettings } from '../../shared/types';
import { MVWC_MEDIA } from '../lib/catalogData';

interface FooterProps {
  settings: WebsiteSettings;
  onNavigate: (view: 'home' | 'shop' | 'brands' | 'about' | 'contact' | 'track_order' | 'admin') => void;
  onOpenPrivacy: () => void;
  showAdminButton?: boolean;
  installAction?: ReactNode;
}

export function Footer({
  settings,
  onNavigate,
  onOpenPrivacy,
  showAdminButton = false,
  installAction,
}: FooterProps) {
  return (
    <footer className="bg-[#050507] border-t border-white/10 text-[#ABA8A0]">
      <div className="max-w-[1320px] mx-auto px-5 sm:px-8 py-14 sm:py-16">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-10">
          <div className="md:col-span-5">
            <div className="flex items-center gap-3">
              <img
                src={MVWC_MEDIA.appIcon}
                alt="Luxury Watch House emblem"
                referrerPolicy="no-referrer"
                className="w-9 h-9 rounded-[6px] object-cover border border-[#D4AF37]/30"
              />
              <div>
                <p className="font-display text-lg tracking-[0.12em] text-[#F5F3EE]">
                  {settings.businessName}
                </p>
                <p className="text-[11px] tracking-[0.18em] text-[#D4AF37] uppercase">
                  {settings.tagline}
                </p>
              </div>
            </div>
            <p className="mt-5 text-xs leading-relaxed text-[#8E8C85] max-w-sm">
              Independent watch boutique serving customers across Nigeria with all prices in
              Nigerian Naira (₦). No account required to browse or order — pay via Access Bank
              transfer with independent verification.
            </p>
          </div>

          <div className="md:col-span-4">
            <p className="text-[11px] tracking-[0.2em] uppercase text-[#F5F3EE] mb-4">
              Boutique Navigation
            </p>
            <div className="grid grid-cols-2 gap-y-2.5 gap-x-4 text-xs">
              <button type="button" onClick={() => onNavigate('home')} className="text-left hover:text-[#D4AF37] transition-colors cursor-pointer">
                Home
              </button>
              <button type="button" onClick={() => onNavigate('shop')} className="text-left hover:text-[#D4AF37] transition-colors cursor-pointer">
                Shop Watches
              </button>
              <button type="button" onClick={() => onNavigate('brands')} className="text-left hover:text-[#D4AF37] transition-colors cursor-pointer">
                Brands Directory
              </button>
              <button type="button" onClick={() => onNavigate('about')} className="text-left hover:text-[#D4AF37] transition-colors cursor-pointer">
                About Us
              </button>
              <button type="button" onClick={() => onNavigate('track_order')} className="text-left text-[#E8CF87] hover:text-[#D4AF37] transition-colors cursor-pointer">
                My Orders (Paid &amp; Pending)
              </button>
              <button type="button" onClick={() => onNavigate('contact')} className="text-left hover:text-[#D4AF37] transition-colors cursor-pointer">
                Contact &amp; Custom
              </button>
              <button type="button" onClick={onOpenPrivacy} className="text-left hover:text-[#D4AF37] transition-colors cursor-pointer">
                Privacy Notice
              </button>
            </div>
          </div>

          <div className="md:col-span-3">
            <p className="text-[11px] tracking-[0.2em] uppercase text-[#F5F3EE] mb-4">
              Service &amp; Custom Watches
            </p>
            <div className="space-y-2 text-xs text-[#8E8C85]">
              {settings.contactEmail && <p>{settings.contactEmail}</p>}
              <p className="text-[#E8CF87] font-medium">
                {settings.contactPhone || '08107753090'} (Call &amp; WhatsApp)
              </p>
              <p className="text-[11px]">
                Customer service, order verification &amp; customized watch requests
              </p>
              {settings.showroomLocation && <p>{settings.showroomLocation}</p>}
              <p className="pt-1">{settings.businessHours}</p>
            </div>
          </div>
        </div>

        <div className="mt-12 pt-6 border-t border-white/8 flex flex-col sm:flex-row items-center justify-between gap-3 text-[11px] text-[#6E6D68]">
          <p>
            © {new Date().getFullYear()} {settings.businessName} ({settings.shortName}). All rights
            reserved.
          </p>
          <div className="flex flex-wrap items-center justify-center gap-4 sm:gap-5">
            {installAction}
            {showAdminButton && (
              <button
                type="button"
                onClick={() => onNavigate('admin')}
                className="px-3 py-1.5 border border-[#D4AF37]/40 text-[#E8CF87] hover:bg-[#D4AF37] hover:text-[#070709] tracking-[0.12em] uppercase transition-colors cursor-pointer"
              >
                Admin Dashboard
              </button>
            )}
          </div>
        </div>
      </div>
    </footer>
  );
}
