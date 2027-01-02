import type { ReactNode } from 'react';
import { useEffect, useState } from 'react';
import { Menu, Moon, Search, ShoppingBag, Sun, X } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { MVWC_MEDIA } from '../lib/catalogData';
import type { ThemeMode } from '../hooks/useTheme';
import { VoiceGreetingToggle, VoiceReplayButton } from './VoiceGreetingToggle';

interface NavbarProps {
  activeView: 'hero' | 'home' | 'shop' | 'brands' | 'brand' | 'about' | 'contact' | 'product' | 'style_family' | 'checkout' | 'track_order' | 'admin';
  onNavigate: (view: 'home' | 'shop' | 'brands' | 'about' | 'contact' | 'track_order', sectionId?: string) => void;
  onOpenSearch: () => void;
  onOpenCart: () => void;
  cartCount: number;
  myOrdersCount?: number;
  shortName: string;
  installAction?: ReactNode;
  theme?: ThemeMode;
  onToggleTheme?: () => void;
  voiceEnabled: boolean;
  voiceSupported: boolean;
  voiceSpeaking: boolean;
  voiceReplayAvailable: boolean;
  onToggleVoice: () => void;
  onReplayVoice: () => void;
}

export function Navbar({
  activeView,
  onNavigate,
  onOpenSearch,
  onOpenCart,
  cartCount,
  myOrdersCount = 0,
  shortName,
  installAction,
  theme = 'dark',
  onToggleTheme,
  voiceEnabled,
  voiceSupported,
  voiceSpeaking,
  voiceReplayAvailable,
  onToggleVoice,
  onReplayVoice,
}: NavbarProps) {
  const [scrolled, setScrolled] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 36);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  const navItems: Array<{ label: string; view: 'home' | 'shop' | 'brands' | 'about' | 'contact' | 'track_order'; sectionId?: string }> = [
    { label: 'Home', view: 'home' },
    { label: 'Shop Watches', view: 'shop' },
    { label: 'Brands', view: 'brands' },
    { label: 'My Orders', view: 'track_order' },
    { label: 'About', view: 'about' },
    { label: 'Contact', view: 'contact' },
  ];

  const handleLink = (view: 'home' | 'shop' | 'brands' | 'about' | 'contact' | 'track_order', sectionId?: string) => {
    setMobileOpen(false);
    onNavigate(view, sectionId);
  };

  const isOverDarkHero = !scrolled && activeView === 'hero';

  return (
    <header
      data-keep-dark={isOverDarkHero ? 'true' : undefined}
      className={`fixed top-0 left-0 right-0 z-50 transition-all duration-300 ${
        !isOverDarkHero
          ? 'bg-[#070709]/95 backdrop-blur-md border-b border-white/10'
          : 'bg-gradient-to-b from-[#070709]/85 via-[#070709]/45 to-transparent border-b border-transparent'
      }`}
    >
      <div className="max-w-[1320px] mx-auto px-4 sm:px-6 lg:px-8 h-[68px] flex items-center justify-between gap-4">
        {/* Brand Wordmark */}
        <button
          type="button"
          onClick={() => handleLink('home')}
          className="flex items-center gap-3 whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[#D4AF37]"
        >
          <img
            src={MVWC_MEDIA.appIcon}
            alt="Luxury Watch House"
            className="w-8 h-8 rounded-[6px] object-cover border border-[#D4AF37]/35 shrink-0"
          />
          <div className="flex flex-col leading-none">
            <span className="font-display text-base sm:text-lg font-semibold tracking-[0.14em] text-[#F5F3EE]">
              {shortName || 'LWH'}
            </span>
            <span className="hidden sm:block text-[9px] tracking-[0.18em] text-[#D4AF37] uppercase mt-0.5">
              Luxury Watch House
            </span>
          </div>
        </button>

        {/* Desktop Nav Links */}
        <nav aria-label="Primary navigation" className="hidden lg:flex items-center gap-7">
          {navItems.map((item) => {
            const isActive =
              !item.sectionId &&
              ((item.view === 'home' && activeView === 'home') ||
                (item.view === 'shop' && activeView === 'shop') ||
                (item.view === 'brands' && (activeView === 'brands' || activeView === 'brand')) ||
                (item.view === 'track_order' && activeView === 'track_order') ||
                (item.view === 'about' && activeView === 'about') ||
                (item.view === 'contact' && activeView === 'contact'));
            return (
              <button
                key={item.label}
                type="button"
                onClick={() => handleLink(item.view, item.sectionId)}
                className={`relative text-[13px] tracking-[0.06em] whitespace-nowrap shrink-0 transition-colors cursor-pointer py-1 inline-flex items-center gap-1.5 ${
                  isActive ? 'text-[#D4AF37]' : 'text-[#D6D3CB] hover:text-[#F5F3EE]'
                }`}
              >
                {item.label}
                {item.view === 'track_order' && myOrdersCount > 0 && (
                  <span className="px-1.5 py-0.5 text-[10px] leading-none font-mono-tabular bg-[#D4AF37] text-[#070709] font-semibold">
                    {myOrdersCount}
                  </span>
                )}
                {isActive && (
                  <motion.span
                    layoutId="mvwc-nav-underline"
                    className="absolute left-0 right-0 -bottom-0.5 h-px bg-[#D4AF37]"
                    transition={{ duration: 0.25, ease: [0.16, 1, 0.3, 1] }}
                  />
                )}
              </button>
            );
          })}
        </nav>

        {/* Right Actions: Install, Theme, Search, Bag, Mobile Menu */}
        <div className="flex items-center gap-1.5 sm:gap-2.5 shrink-0">
          {installAction && <div className="hidden md:flex items-center">{installAction}</div>}

          {onToggleTheme && (
            <button
              type="button"
              onClick={onToggleTheme}
              aria-label={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
              title={theme === 'dark' ? 'Light mode' : 'Dark mode'}
              className="w-10 h-10 flex items-center justify-center text-[#D6D3CB] hover:text-[#D4AF37] transition-colors cursor-pointer"
            >
              {theme === 'dark' ? (
                <Sun className="w-[18px] h-[18px] stroke-[1.6]" />
              ) : (
                <Moon className="w-[18px] h-[18px] stroke-[1.6]" />
              )}
            </button>
          )}

          <div className="hidden sm:flex items-center gap-1">
            <VoiceGreetingToggle
              enabled={voiceEnabled}
              supported={voiceSupported}
              speaking={voiceSpeaking}
              onToggle={onToggleVoice}
              className="inline-flex w-10 h-10"
            />
            <VoiceReplayButton
              enabled={voiceEnabled}
              supported={voiceSupported}
              available={voiceReplayAvailable}
              onReplay={onReplayVoice}
              className="w-10 h-10"
            />
          </div>

          <button
            type="button"
            onClick={onOpenSearch}
            aria-label="Search watches"
            className="w-10 h-10 flex items-center justify-center text-[#D6D3CB] hover:text-[#D4AF37] transition-colors cursor-pointer"
          >
            <Search className="w-[18px] h-[18px] stroke-[1.6]" />
          </button>

          <button
            type="button"
            onClick={onOpenCart}
            aria-label={`Shopping bag, ${cartCount} item${cartCount === 1 ? '' : 's'}`}
            className="relative h-10 px-2.5 flex items-center gap-2 text-[#F5F3EE] hover:text-[#D4AF37] transition-colors cursor-pointer"
          >
            <ShoppingBag className="w-[18px] h-[18px] stroke-[1.6]" />
            <motion.span
              key={cartCount}
              initial={{ scale: 0.7 }}
              animate={{ scale: 1 }}
              transition={{ duration: 0.2 }}
              className="text-xs font-mono-tabular min-w-[18px] text-center"
            >
              {cartCount}
            </motion.span>
          </button>

          <button
            type="button"
            onClick={() => setMobileOpen((prev) => !prev)}
            aria-label={mobileOpen ? 'Close menu' : 'Open menu'}
            className="lg:hidden w-10 h-10 flex items-center justify-center text-[#F5F3EE] cursor-pointer"
          >
            {mobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>
      </div>

      {/* Mobile Drawer */}
      <AnimatePresence>
        {mobileOpen && (
          <motion.div
            initial={{ opacity: 0, y: -12 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -12 }}
            transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
            className="lg:hidden bg-[#0A0B0E] border-b border-white/10 px-5 pt-4 pb-6"
          >
            <p className="text-[11px] tracking-[0.2em] text-[#D4AF37] uppercase mb-1">
              LUXURY WATCH HOUSE
            </p>
            <p className="text-[10px] tracking-[0.18em] text-[#8E8C85] uppercase mb-4">
              OWNED BY MR. VICTORY · Nigeria (₦)
            </p>
            {installAction && <div className="mb-4">{installAction}</div>}
            {onToggleTheme && (
              <button
                type="button"
                onClick={onToggleTheme}
                className="mb-3 w-full h-10 px-3 border border-[#D4AF37]/35 flex items-center justify-between text-xs tracking-[0.12em] uppercase text-[#E8CF87] hover:bg-[#D4AF37]/10 transition-colors cursor-pointer"
              >
                <span>{theme === 'dark' ? 'Switch to Light Mode' : 'Switch to Dark Mode'}</span>
                {theme === 'dark' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
              </button>
            )}
            <div className="mb-3 flex items-center gap-2">
              <VoiceGreetingToggle
                enabled={voiceEnabled}
                supported={voiceSupported}
                speaking={voiceSpeaking}
                onToggle={onToggleVoice}
                showLabel
                className="inline-flex flex-1 h-10 px-3 border border-[#D4AF37]/35 justify-between text-xs tracking-[0.12em] uppercase text-[#E8CF87] hover:bg-[#D4AF37]/10"
              />
              <VoiceReplayButton
                enabled={voiceEnabled}
                supported={voiceSupported}
                available={voiceReplayAvailable}
                onReplay={onReplayVoice}
                className="w-10 h-10 border border-[#D4AF37]/35 text-[#E8CF87] hover:bg-[#D4AF37]/10"
              />
            </div>
            <div className="flex flex-col divide-y divide-white/8">
              {navItems.map((item) => (
                <button
                  key={item.label}
                  type="button"
                  onClick={() => handleLink(item.view, item.sectionId)}
                  className="py-3.5 text-left text-sm tracking-[0.06em] text-[#F5F3EE] hover:text-[#D4AF37] transition-colors cursor-pointer flex items-center justify-between"
                >
                  <span>{item.label}</span>
                  {item.view === 'track_order' && myOrdersCount > 0 && (
                    <span className="px-2 py-0.5 text-[10px] leading-none font-mono-tabular bg-[#D4AF37] text-[#070709] font-semibold">
                      {myOrdersCount}
                    </span>
                  )}
                </button>
              ))}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </header>
  );
}
