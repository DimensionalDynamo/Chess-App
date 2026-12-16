export type SoundKind = 'click' | 'move' | 'capture' | 'check' | 'success' | 'error' | 'win' | 'lose' | 'promote';

let ctx: AudioContext | null = null;

function audio(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  try {
    if (!ctx) {
      const Ctor = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!Ctor) return null;
      ctx = new Ctor();
    }
    if (ctx.state === 'suspended') void ctx.resume();
    return ctx;
  } catch {
    return null;
  }
}

function tone(ac: AudioContext, freq: number, startOffset: number, duration: number, type: OscillatorType, gainValue: number, endFreq?: number) {
  const now = ac.currentTime + startOffset;
  const osc = ac.createOscillator();
  const gain = ac.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, now);
  if (endFreq) osc.frequency.exponentialRampToValueAtTime(Math.max(30, endFreq), now + duration);
  gain.gain.setValueAtTime(0.0001, now);
  gain.gain.exponentialRampToValueAtTime(gainValue, now + 0.012);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
  osc.connect(gain);
  gain.connect(ac.destination);
  osc.start(now);
  osc.stop(now + duration + 0.02);
}

/** Short synthesised sounds. No audio files, so the app stays small and works offline. */
export function playSound(kind: SoundKind, enabled: boolean): void {
  if (!enabled) return;
  const ac = audio();
  if (!ac) return;
  try {
    switch (kind) {
      case 'click':
        tone(ac, 520, 0, 0.05, 'sine', 0.05);
        break;
      case 'move':
        tone(ac, 340, 0, 0.08, 'triangle', 0.12, 220);
        break;
      case 'capture':
        tone(ac, 200, 0, 0.14, 'triangle', 0.18, 90);
        tone(ac, 90, 0.01, 0.12, 'sine', 0.12, 60);
        break;
      case 'check':
        tone(ac, 660, 0, 0.1, 'square', 0.06);
        tone(ac, 880, 0.11, 0.14, 'square', 0.06);
        break;
      case 'success':
        tone(ac, 523.25, 0, 0.14, 'sine', 0.12);
        tone(ac, 659.25, 0.1, 0.14, 'sine', 0.12);
        tone(ac, 783.99, 0.2, 0.22, 'sine', 0.13);
        break;
      case 'promote':
        tone(ac, 587.33, 0, 0.1, 'triangle', 0.12);
        tone(ac, 880, 0.1, 0.2, 'triangle', 0.12);
        break;
      case 'error':
        tone(ac, 180, 0, 0.16, 'sawtooth', 0.07, 120);
        break;
      case 'win':
        tone(ac, 523.25, 0, 0.16, 'sine', 0.13);
        tone(ac, 659.25, 0.14, 0.16, 'sine', 0.13);
        tone(ac, 783.99, 0.28, 0.16, 'sine', 0.13);
        tone(ac, 1046.5, 0.42, 0.4, 'sine', 0.14);
        break;
      case 'lose':
        tone(ac, 392, 0, 0.2, 'sine', 0.11);
        tone(ac, 329.63, 0.18, 0.2, 'sine', 0.11);
        tone(ac, 261.63, 0.36, 0.36, 'sine', 0.11);
        break;
    }
  } catch {
    /* Never let sound break the app. */
  }
}
