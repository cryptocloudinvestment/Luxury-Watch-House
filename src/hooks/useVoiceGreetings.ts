import { useCallback, useEffect, useRef, useState } from 'react';
import {
  getLastVoiceGreeting,
  hasCompletedVoiceGreeting,
  hasHeardVoiceGreeting,
  markLastVoiceGreeting,
  markVoiceGreetingCompleted,
  markVoiceGreetingHeard,
} from '../lib/voiceGreetings';

const VOICE_ENABLED_STORAGE_KEY = 'lwh_voice_greetings_enabled_v1';
const GREETING_AUDIO: Record<'welcome' | 'shop', string> = {
  welcome: '/audio/welcome.wav',
  shop: '/audio/shop.wav',
};

function isAudioSupported(): boolean {
  if (typeof window === 'undefined') return false;
  const audio = document.createElement('audio');
  return typeof audio.play === 'function' && audio.canPlayType('audio/wav') !== '';
}

function loadVoiceEnabledPreference(): boolean {
  try {
    return window.localStorage.getItem(VOICE_ENABLED_STORAGE_KEY) !== 'false';
  } catch {
    return true;
  }
}

function saveVoiceEnabledPreference(enabled: boolean): void {
  try {
    window.localStorage.setItem(VOICE_ENABLED_STORAGE_KEY, String(enabled));
  } catch {
    // Voice playback still works for the current page if storage is unavailable.
  }
}

export function useVoiceGreetings() {
  const supported = isAudioSupported();
  const [enabled, setEnabled] = useState(loadVoiceEnabledPreference);
  const enabledRef = useRef(enabled);
  const [speaking, setSpeaking] = useState(false);
  const [welcomeAutoplayBlocked, setWelcomeAutoplayBlocked] = useState(false);
  const [welcomeFinished, setWelcomeFinished] = useState(() =>
    hasCompletedVoiceGreeting('welcome'),
  );
  const [replayAvailable, setReplayAvailable] = useState(() => Boolean(getLastVoiceGreeting()));
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const lastGreetingRef = useRef(getLastVoiceGreeting());
  const playbackIdRef = useRef(0);
  const welcomeRequestedRef = useRef(false);

  useEffect(() => {
    enabledRef.current = enabled;
  }, [enabled]);

  useEffect(
    () => () => {
      playbackIdRef.current += 1;
      audioRef.current?.pause();
      audioRef.current = null;
    },
    [],
  );

  const stop = useCallback(() => {
    playbackIdRef.current += 1;
    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current.currentTime = 0;
    }
    setSpeaking(false);
  }, []);

  const playGreeting = useCallback(
    async (kind: 'welcome' | 'shop', replay = false) => {
      if (!supported || !enabledRef.current || (!replay && hasHeardVoiceGreeting(kind))) {
        return;
      }

      const playbackId = ++playbackIdRef.current;
      const audio = audioRef.current || new Audio();
      audioRef.current = audio;
      audio.pause();
      audio.currentTime = 0;
      audio.preload = 'none';
      audio.src = GREETING_AUDIO[kind];
      setSpeaking(false);
      if (kind === 'welcome') setWelcomeFinished(false);

      audio.onended = () => {
        if (playbackIdRef.current !== playbackId) return;
        setSpeaking(false);
        markVoiceGreetingCompleted(kind);
        if (kind === 'welcome') setWelcomeFinished(true);
      };
      audio.onerror = () => {
        if (playbackIdRef.current !== playbackId) return;
        setSpeaking(false);
        if (kind === 'welcome') setWelcomeAutoplayBlocked(true);
        console.warn(`Unable to load the ${kind} voice narration.`);
      };

      try {
        await audio.play();
        if (playbackIdRef.current !== playbackId) return;
        markVoiceGreetingHeard(kind);
        markLastVoiceGreeting(kind);
        lastGreetingRef.current = kind;
        setReplayAvailable(true);
        setSpeaking(true);
        setWelcomeAutoplayBlocked(false);
      } catch (error) {
        if (playbackIdRef.current !== playbackId) return;
        setSpeaking(false);
        const errorName = error instanceof Error ? error.name : '';
        if (kind === 'welcome' && errorName === 'NotAllowedError') {
          setWelcomeAutoplayBlocked(true);
        } else if (errorName !== 'AbortError') {
          console.warn(`Unable to start the ${kind} voice narration.`, error);
        }
      }
    },
    [supported],
  );

  const speakWelcome = useCallback(() => {
    welcomeRequestedRef.current = true;
    void playGreeting('welcome');
  }, [playGreeting]);

  const speakShop = useCallback(() => {
    void playGreeting('shop');
  }, [playGreeting]);

  const dismissWelcome = useCallback(() => {
    welcomeRequestedRef.current = false;
    stop();
  }, [stop]);

  const toggle = useCallback(() => {
    const nextEnabled = !enabledRef.current;
    enabledRef.current = nextEnabled;
    setEnabled(nextEnabled);
    saveVoiceEnabledPreference(nextEnabled);

    if (!nextEnabled) {
      setWelcomeAutoplayBlocked(false);
      stop();
    } else if (welcomeRequestedRef.current && !hasHeardVoiceGreeting('welcome')) {
      void playGreeting('welcome');
    }
  }, [playGreeting, stop]);

  const enableWelcomeVoice = useCallback(() => {
    welcomeRequestedRef.current = true;
    enabledRef.current = true;
    setEnabled(true);
    saveVoiceEnabledPreference(true);
    void playGreeting('welcome');
  }, [playGreeting]);

  const replayLast = useCallback(() => {
    const lastGreeting = lastGreetingRef.current;
    if (lastGreeting) void playGreeting(lastGreeting, true);
  }, [playGreeting]);

  return {
    enabled,
    supported,
    speaking,
    welcomeAutoplayBlocked,
    welcomeFinished,
    replayAvailable,
    toggle,
    enableWelcomeVoice,
    speakWelcome,
    speakShop,
    dismissWelcome,
    replayLast,
  };
}
