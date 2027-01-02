import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { motion, AnimatePresence, useReducedMotion } from 'motion/react';
import { ArrowRight, ChevronUp } from 'lucide-react';
import { MVWC_MEDIA } from '../lib/catalogData';
import { formatLiveClockLagos } from '../lib/format';
import { VoiceGreetingToggle } from './VoiceGreetingToggle';

interface CinematicIntroProps {
  onComplete: () => void;
  onWelcome: () => void;
  onEnter: () => void;
  voiceEnabled: boolean;
  voiceSupported: boolean;
  voiceSpeaking: boolean;
  welcomeFinished: boolean;
  welcomeAutoplayBlocked: boolean;
  onToggleVoice: () => void;
  onEnableWelcomeVoice: () => void;
  enabled?: boolean;
}

const BEZEL_TICKS = Array.from({ length: 60 }, (_, i) => i);
const IPHONE_DIAL_MARKERS = Array.from({ length: 12 }, (_, i) => i);

/**
 * Detects iPhone / iPad (iOS) devices including iPadOS 13+ desktop mode
 * so iPhone/iOS receives its own signature welcome animation while Android
 * and desktop keep the classic velvet-curtain welcome animation.
 */
function isAppleMobileDevice(): boolean {
  if (typeof navigator === 'undefined') return false;
  const ua = navigator.userAgent || '';
  if (/iPhone|iPad|iPod/i.test(ua)) return true;
  if (navigator.platform === 'MacIntel' && (navigator.maxTouchPoints || 0) > 1) return true;
  return false;
}

interface WelcomeIntroProps {
  onComplete: () => void;
  onEnter: () => void;
  voiceEnabled: boolean;
  voiceSupported: boolean;
  voiceSpeaking: boolean;
  welcomeFinished: boolean;
  welcomeAutoplayBlocked: boolean;
  onToggleVoice: () => void;
  onEnableWelcomeVoice: () => void;
}

function IPhoneWelcomeIntro({
  onComplete,
  onEnter,
  voiceEnabled,
  voiceSupported,
  voiceSpeaking,
  welcomeFinished,
  welcomeAutoplayBlocked,
  onToggleVoice,
  onEnableWelcomeVoice,
}: WelcomeIntroProps) {
  const prefersReducedMotion = useReducedMotion();
  const [stage, setStage] = useState<0 | 1 | 2 | 3 | 4>(() =>
    prefersReducedMotion ? 3 : 0,
  );
  const [entering, setEntering] = useState(false);
  const [dismissed, setDismissed] = useState(false);
  const [nowMs, setNowMs] = useState<number>(() => Date.now());
  const exitTimersRef = useRef<number[]>([]);

  useEffect(() => {
    const clock = window.setInterval(() => setNowMs(Date.now()), 1000);
    return () => window.clearInterval(clock);
  }, []);

  useEffect(() => {
    if (prefersReducedMotion) {
      setStage(3);
      return;
    }
    const t1 = window.setTimeout(() => setStage(1), 420);
    const t2 = window.setTimeout(() => setStage(2), 1180);
    const t3 = window.setTimeout(() => setStage(3), 1980);
    return () => {
      window.clearTimeout(t1);
      window.clearTimeout(t2);
      window.clearTimeout(t3);
    };
  }, [prefersReducedMotion]);

  useEffect(() => {
    if (dismissed) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = prevOverflow;
    };
  }, [dismissed]);

  useEffect(() => {
    return () => {
      exitTimersRef.current.forEach((id) => window.clearTimeout(id));
      exitTimersRef.current = [];
    };
  }, []);

  const transitionToBoutique = useCallback((stopVoice: boolean) => {
    if (entering) return;
    if (stopVoice) onEnter();
    setEntering(true);
    if (prefersReducedMotion) {
      setDismissed(true);
      onComplete();
      return;
    }
    setStage(4);
    const tFade = window.setTimeout(() => setDismissed(true), 620);
    const tDone = window.setTimeout(() => onComplete(), 1050);
    exitTimersRef.current.push(tFade, tDone);
  }, [entering, onComplete, onEnter, prefersReducedMotion]);

  const handleEnterBoutique = () => transitionToBoutique(true);

  useEffect(() => {
    if (welcomeFinished) transitionToBoutique(false);
  }, [transitionToBoutique, welcomeFinished]);

  return (
    <AnimatePresence>
      {!dismissed && (
        <motion.div
          key="lwh-iphone-sapphire-welcome"
          data-keep-dark="true"
          initial={{ opacity: 1 }}
          animate={{
            y: stage >= 4 ? '-100%' : '0%',
            opacity: stage >= 4 ? 0.15 : 1,
          }}
          exit={{ opacity: 0, transition: { duration: 0.4 } }}
          transition={{ duration: 0.85, ease: [0.32, 0.72, 0, 1] }}
          className="fixed inset-0 z-[100] flex flex-col items-center justify-between overflow-hidden bg-[#04050A] px-6 py-10 sm:py-12"
          role="dialog"
          aria-modal="true"
          aria-label="Welcome to LUXURY WATCH HOUSE"
        >
          <VoiceGreetingToggle
            enabled={voiceEnabled}
            supported={voiceSupported}
            speaking={voiceSpeaking}
            onToggle={onToggleVoice}
            className="absolute top-4 right-4 sm:top-6 sm:right-6 z-30 inline-flex w-10 h-10 rounded-full border border-[#D4AF37]/45 bg-black/55 backdrop-blur-md"
          />
          {/* Liquid titanium & sapphire ambient aurora orbs */}
          <motion.div
            aria-hidden="true"
            animate={{
              x: prefersReducedMotion ? 0 : [-24, 24, -24],
              y: prefersReducedMotion ? 0 : [-16, 18, -16],
              scale: prefersReducedMotion ? 1 : [1, 1.12, 1],
            }}
            transition={{ duration: 10, repeat: Infinity, ease: 'easeInOut' }}
            className="pointer-events-none absolute -top-24 -left-24 w-[420px] h-[420px] rounded-full blur-3xl opacity-45"
            style={{
              background:
                'radial-gradient(circle, rgba(212,175,55,0.28) 0%, rgba(18,22,38,0) 70%)',
            }}
          />
          <motion.div
            aria-hidden="true"
            animate={{
              x: prefersReducedMotion ? 0 : [22, -20, 22],
              y: prefersReducedMotion ? 0 : [20, -14, 20],
              scale: prefersReducedMotion ? 1 : [1.06, 0.96, 1.06],
            }}
            transition={{ duration: 12, repeat: Infinity, ease: 'easeInOut' }}
            className="pointer-events-none absolute -bottom-28 -right-24 w-[460px] h-[460px] rounded-full blur-3xl opacity-40"
            style={{
              background:
                'radial-gradient(circle, rgba(164,184,224,0.22) 0%, rgba(4,5,10,0) 70%)',
            }}
          />

          {/* Top Dynamic-Island-inspired live horology pill */}
          <motion.div
            initial={{ scaleX: prefersReducedMotion ? 1 : 0.35, opacity: prefersReducedMotion ? 1 : 0, y: prefersReducedMotion ? 0 : -14 }}
            animate={{ scaleX: 1, opacity: 1, y: 0 }}
            transition={{ type: 'spring', stiffness: 200, damping: 24 }}
            className="relative z-10 inline-flex items-center gap-3 px-4 py-2 rounded-full bg-white/8 border border-white/15 backdrop-blur-xl"
          >
            <span className="w-1.5 h-1.5 rounded-full bg-[#D4AF37] animate-pulse" />
            <span className="font-mono-tabular text-[11px] tracking-[0.14em] text-[#E8CF87]">
              {formatLiveClockLagos(nowMs)} WAT
            </span>
          </motion.div>

          {/* Center Sapphire Glass Watch Aperture */}
          <div className="relative z-10 flex flex-col items-center text-center">
            <motion.div
              initial={{ scale: prefersReducedMotion ? 1 : 0.52, opacity: 0, filter: 'blur(12px)' }}
              animate={{
                scale: stage >= 1 ? 1 : 0.86,
                opacity: 1,
                filter: 'blur(0px)',
              }}
              transition={{ type: 'spring', stiffness: 150, damping: 22 }}
              className="relative flex items-center justify-center w-[210px] h-[210px] sm:w-[250px] sm:h-[250px] mb-8"
            >
              {/* Outer brushed titanium ring */}
              <motion.svg
                viewBox="0 0 240 240"
                className="absolute inset-0 w-full h-full pointer-events-none"
                animate={{ rotate: prefersReducedMotion ? 0 : 360 }}
                transition={{ duration: 48, repeat: Infinity, ease: 'linear' }}
                aria-hidden="true"
              >
                <circle
                  cx="120"
                  cy="120"
                  r="112"
                  fill="none"
                  stroke="rgba(226,232,240,0.22)"
                  strokeWidth="1"
                  strokeDasharray="2 6"
                />
                {IPHONE_DIAL_MARKERS.map((m) => {
                  const angle = (m * 30 * Math.PI) / 180;
                  const r1 = m % 3 === 0 ? 96 : 101;
                  const r2 = 108;
                  return (
                    <line
                      key={m}
                      x1={120 + r1 * Math.sin(angle)}
                      y1={120 - r1 * Math.cos(angle)}
                      x2={120 + r2 * Math.sin(angle)}
                      y2={120 - r2 * Math.cos(angle)}
                      stroke={m % 3 === 0 ? 'rgba(232,207,135,0.92)' : 'rgba(226,232,240,0.4)'}
                      strokeWidth={m % 3 === 0 ? 2.2 : 1.1}
                      strokeLinecap="round"
                    />
                  );
                })}
              </motion.svg>

              {/* Floating frosted glass squircle emblem */}
              <div className="relative w-[144px] h-[144px] sm:w-[168px] sm:h-[168px] rounded-[36px] overflow-hidden border border-white/25 bg-white/8 backdrop-blur-2xl shadow-[0_24px_70px_rgba(0,0,0,0.65),inset_0_1px_0_rgba(255,255,255,0.3)]">
                <img
                  src={MVWC_MEDIA.appIcon}
                  alt="Luxury Watch House emblem"
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover opacity-90"
                />
                {!prefersReducedMotion && (
                  <motion.div
                    initial={{ x: '-140%' }}
                    animate={{ x: '240%' }}
                    transition={{ duration: 2.2, repeat: Infinity, repeatDelay: 2.4, ease: [0.22, 1, 0.36, 1] }}
                    className="pointer-events-none absolute inset-0"
                    style={{
                      background:
                        'linear-gradient(112deg, transparent 28%, rgba(255,255,255,0.32) 48%, rgba(232,207,135,0.28) 54%, transparent 74%)',
                    }}
                  />
                )}
              </div>
            </motion.div>

            {/* Staggered Apple-style crisp spring typography */}
            <motion.p
              initial={{ opacity: prefersReducedMotion ? 1 : 0, y: prefersReducedMotion ? 0 : 12 }}
              animate={{ opacity: stage >= 1 ? 1 : 0, y: stage >= 1 ? 0 : 12 }}
              transition={{ type: 'spring', stiffness: 180, damping: 24 }}
              className="text-[11px] tracking-[0.38em] text-[#B8BDC6] uppercase mb-2.5"
            >
              Welcome To
            </motion.p>

            <motion.h1
              initial={{ opacity: prefersReducedMotion ? 1 : 0, y: prefersReducedMotion ? 0 : 18 }}
              animate={{ opacity: stage >= 1 ? 1 : 0, y: stage >= 1 ? 0 : 18 }}
              transition={{ type: 'spring', stiffness: 165, damping: 24, delay: 0.08 }}
              className="font-display text-4xl sm:text-5xl font-medium tracking-[0.09em] text-[#F5F3EE] leading-tight text-balance"
            >
              LUXURY WATCH HOUSE
            </motion.h1>

            <motion.div
              initial={{ opacity: prefersReducedMotion ? 1 : 0, scale: prefersReducedMotion ? 1 : 0.85 }}
              animate={{ opacity: stage >= 2 ? 1 : 0, scale: stage >= 2 ? 1 : 0.85 }}
              transition={{ type: 'spring', stiffness: 180, damping: 24 }}
              className="mt-4 inline-flex items-center gap-3"
            >
              <span className="h-px w-8 bg-gradient-to-r from-transparent to-[#E8CF87]/70" />
              <span className="font-display text-xl tracking-[0.42em] mvwc-gold-text-shimmer">
                LWH
              </span>
              <span className="h-px w-8 bg-gradient-to-l from-transparent to-[#E8CF87]/70" />
            </motion.div>

            <motion.p
              initial={{ opacity: prefersReducedMotion ? 1 : 0, y: prefersReducedMotion ? 0 : 10 }}
              animate={{ opacity: stage >= 2 ? 1 : 0, y: stage >= 2 ? 0 : 10 }}
              transition={{ type: 'spring', stiffness: 180, damping: 26, delay: 0.08 }}
              className="mt-4 text-xs tracking-[0.28em] text-[#E8CF87] font-medium uppercase"
            >
              OWNED BY MR. VICTORY
            </motion.p>

            <motion.p
              initial={{ opacity: prefersReducedMotion ? 0.72 : 0 }}
              animate={{ opacity: stage >= 3 ? 0.72 : 0 }}
              transition={{ duration: 0.5 }}
              className="mt-2 text-[10px] tracking-[0.22em] text-[#9C9A93] uppercase"
            >
              Nigeria · Lagos · Abuja · Port Harcourt · Nationwide
            </motion.p>
          </div>

          {/* Bottom iOS-style frosted capsule CTA */}
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: stage >= 3 ? 1 : 0, y: stage >= 3 ? 0 : 20 }}
            transition={{ type: 'spring', stiffness: 190, damping: 24 }}
            className={`relative z-10 w-full max-w-xs flex flex-col items-center gap-3 ${
              stage >= 3 ? 'pointer-events-auto' : 'pointer-events-none'
            }`}
          >
            <motion.button
              type="button"
              whileHover={{ scale: 1.02 }}
              whileTap={{ scale: 0.96 }}
              onClick={handleEnterBoutique}
              className="w-full h-13 rounded-full bg-gradient-to-r from-[#E8CF87] via-[#D4AF37] to-[#E8CF87] text-[#070709] text-xs font-semibold tracking-[0.2em] uppercase inline-flex items-center justify-center gap-2 shadow-[0_12px_40px_rgba(212,175,55,0.28)] cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/80"
            >
              <span>Enter Boutique</span>
              <ArrowRight className="w-4 h-4 stroke-[2]" />
            </motion.button>
            {welcomeAutoplayBlocked && (
              <button
                type="button"
                onClick={onEnableWelcomeVoice}
                className="text-[10px] tracking-[0.16em] text-[#E8CF87] uppercase underline underline-offset-4 cursor-pointer"
              >
                Enable Welcome Voice
              </button>
            )}
            <span className="inline-flex items-center gap-1 text-[10px] tracking-[0.2em] text-[#9C9A93] uppercase">
              <ChevronUp className="w-3.5 h-3.5" />
              Tap to reveal collection
            </span>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

export function CinematicIntro({
  onComplete,
  onWelcome,
  onEnter,
  voiceEnabled,
  voiceSupported,
  voiceSpeaking,
  welcomeFinished,
  welcomeAutoplayBlocked,
  onToggleVoice,
  onEnableWelcomeVoice,
  enabled = true,
}: CinematicIntroProps) {
  const isIOS = useMemo(() => isAppleMobileDevice(), []);

  useEffect(() => {
    if (enabled) onWelcome();
  }, [enabled, onWelcome]);

  if (!enabled) return null;

  // Exclusive Sapphire Glass reveal for iPhone / iPad;
  // Android & Desktop retain the exact classic velvet curtain welcome animation.
  if (isIOS) {
    return (
      <IPhoneWelcomeIntro
        onComplete={onComplete}
        onEnter={onEnter}
        voiceEnabled={voiceEnabled}
        voiceSupported={voiceSupported}
        voiceSpeaking={voiceSpeaking}
        welcomeFinished={welcomeFinished}
        welcomeAutoplayBlocked={welcomeAutoplayBlocked}
        onToggleVoice={onToggleVoice}
        onEnableWelcomeVoice={onEnableWelcomeVoice}
      />
    );
  }

  return (
    <ClassicAndroidWelcomeIntro
      onComplete={onComplete}
      onEnter={onEnter}
      voiceEnabled={voiceEnabled}
      voiceSupported={voiceSupported}
      voiceSpeaking={voiceSpeaking}
      welcomeFinished={welcomeFinished}
      welcomeAutoplayBlocked={welcomeAutoplayBlocked}
      onToggleVoice={onToggleVoice}
      onEnableWelcomeVoice={onEnableWelcomeVoice}
    />
  );
}

function ClassicAndroidWelcomeIntro({
  onComplete,
  onEnter,
  voiceEnabled,
  voiceSupported,
  voiceSpeaking,
  welcomeFinished,
  welcomeAutoplayBlocked,
  onToggleVoice,
  onEnableWelcomeVoice,
}: WelcomeIntroProps) {
  const prefersReducedMotion = useReducedMotion();
  // Stage 0 -> 1 -> 2 -> 3 reveals the welcome; stage 4 opens the curtains on completion or skip.
  const [stage, setStage] = useState<0 | 1 | 2 | 3 | 4>(() =>
    prefersReducedMotion ? 3 : 0,
  );
  const [entering, setEntering] = useState(false);
  const [dismissed, setDismissed] = useState(false);
  const exitTimersRef = useRef<number[]>([]);

  useEffect(() => {
    if (prefersReducedMotion) {
      setStage(3);
      return;
    }

    const t1 = window.setTimeout(() => setStage(1), 550);
    const t2 = window.setTimeout(() => setStage(2), 1450);
    const t3 = window.setTimeout(() => setStage(3), 2400);

    return () => {
      window.clearTimeout(t1);
      window.clearTimeout(t2);
      window.clearTimeout(t3);
    };
  }, [prefersReducedMotion]);

  // Lock background scrolling while the welcome overlay is active
  useEffect(() => {
    if (dismissed) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = prevOverflow;
    };
  }, [dismissed]);

  useEffect(() => {
    return () => {
      exitTimersRef.current.forEach((id) => window.clearTimeout(id));
      exitTimersRef.current = [];
    };
  }, []);

  const transitionToBoutique = useCallback((stopVoice: boolean) => {
    if (entering) return;
    if (stopVoice) onEnter();
    setEntering(true);

    if (prefersReducedMotion) {
      setDismissed(true);
      onComplete();
      return;
    }

    setStage(4);
    const tFade = window.setTimeout(() => {
      setDismissed(true);
    }, 650);
    const tDone = window.setTimeout(() => {
      onComplete();
    }, 1150);
    exitTimersRef.current.push(tFade, tDone);
  }, [entering, onComplete, onEnter, prefersReducedMotion]);

  const handleEnterBoutique = () => transitionToBoutique(true);

  useEffect(() => {
    if (welcomeFinished) transitionToBoutique(false);
  }, [transitionToBoutique, welcomeFinished]);

  return (
    <AnimatePresence>
      {!dismissed && (
        <motion.div
          key="mvwc-salon-welcome"
          data-keep-dark="true"
          initial={{ opacity: 1 }}
          exit={{ opacity: 0, transition: { duration: 0.55, ease: [0.22, 1, 0.36, 1] } }}
          className="fixed inset-0 z-[100] flex items-center justify-center overflow-hidden bg-transparent"
          role="dialog"
          aria-modal="true"
          aria-label="Welcome to LUXURY WATCH HOUSE"
        >
          <VoiceGreetingToggle
            enabled={voiceEnabled}
            supported={voiceSupported}
            speaking={voiceSpeaking}
            onToggle={onToggleVoice}
            className="absolute top-4 right-4 sm:top-6 sm:right-6 z-30 inline-flex w-10 h-10 rounded-full border border-[#D4AF37]/45 bg-black/55 backdrop-blur-md"
          />
          {/* Obsidian velvet split salon curtains */}
          <motion.div
            aria-hidden="true"
            initial={{ x: '0%' }}
            animate={{ x: stage >= 4 ? '-100%' : '0%' }}
            transition={{ duration: 0.95, ease: [0.76, 0, 0.24, 1] }}
            className="absolute inset-y-0 left-0 w-1/2 bg-[#050507] border-r border-[#D4AF37]/15"
          />
          <motion.div
            aria-hidden="true"
            initial={{ x: '0%' }}
            animate={{ x: stage >= 4 ? '100%' : '0%' }}
            transition={{ duration: 0.95, ease: [0.76, 0, 0.24, 1] }}
            className="absolute inset-y-0 right-0 w-1/2 bg-[#050507] border-l border-[#D4AF37]/15"
          />

          {/* Center Welcome Composition */}
          <motion.div
            animate={{
              opacity: stage >= 4 ? 0 : 1,
              scale: stage >= 4 ? 1.04 : 1,
            }}
            transition={{ duration: 0.55, ease: [0.22, 1, 0.36, 1] }}
            className="relative z-10 flex items-center justify-center w-full h-full px-6"
          >
            {/* Ambient warm champagne spotlight */}
            <motion.div
              initial={{ opacity: prefersReducedMotion ? 0.62 : 0, scale: prefersReducedMotion ? 1.2 : 0.65 }}
              animate={{ opacity: 0.62, scale: 1.25 }}
              transition={{ duration: 2.6, ease: [0.16, 1, 0.3, 1] }}
              className="pointer-events-none absolute w-[760px] h-[760px] rounded-full"
              style={{
                background:
                  'radial-gradient(circle, rgba(212,175,55,0.22) 0%, rgba(212,175,55,0.06) 36%, rgba(5,5,7,0) 68%)',
              }}
            />

            {/* Precision Horology Bezel Ring & Sweeping Hand SVG */}
            <div className="relative flex items-center justify-center w-[320px] h-[320px] sm:w-[470px] sm:h-[470px]">
              <motion.svg
                viewBox="0 0 400 400"
                className="pointer-events-none absolute inset-0 w-full h-full"
                initial={{ opacity: prefersReducedMotion ? 0.85 : 0, rotate: prefersReducedMotion ? 28 : -18, scale: prefersReducedMotion ? 1 : 0.9 }}
                animate={{
                  opacity: stage >= 1 ? 0.85 : 0.65,
                  rotate: stage >= 3 ? 28 : 0,
                  scale: 1,
                }}
                transition={{ duration: 3.0, ease: [0.16, 1, 0.3, 1] }}
                aria-hidden="true"
              >
                <motion.circle
                  cx="200"
                  cy="200"
                  r="192"
                  fill="none"
                  stroke="rgba(212,175,55,0.34)"
                  strokeWidth="0.9"
                  initial={{ pathLength: prefersReducedMotion ? 1 : 0 }}
                  animate={{ pathLength: 1 }}
                  transition={{ duration: 1.6, ease: [0.22, 1, 0.36, 1] }}
                />
                <motion.circle
                  cx="200"
                  cy="200"
                  r="176"
                  fill="none"
                  stroke="rgba(212,175,55,0.16)"
                  strokeWidth="0.6"
                  initial={{ pathLength: prefersReducedMotion ? 1 : 0 }}
                  animate={{ pathLength: 1 }}
                  transition={{ duration: 1.9, delay: 0.15, ease: [0.22, 1, 0.36, 1] }}
                />
                {BEZEL_TICKS.map((tick) => {
                  const isHour = tick % 5 === 0;
                  const angle = (tick * 6 * Math.PI) / 180;
                  const rOuter = 190;
                  const rInner = isHour ? 174 : 183;
                  return (
                    <line
                      key={tick}
                      x1={200 + rInner * Math.sin(angle)}
                      y1={200 - rInner * Math.cos(angle)}
                      x2={200 + rOuter * Math.sin(angle)}
                      y2={200 - rOuter * Math.cos(angle)}
                      stroke={isHour ? 'rgba(232,207,135,0.78)' : 'rgba(212,175,55,0.28)'}
                      strokeWidth={isHour ? 1.6 : 0.7}
                    />
                  );
                })}
                {/* Delicate gold sweep second hand */}
                <motion.line
                  x1="200"
                  y1="200"
                  x2="200"
                  y2="28"
                  stroke="rgba(232,207,135,0.55)"
                  strokeWidth="0.9"
                  style={{ transformOrigin: '200px 200px' }}
                  initial={{ rotate: prefersReducedMotion ? 90 : -90, opacity: prefersReducedMotion ? 0.25 : 0 }}
                  animate={{ rotate: 90, opacity: stage >= 1 ? 0.25 : 0.7 }}
                  transition={{ duration: 2.8, ease: [0.22, 1, 0.36, 1] }}
                />
              </motion.svg>

              {/* Emerging luxury wristwatch centerpiece with sweeping metallic reflection */}
              <motion.div
                initial={{ opacity: prefersReducedMotion ? 0.3 : 0, scale: prefersReducedMotion ? 1.04 : 0.78, rotate: prefersReducedMotion ? 2 : -6 }}
                animate={{
                  opacity: stage >= 1 ? 0.3 : 0.88,
                  scale: stage >= 1 ? 1.04 : 0.94,
                  rotate: stage >= 2 ? 2 : 0,
                }}
                transition={{ duration: 2.3, ease: [0.16, 1, 0.3, 1] }}
                className="relative w-[240px] h-[240px] sm:w-[340px] sm:h-[340px] rounded-full overflow-hidden border border-[#D4AF37]/25"
              >
                <img
                  src={MVWC_MEDIA.appIcon}
                  alt="Luxury mechanical wristwatch emerging from darkness"
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover"
                />
                {!prefersReducedMotion && (
                  <motion.div
                    initial={{ x: '-130%' }}
                    animate={{ x: '220%' }}
                    transition={{ duration: 2.4, ease: [0.22, 1, 0.36, 1], delay: 0.2 }}
                    className="pointer-events-none absolute inset-0"
                    style={{
                      background:
                        'linear-gradient(108deg, transparent 22%, rgba(242,222,159,0.34) 48%, rgba(255,255,255,0.22) 52%, transparent 74%)',
                    }}
                  />
                )}
                <div className="absolute inset-0 bg-[radial-gradient(circle,transparent_38%,#050507_84%)]" />
              </motion.div>
            </div>

            {/* Choreographed Welcome Typography + User-Approved Entry Button */}
            <div className="absolute inset-0 flex flex-col items-center justify-center px-6 text-center">
              <div className="overflow-hidden pointer-events-none">
                <motion.p
                  initial={{ opacity: prefersReducedMotion ? 1 : 0, y: prefersReducedMotion ? '0%' : '100%' }}
                  animate={{ opacity: stage >= 1 ? 1 : 0, y: stage >= 1 ? '0%' : '100%' }}
                  transition={{ duration: 0.65, ease: [0.16, 1, 0.3, 1] }}
                  className="text-[11px] sm:text-xs tracking-[0.42em] text-[#E8CF87] uppercase mb-3"
                >
                  Welcome To
                </motion.p>
              </div>

              <div className="overflow-hidden pointer-events-none">
                <motion.div
                  initial={{ opacity: prefersReducedMotion ? 1 : 0, y: prefersReducedMotion ? '0%' : '100%' }}
                  animate={{ opacity: stage >= 1 ? 1 : 0, y: stage >= 1 ? '0%' : '100%' }}
                  transition={{ duration: 0.85, delay: 0.08, ease: [0.16, 1, 0.3, 1] }}
                  className="font-display text-3xl sm:text-5xl md:text-6xl font-medium tracking-[0.12em] text-[#F5F3EE] text-balance"
                >
                  LUXURY WATCH HOUSE
                </motion.div>
              </div>

              <motion.div
                initial={{ opacity: prefersReducedMotion ? 1 : 0, scaleX: prefersReducedMotion ? 1 : 0 }}
                animate={{ opacity: stage >= 2 ? 1 : 0, scaleX: stage >= 2 ? 1 : 0 }}
                transition={{ duration: 0.75, ease: [0.16, 1, 0.3, 1] }}
                className="my-5 sm:my-6 h-px w-36 sm:w-56 mvwc-gold-hairline origin-center pointer-events-none"
              />

              <motion.div
                initial={{ opacity: prefersReducedMotion ? 1 : 0, y: prefersReducedMotion ? 0 : 12, letterSpacing: prefersReducedMotion ? '0.42em' : '0.2em' }}
                animate={{
                  opacity: stage >= 2 ? 1 : 0,
                  y: stage >= 2 ? 0 : 12,
                  letterSpacing: stage >= 2 ? '0.42em' : '0.2em',
                }}
                transition={{ duration: 0.75, ease: [0.16, 1, 0.3, 1] }}
                className="font-display text-xl sm:text-2xl font-medium mvwc-gold-text-shimmer pointer-events-none"
              >
                LWH
              </motion.div>

              <motion.p
                initial={{ opacity: prefersReducedMotion ? 1 : 0, y: prefersReducedMotion ? 0 : 10 }}
                animate={{ opacity: stage >= 3 ? 1 : 0, y: stage >= 3 ? 0 : 10 }}
                transition={{ duration: 0.7, ease: [0.16, 1, 0.3, 1] }}
                className="mt-4 text-xs sm:text-[13px] tracking-[0.3em] text-[#E8CF87] font-medium uppercase pointer-events-none"
              >
                OWNED BY MR. VICTORY
              </motion.p>

              <motion.p
                initial={{ opacity: prefersReducedMotion ? 0.75 : 0 }}
                animate={{ opacity: stage >= 3 ? 0.75 : 0 }}
                transition={{ duration: 0.65, delay: 0.12 }}
                className="mt-2.5 text-[10px] tracking-[0.26em] text-[#8E8C85] uppercase pointer-events-none"
              >
                Nigeria · Lagos · Abuja · Port Harcourt · Nationwide
              </motion.p>

              {/* Enter Boutique remains available to skip the narration */}
              <motion.div
                initial={{ opacity: 0, y: 14 }}
                animate={{
                  opacity: stage >= 3 ? 1 : 0,
                  y: stage >= 3 ? 0 : 14,
                }}
                transition={{ duration: 0.6, delay: prefersReducedMotion ? 0 : 0.35, ease: [0.16, 1, 0.3, 1] }}
                className={`mt-9 flex flex-col items-center gap-3 ${stage >= 3 ? 'pointer-events-auto' : 'pointer-events-none'}`}
              >
                <motion.button
                  type="button"
                  whileHover={{ scale: 1.03 }}
                  whileTap={{ scale: 0.97 }}
                  onClick={handleEnterBoutique}
                  className="h-12 px-8 sm:px-10 bg-[#D4AF37] text-[#070709] text-xs font-semibold tracking-[0.22em] uppercase hover:bg-[#E8CF87] transition-colors inline-flex items-center gap-2.5 shadow-[0_0_32px_rgba(212,175,55,0.22)] cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E8CF87]"
                >
                  <span>Enter Boutique</span>
                  <ArrowRight className="w-4 h-4 stroke-[2]" />
                </motion.button>
                {welcomeAutoplayBlocked && (
                  <button
                    type="button"
                    onClick={onEnableWelcomeVoice}
                    className="text-[10px] tracking-[0.16em] text-[#E8CF87] uppercase underline underline-offset-4 cursor-pointer"
                  >
                    Enable Welcome Voice
                  </button>
                )}
                <p className="text-[10px] tracking-[0.2em] text-[#8E8C85] uppercase">
                  Tap above when you&apos;re ready to continue
                </p>
              </motion.div>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
