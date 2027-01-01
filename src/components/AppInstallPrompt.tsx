import { useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { Check, Download, PlusSquare, Share, Smartphone, X } from 'lucide-react';
import type { PWAInstallState } from '../hooks/usePWAInstall';

interface AppInstallPromptProps {
  open: boolean;
  pwa: PWAInstallState;
  onClose: () => void;
}

export function AppInstallPrompt({ open, pwa, onClose }: AppInstallPromptProps) {
  const [showInstructions, setShowInstructions] = useState(false);
  const [installing, setInstalling] = useState(false);
  const [installedNotice, setInstalledNotice] = useState(false);

  const handleInstallClick = async () => {
    if (pwa.hasNativePrompt) {
      setInstalling(true);
      const outcome = await pwa.promptInstall();
      setInstalling(false);
      if (outcome === 'accepted') {
        setInstalledNotice(true);
        window.setTimeout(() => {
          setInstalledNotice(false);
          onClose();
        }, 1200);
        return;
      }
      return;
    }
    setShowInstructions(true);
  };

  return (
    <AnimatePresence>
      {open && !pwa.isInstalled && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.28 }}
          className="fixed inset-0 z-[120] flex items-end sm:items-center justify-center p-4 sm:p-6 bg-black/70 backdrop-blur-md"
          onClick={onClose}
          role="dialog"
          aria-modal="true"
          aria-labelledby="lwh-install-title"
        >
          <motion.div
            initial={{ opacity: 0, y: 42, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 28, scale: 0.97 }}
            transition={{ duration: 0.42, ease: [0.16, 1, 0.3, 1] }}
            onClick={(e) => e.stopPropagation()}
            className="relative w-full max-w-md border border-[#D4AF37]/35 bg-[#0A0B0F] shadow-[0_30px_80px_rgba(0,0,0,0.85)] overflow-hidden"
          >
            {/* Subtle gold hairline glow */}
            <div className="h-[2px] w-full bg-gradient-to-r from-transparent via-[#D4AF37] to-transparent" />

            <button
              type="button"
              onClick={onClose}
              aria-label="Close install prompt"
              className="absolute top-3.5 right-3.5 p-2 text-[#ABA8A0] hover:text-[#F5F3EE] transition-colors cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>

            <div className="p-6 sm:p-7">
              <div className="flex items-center gap-4">
                <div className="relative shrink-0">
                  <motion.div
                    initial={{ scale: 0.85, opacity: 0 }}
                    animate={{ scale: 1, opacity: 1 }}
                    transition={{ delay: 0.12, duration: 0.4, ease: [0.16, 1, 0.3, 1] }}
                    className="w-16 h-16 rounded-[14px] overflow-hidden border border-[#D4AF37]/45 shadow-[0_10px_30px_rgba(212,175,55,0.22)]"
                  >
                    <img
                      src="/icons/pwa-192x192.png"
                      alt="Luxury Watch House App Icon"
                      className="w-full h-full object-cover"
                    />
                  </motion.div>
                </div>

                <div className="min-w-0 pr-5">
                  <p className="text-[10px] tracking-[0.22em] text-[#D4AF37] uppercase font-medium">
                    Owned by Mr. Victory
                  </p>
                  <h2
                    id="lwh-install-title"
                    className="mt-1 font-display text-2xl leading-tight text-[#F5F3EE] font-medium"
                  >
                    Install LUXURY WATCH HOUSE
                  </h2>
                </div>
              </div>

              <p className="mt-4 text-xs sm:text-[13px] text-[#B9B5AC] leading-relaxed">
                Add our boutique directly to your home screen for a faster app-like experience,
                instant access to new watch drops, and easy tracking inside My Orders.
              </p>

              <div className="mt-4 grid grid-cols-1 gap-2 border-t border-b border-white/10 py-3.5 text-[11px] text-[#D8D4CA]">
                <div className="flex items-center gap-2.5">
                  <Check className="w-3.5 h-3.5 text-[#D4AF37] shrink-0" />
                  <span>One-tap launch from your home screen with our official icon</span>
                </div>
                <div className="flex items-center gap-2.5">
                  <Check className="w-3.5 h-3.5 text-[#D4AF37] shrink-0" />
                  <span>Quick access to your receipts and order updates in My Orders</span>
                </div>
                <div className="flex items-center gap-2.5">
                  <Check className="w-3.5 h-3.5 text-[#D4AF37] shrink-0" />
                  <span>Smooth full-screen browsing without browser clutter</span>
                </div>
              </div>

              {showInstructions && (
                <motion.div
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  className="mt-4 p-3.5 border border-[#D4AF37]/30 bg-[#D4AF37]/10 text-[11px] text-[#F5E7B8] space-y-2"
                >
                  {pwa.isIos ? (
                    <>
                      <p className="font-semibold tracking-[0.06em] uppercase text-[10px] text-[#D4AF37]">
                        How to install on iPhone / iPad
                      </p>
                      <p className="flex items-center gap-2 leading-relaxed">
                        <Share className="w-3.5 h-3.5 shrink-0 text-[#D4AF37]" />
                        <span>
                          Tap the <strong>Share</strong> button in Safari, then choose{' '}
                          <strong>Add to Home Screen</strong>.
                        </span>
                      </p>
                      <p className="flex items-center gap-2 leading-relaxed">
                        <PlusSquare className="w-3.5 h-3.5 shrink-0 text-[#D4AF37]" />
                        <span>Tap <strong>Add</strong> in the top-right corner to finish.</span>
                      </p>
                    </>
                  ) : (
                    <>
                      <p className="font-semibold tracking-[0.06em] uppercase text-[10px] text-[#D4AF37]">
                        How to install on your phone or computer
                      </p>
                      <p className="flex items-center gap-2 leading-relaxed">
                        <Smartphone className="w-3.5 h-3.5 shrink-0 text-[#D4AF37]" />
                        <span>
                          Open your browser menu (<strong>⋮</strong>) and tap{' '}
                          <strong>Install App</strong> or <strong>Add to Home Screen</strong>.
                        </span>
                      </p>
                    </>
                  )}
                </motion.div>
              )}

              {installedNotice ? (
                <div className="mt-5 flex items-center justify-center gap-2 py-3 border border-[#6FB892]/40 bg-[#6FB892]/15 text-xs text-[#BEE6CE]">
                  <Check className="w-4 h-4" />
                  <span>App added to your device</span>
                </div>
              ) : (
                <div className="mt-5 flex flex-col sm:flex-row gap-2.5">
                  <button
                    type="button"
                    disabled={installing}
                    onClick={handleInstallClick}
                    className="flex-1 inline-flex items-center justify-center gap-2 px-5 py-3 bg-[#D4AF37] hover:bg-[#E2C25A] text-[#070709] text-xs font-semibold tracking-[0.14em] uppercase transition-colors cursor-pointer disabled:opacity-70"
                  >
                    <Download className="w-4 h-4" />
                    {installing ? 'Opening...' : 'Install App'}
                  </button>
                  <button
                    type="button"
                    onClick={onClose}
                    className="px-5 py-3 border border-white/15 hover:border-[#D4AF37]/45 text-xs tracking-[0.12em] uppercase text-[#C9C5BB] hover:text-[#F5F3EE] transition-colors cursor-pointer"
                  >
                    Maybe Later
                  </button>
                </div>
              )}
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

interface InstallAppButtonProps {
  pwa: PWAInstallState;
  onOpenInstructions: () => void;
  variant?: 'navbar' | 'footer';
}

export function InstallAppButton({
  pwa,
  onOpenInstructions,
  variant = 'footer',
}: InstallAppButtonProps) {
  if (pwa.isInstalled) return null;

  const handleClick = async () => {
    if (pwa.hasNativePrompt) {
      const outcome = await pwa.promptInstall();
      if (outcome !== 'unavailable') return;
    }
    onOpenInstructions();
  };

  if (variant === 'navbar') {
    return (
      <button
        type="button"
        onClick={handleClick}
        title="Install Luxury Watch House App"
        className="inline-flex items-center gap-1.5 px-2.5 py-1.5 border border-[#D4AF37]/40 bg-[#D4AF37]/10 hover:bg-[#D4AF37]/20 text-[10px] tracking-[0.14em] uppercase text-[#F5E7B8] transition-colors cursor-pointer shrink-0"
      >
        <Download className="w-3.5 h-3.5 text-[#D4AF37]" />
        <span className="hidden xl:inline">Install</span>
      </button>
    );
  }

  return (
    <button
      type="button"
      onClick={handleClick}
      className="inline-flex items-center gap-2 px-4 py-2 border border-[#D4AF37]/40 bg-[#D4AF37]/10 hover:bg-[#D4AF37]/20 text-[11px] tracking-[0.14em] uppercase text-[#F5E7B8] transition-colors cursor-pointer"
    >
      <Download className="w-3.5 h-3.5 text-[#D4AF37]" />
      <span>Install App</span>
    </button>
  );
}
