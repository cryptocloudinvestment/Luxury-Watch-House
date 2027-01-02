import { useCallback, useEffect, useRef, useState } from 'react';
import { selectPreferredEnglishVoice } from '../lib/voiceGreetings';

const VOICE_ENABLED_STORAGE_KEY = 'lwh_voice_greetings_enabled_v1';
type GreetingKind = 'welcome' | 'shop';

const GREETING_TEXT: Record<GreetingKind, string> = {
  welcome: `Hello, and welcome to Mr. Victory Luxury Watch House. How is your day going? I hope you are doing well.${new Date().getMonth() === 0 ? ' Happy New Year!' : ''}`,
  shop: 'Hello again! I hope you are enjoying your time at Luxury Watch House. Before you leave, I hope you find something you love. Have a wonderful day!',
};

function isSpeechSynthesisSupported(): boolean {
  return (
    typeof window !== 'undefined' &&
    'speechSynthesis' in window &&
    typeof SpeechSynthesisUtterance !== 'undefined'
  );
}

function loadVoiceEnabledPreference(): boolean {
  try {
    return window.localStorage.getItem(VOICE_ENABLED_STORAGE_KEY) !== 'false';
  } catch {
    return true;
  }
}

export function useVoiceGreetings() {
  const supported = isSpeechSynthesisSupported();
  const [enabled, setEnabled] = useState(loadVoiceEnabledPreference);
  const [speaking, setSpeaking] = useState(false);
  const [voices, setVoices] = useState<SpeechSynthesisVoice[]>([]);
  const spokenGreetings = useRef<Set<GreetingKind>>(new Set());

  useEffect(() => {
    if (!supported) return;

    const synthesis = window.speechSynthesis;
    const updateVoices = () => setVoices(synthesis.getVoices());
    updateVoices();
    synthesis.addEventListener('voiceschanged', updateVoices);

    return () => {
      synthesis.removeEventListener('voiceschanged', updateVoices);
      synthesis.cancel();
    };
  }, [supported]);

  const toggle = useCallback(() => {
    const nextEnabled = !enabled;
    setEnabled(nextEnabled);
    try {
      window.localStorage.setItem(VOICE_ENABLED_STORAGE_KEY, String(nextEnabled));
    } catch {
      // Voice playback still works for the current page if storage is unavailable.
    }

    if (!nextEnabled && supported) {
      window.speechSynthesis.cancel();
      setSpeaking(false);
    }
  }, [enabled, supported]);

  const speak = useCallback(
    (kind: GreetingKind) => {
      if (!supported || !enabled || spokenGreetings.current.has(kind)) return;

      try {
        const utterance = new SpeechSynthesisUtterance(GREETING_TEXT[kind]);
        const availableVoices = window.speechSynthesis.getVoices();
        const voice = selectPreferredEnglishVoice(availableVoices.length ? availableVoices : voices);
        if (voice) {
          utterance.voice = voice;
          utterance.lang = voice.lang;
        } else {
          utterance.lang = 'en-GB';
        }
        utterance.rate = 0.92;
        utterance.pitch = 1.04;
        utterance.volume = 0.88;
        utterance.onstart = () => setSpeaking(true);
        utterance.onend = () => setSpeaking(false);
        utterance.onerror = (event) => {
          setSpeaking(false);
          if (event.error !== 'canceled' && event.error !== 'interrupted') {
            console.warn('Unable to play the voice greeting:', event.error);
          }
        };

        window.speechSynthesis.speak(utterance);
        spokenGreetings.current.add(kind);
      } catch (error) {
        console.warn('Unable to start the voice greeting:', error);
      }
    },
    [enabled, supported, voices],
  );

  const speakWelcome = useCallback(() => speak('welcome'), [speak]);
  const speakShop = useCallback(() => {
    if (!spokenGreetings.current.has('welcome')) speak('welcome');
    speak('shop');
  }, [speak]);

  return { enabled, supported, speaking, toggle, speakWelcome, speakShop };
}
