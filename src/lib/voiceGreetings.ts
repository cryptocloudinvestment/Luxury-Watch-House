export type VoiceGreetingKind = 'welcome' | 'shop';

const HEARD_STORAGE_KEYS: Record<VoiceGreetingKind, string> = {
  welcome: 'lwh_voice_welcome_heard_v2',
  shop: 'lwh_voice_shop_heard_v2',
};

const COMPLETED_STORAGE_KEYS: Record<VoiceGreetingKind, string> = {
  welcome: 'lwh_voice_welcome_completed_v2',
  shop: 'lwh_voice_shop_completed_v2',
};

const LAST_GREETING_STORAGE_KEY = 'lwh_voice_last_greeting_v2';
const WELCOME_INTRO_COMPLETED_STORAGE_KEY = 'lwh_welcome_intro_completed_v2';

function readSessionValue(key: string): string | null {
  try {
    return window.sessionStorage.getItem(key);
  } catch {
    return null;
  }
}

function writeSessionValue(key: string, value: string): void {
  try {
    window.sessionStorage.setItem(key, value);
  } catch {
    // Voice playback remains available when session storage is disabled.
  }
}

export function hasHeardVoiceGreeting(kind: VoiceGreetingKind): boolean {
  return readSessionValue(HEARD_STORAGE_KEYS[kind]) === '1';
}

export function markVoiceGreetingHeard(kind: VoiceGreetingKind): void {
  writeSessionValue(HEARD_STORAGE_KEYS[kind], '1');
}

export function hasCompletedVoiceGreeting(kind: VoiceGreetingKind): boolean {
  return readSessionValue(COMPLETED_STORAGE_KEYS[kind]) === '1';
}

export function markVoiceGreetingCompleted(kind: VoiceGreetingKind): void {
  writeSessionValue(COMPLETED_STORAGE_KEYS[kind], '1');
}

export function getLastVoiceGreeting(): VoiceGreetingKind | null {
  const last = readSessionValue(LAST_GREETING_STORAGE_KEY);
  return last === 'welcome' || last === 'shop' ? last : null;
}

export function markLastVoiceGreeting(kind: VoiceGreetingKind): void {
  writeSessionValue(LAST_GREETING_STORAGE_KEY, kind);
}

export function hasCompletedWelcomeIntro(): boolean {
  return readSessionValue(WELCOME_INTRO_COMPLETED_STORAGE_KEY) === '1';
}

export function markWelcomeIntroCompleted(): void {
  writeSessionValue(WELCOME_INTRO_COMPLETED_STORAGE_KEY, '1');
}
