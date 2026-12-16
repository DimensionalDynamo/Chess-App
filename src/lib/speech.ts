import type { Coach } from '../types';
import { sanToSpeech } from './chessUtils';

let voices: SpeechSynthesisVoice[] = [];
let hooked = false;

function refreshVoices() {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
  try {
    voices = window.speechSynthesis.getVoices().filter((v) => v.lang.toLowerCase().startsWith('en'));
  } catch {
    voices = [];
  }
}

function hook() {
  if (hooked || typeof window === 'undefined' || !('speechSynthesis' in window)) return;
  hooked = true;
  refreshVoices();
  try {
    window.speechSynthesis.addEventListener('voiceschanged', refreshVoices);
  } catch {
    /* ignore */
  }
}

export function voiceAvailable(): boolean {
  return typeof window !== 'undefined' && 'speechSynthesis' in window && typeof SpeechSynthesisUtterance !== 'undefined';
}

export function refreshSpeechVoices() {
  hook();
  refreshVoices();
}

export function countVoices(): number {
  hook();
  if (!voices.length) refreshVoices();
  return voices.length;
}

function clean(text: string): string {
  return text
    .replace(/[\u{1F000}-\u{1FAFF}\u{2600}-\u{27BF}\u{2B00}-\u{2BFF}\u{FE0F}]/gu, '')
    .replace(/[“”]/g, '"')
    .replace(/\s+/g, ' ')
    .trim();
}

function pickVoice(coach: Coach): SpeechSynthesisVoice | null {
  if (!voices.length) refreshVoices();
  if (!voices.length) return null;
  for (const wanted of coach.voice.prefer) {
    const needle = wanted.toLowerCase();
    const hit = voices.find((v) => v.name.toLowerCase().includes(needle));
    if (hit) return hit;
  }
  // Stable per-coach fallback so different coaches still sound different when possible.
  let sum = 0;
  for (let i = 0; i < coach.id.length; i++) sum += coach.id.charCodeAt(i);
  const preferred = voices.filter((v) => v.localService);
  const pool = preferred.length ? preferred : voices;
  return pool[sum % pool.length];
}

export function stopSpeaking() {
  if (!voiceAvailable()) return;
  try {
    window.speechSynthesis.cancel();
  } catch {
    /* ignore */
  }
}

/** Speak a line in a coach's voice. Always safe to call; does nothing when disabled or unsupported. */
export function speak(text: string, coach: Coach, enabled: boolean, rateScale = 1): void {
  if (!enabled || !text) return;
  if (!voiceAvailable()) return;
  const cleaned = clean(text);
  if (!cleaned) return;
  try {
    const synth = window.speechSynthesis;
    synth.cancel();
    const u = new SpeechSynthesisUtterance(cleaned);
    const v = pickVoice(coach);
    if (v) {
      u.voice = v;
      u.lang = v.lang;
    } else {
      u.lang = 'en-US';
    }
    u.pitch = Math.max(0, Math.min(2, coach.voice.pitch));
    u.rate = Math.max(0.5, Math.min(1.6, coach.voice.rate * rateScale));
    u.volume = 1;
    synth.speak(u);
  } catch {
    /* Speech is an enhancement; never break the app. */
  }
}

/** Speak a move in a coach's voice, using human words ("Knight takes f7, check"). */
export function speakMove(san: string, coach: Coach, enabled: boolean, prefix = ''): void {
  const spoken = sanToSpeech(san);
  if (!spoken) return;
  speak(prefix ? `${prefix} ${spoken}.` : spoken + '.', coach, enabled);
}
