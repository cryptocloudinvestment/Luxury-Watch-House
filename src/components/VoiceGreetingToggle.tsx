import { RotateCcw, Volume2, VolumeX } from 'lucide-react';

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

interface VoiceReplayButtonProps {
  enabled: boolean;
  supported: boolean;
  available: boolean;
  onReplay: () => void;
  className?: string;
}

export function VoiceReplayButton({
  enabled,
  supported,
  available,
  onReplay,
  className = '',
}: VoiceReplayButtonProps) {
  const label = !supported
    ? 'Audio playback is unavailable'
    : !available
      ? 'No voice narration to replay yet'
      : enabled
        ? 'Replay last voice narration'
        : 'Enable voice to replay the last narration';

  return (
    <button
      type="button"
      onClick={onReplay}
      disabled={!supported || !available || !enabled}
      aria-label={label}
      title={label}
      className={`inline-flex items-center justify-center text-[#D6D3CB] hover:text-[#E8CF87] transition-colors cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed ${className}`}
    >
      <RotateCcw className="w-[16px] h-[16px] stroke-[1.6]" />
    </button>
  );
}
