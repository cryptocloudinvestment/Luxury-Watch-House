import { Volume2, VolumeX } from 'lucide-react';

interface VoiceGreetingToggleProps {
  enabled: boolean;
  supported: boolean;
  speaking: boolean;
  onToggle: () => void;
  showLabel?: boolean;
  className?: string;
}

export function VoiceGreetingToggle({
  enabled,
  supported,
  speaking,
  onToggle,
  showLabel = false,
  className = '',
}: VoiceGreetingToggleProps) {
  const label = !supported
    ? 'Voice greetings are unavailable in this browser'
    : enabled
      ? 'Mute voice greetings'
      : 'Enable voice greetings';
  const Icon = enabled && supported ? Volume2 : VolumeX;

  return (
    <button
      type="button"
      onClick={onToggle}
      disabled={!supported}
      aria-label={label}
      aria-pressed={enabled && supported}
      title={label}
      className={`items-center justify-center gap-2 text-[#D6D3CB] hover:text-[#E8CF87] transition-colors cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed ${className}`}
    >
      {showLabel && (
        <span>
          {!supported
            ? 'Voice greetings unavailable'
            : enabled
              ? 'Voice greetings on'
              : 'Voice greetings off'}
        </span>
      )}
      <Icon className={`w-[18px] h-[18px] stroke-[1.6] ${speaking ? 'animate-pulse text-[#E8CF87]' : ''}`} />
    </button>
  );
}
