import { useEffect, useState } from 'react';
import { Watch } from 'lucide-react';
import { safeUrl } from '../lib/format';

interface SafeImageProps {
  src?: string;
  alt: string;
  className?: string;
  fallbackLabel?: string;
  loading?: 'lazy' | 'eager';
}

export function SafeImage({
  src,
  alt,
  className = '',
  fallbackLabel,
  loading = 'lazy',
}: SafeImageProps) {
  const [failed, setFailed] = useState(false);
  const validSrc = safeUrl(src || '');

  useEffect(() => {
    setFailed(false);
  }, [src]);

  if (!validSrc || failed) {
    return (
      <div
        className={`flex flex-col items-center justify-center bg-gradient-to-br from-[#14161b] via-[#0d0e12] to-[#171510] text-[#ABA8A0] border border-white/5 ${className}`}
        role="img"
        aria-label={alt}
      >
        <Watch className="w-8 h-8 text-[#D4AF37]/50 mb-2 stroke-[1.25]" />
        {fallbackLabel && (
          <span className="text-[11px] tracking-[0.12em] uppercase text-[#ABA8A0]/80 px-4 text-center">
            {fallbackLabel}
          </span>
        )}
      </div>
    );
  }

  return (
    <img
      src={validSrc}
      alt={alt}
      loading={loading}
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={className}
    />
  );
}
