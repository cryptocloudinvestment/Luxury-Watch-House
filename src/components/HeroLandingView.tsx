import { useEffect, useState } from 'react';
import { ArrowRight } from 'lucide-react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import type { WebsiteSettings } from '../../shared/types';
import { MVWC_MEDIA } from '../lib/catalogData';

interface HeroLandingViewProps {
  settings: WebsiteSettings;
  onEnterStore: () => void;
  onEnterLiveStore: () => void;
}

const HERO_SLIDES = [
  {
    src: MVWC_MEDIA.heroWatch,
    label: 'Two-Tone Fluted',
    caption: 'Classic luxury prestige design',
  },
  {
    src: MVWC_MEDIA.fullGold,
    label: 'Full Gold Prestige',
    caption: 'Champagne gold fluted statement',
  },
  {
    src: MVWC_MEDIA.icedDiamond,
    label: 'Iced-Out Pavé',
    caption: 'Full diamond-style setting',
  },
  {
    src: MVWC_MEDIA.emeraldTwoTone,
    label: 'Emerald Two-Tone',
    caption: 'Deep green sunray fluted dial',
  },
  {
    src: MVWC_MEDIA.roseGoldSkeleton,
    label: 'Rose Gold Skeleton',
    caption: 'Openworked mechanical showcase',
  },
];

export function HeroLandingView({
  settings,
  onEnterStore,
  onEnterLiveStore,
}: HeroLandingViewProps) {
  const prefersReducedMotion = useReducedMotion();
  const [heroIndex, setHeroIndex] = useState(0);

  useEffect(() => {
    if (prefersReducedMotion) return;
    const id = window.setInterval(() => {
      setHeroIndex((prev) => (prev + 1) % HERO_SLIDES.length);
    }, 6000);
    return () => window.clearInterval(id);
  }, [prefersReducedMotion]);

  return (
    <section
      data-keep-dark="true"
      aria-label="Luxury Watch House showcase"
      className="relative min-h-[100svh] w-full flex items-center overflow-hidden bg-[#050507] text-[#F5F3EE]"
    >
      {/* Full-bleed animated watch photography background */}
      <div className="absolute inset-0">
        <AnimatePresence mode="wait">
          <motion.div
            key={heroIndex}
            initial={{ opacity: 0.15, scale: 1.04 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0.1, scale: 1.02 }}
            transition={{ duration: 1.15, ease: [0.22, 1, 0.36, 1] }}
            className="absolute inset-0"
          >
            <img
              src={HERO_SLIDES[heroIndex].src}
              alt={HERO_SLIDES[heroIndex].label}
              className="w-full h-full object-cover object-center animate-mvwc-ken-burns"
            />
          </motion.div>
        </AnimatePresence>

        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-24 left-1/4 w-[620px] h-[620px] rounded-full animate-mvwc-spotlight"
          style={{
            background:
              'radial-gradient(circle, rgba(212,175,55,0.16) 0%, rgba(212,175,55,0.03) 45%, transparent 72%)',
          }}
        />

        <div className="absolute inset-0 bg-gradient-to-r from-[#070709]/92 via-[#070709]/68 to-[#070709]/25" />
        <div className="absolute inset-0 bg-gradient-to-t from-[#070709] via-transparent to-[#070709]/55" />
        <div aria-hidden="true" className="pointer-events-none absolute inset-0 mvwc-vignette" />

        {/* Subtle rotating horology bezel ring accent */}
        <div
          aria-hidden="true"
          className="pointer-events-none hidden lg:block absolute right-[-8%] top-1/2 -translate-y-1/2 w-[580px] h-[580px] opacity-[0.09]"
        >
          <svg viewBox="0 0 400 400" className="w-full h-full animate-mvwc-slow-orbit">
            <circle cx="200" cy="200" r="188" fill="none" stroke="#D4AF37" strokeWidth="0.6" strokeDasharray="3 5" />
            <circle cx="200" cy="200" r="170" fill="none" stroke="#E8CF87" strokeWidth="0.8" />
            <circle cx="200" cy="200" r="142" fill="none" stroke="#D4AF37" strokeWidth="0.4" />
            {Array.from({ length: 60 }).map((_, i) => {
              const isHour = i % 5 === 0;
              const angle = (i * 6 * Math.PI) / 180;
              const r1 = isHour ? 156 : 162;
              const r2 = 170;
              const x1 = 200 + r1 * Math.cos(angle);
              const y1 = 200 + r1 * Math.sin(angle);
              const x2 = 200 + r2 * Math.cos(angle);
              const y2 = 200 + r2 * Math.sin(angle);
              return (
                <line
                  key={i}
                  x1={x1}
                  y1={y1}
                  x2={x2}
                  y2={y2}
                  stroke={isHour ? '#E8CF87' : '#D4AF37'}
                  strokeWidth={isHour ? 1.4 : 0.6}
                />
              );
            })}
          </svg>
        </div>
      </div>

      {/* Standalone hero content — tapping either CTA transitions into the main store */}
      <div className="relative z-10 max-w-[1320px] w-full mx-auto px-5 sm:px-8 pt-24 pb-12 sm:pb-16 flex flex-col justify-center">
        {settings.promoBannerEnabled && settings.promoBanner && (
          <motion.p
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6 }}
            className="mb-6 text-xs tracking-[0.14em] text-[#E8CF87]/90 uppercase max-w-2xl"
          >
            {settings.promoBanner}
          </motion.p>
        )}

        <motion.p
          initial={{ opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.65, delay: 0.06 }}
          className="text-xs sm:text-[13px] tracking-[0.28em] uppercase mb-4 font-medium mvwc-gold-text-shimmer inline-block"
        >
          {settings.businessName} · OWNED BY MR. VICTORY
        </motion.p>

        <motion.h1
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.8, delay: 0.14, ease: [0.16, 1, 0.3, 1] }}
          className="font-display text-4xl sm:text-6xl lg:text-7xl font-medium tracking-[0.04em] text-[#F5F3EE] leading-[1.06] max-w-2xl text-balance"
        >
          {settings.heroHeadline}
        </motion.h1>

        <motion.p
          initial={{ opacity: 0, y: 18 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.75, delay: 0.24 }}
          className="mt-6 text-sm sm:text-base text-[#C9C6BE] leading-relaxed max-w-lg"
        >
          {settings.heroSubtitle}
        </motion.p>

        <motion.div
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.7, delay: 0.34 }}
          className="mt-9 flex flex-col sm:flex-row items-stretch sm:items-center gap-3.5 max-w-md sm:max-w-none"
        >
          <button
            type="button"
            onClick={onEnterStore}
            className="h-12 sm:h-13 px-8 bg-[#D4AF37] text-[#070709] text-xs font-semibold tracking-[0.18em] uppercase hover:bg-[#E8CF87] transition-colors flex items-center justify-center gap-2.5 cursor-pointer whitespace-nowrap shadow-[0_0_28px_rgba(212,175,55,0.22)]"
          >
            <span>Shop With Us</span>
            <ArrowRight className="w-4 h-4" />
          </button>

          <button
            type="button"
            onClick={onEnterLiveStore}
            className="h-12 sm:h-13 px-8 border border-[#D4AF37]/55 bg-black/40 backdrop-blur-sm text-[#E8CF87] text-xs font-medium tracking-[0.18em] uppercase hover:bg-[#D4AF37]/15 transition-colors flex items-center justify-center gap-2.5 cursor-pointer whitespace-nowrap"
          >
            <span className="w-2 h-2 rounded-full bg-[#D4AF37] animate-pulse" aria-hidden="true" />
            <span>Live Store</span>
          </button>
        </motion.div>

        {/* Slide selector with live champagne-gold progress underline */}
        <div className="mt-14 sm:mt-20 flex flex-wrap items-center justify-between gap-4 border-t border-white/10 pt-5">
          <div className="flex flex-wrap items-center gap-5 sm:gap-7">
            {HERO_SLIDES.map((s, idx) => {
              const isActive = idx === heroIndex;
              return (
                <button
                  key={s.label}
                  type="button"
                  onClick={() => setHeroIndex(idx)}
                  className={`relative pb-2 text-left transition-colors cursor-pointer ${
                    isActive ? 'text-[#E8CF87]' : 'text-[#8E8C85] hover:text-[#D6D3CB]'
                  }`}
                >
                  <span className="font-mono-tabular text-[11px] tracking-[0.12em]">
                    0{idx + 1}
                  </span>
                  <span className="hidden md:inline ml-2 text-xs tracking-[0.04em]">
                    {s.label}
                  </span>
                  <span className="block absolute inset-x-0 bottom-0 h-[1.5px] bg-white/10 overflow-hidden">
                    {isActive && (
                      <span
                        key={heroIndex}
                        className={`block h-full w-full bg-gradient-to-r from-[#D4AF37] to-[#F5E4AD] ${
                          prefersReducedMotion ? '' : 'animate-mvwc-slide-progress'
                        }`}
                      />
                    )}
                  </span>
                </button>
              );
            })}
          </div>
          <p className="text-[11px] tracking-[0.1em] uppercase text-[#8E8C85]">
            {HERO_SLIDES[heroIndex].caption}
          </p>
        </div>
      </div>
    </section>
  );
}
