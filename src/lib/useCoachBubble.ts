import { useCallback, useEffect, useRef, useState } from 'react';
import { COACH_BY_ID } from '../data/coaches';
import { useProgress } from './storage';
import { speak, stopSpeaking } from './speech';
import { coachLine } from './coachTalk';
import type { Coach, CoachId, LineKey } from '../types';

export interface Bubble {
  text: string;
  id: number;
}

/**
 * Shared coach state for a page: the active coach, the current speech bubble,
 * `say(text)` to show and speak a line, and `react(key)` to pick from the
 * coach's line bank for an event.
 */
export function useCoachBubble(opts?: { intro?: LineKey; coachId?: CoachId }) {
  const intro = opts?.intro ?? 'greeting';
  const { progress } = useProgress();
  const coach: Coach = COACH_BY_ID[opts?.coachId ?? progress.settings.coach];
  const voiceOn = progress.settings.voice;
  const soundOn = progress.settings.sound;
  const [bubble, setBubble] = useState<Bubble>(() => ({ text: coachLine(coach, intro), id: 0 }));
  const coachRef = useRef(coach.id);

  useEffect(() => {
    if (coachRef.current !== coach.id) {
      coachRef.current = coach.id;
      stopSpeaking();
      setBubble((b) => ({ text: coachLine(coach, intro), id: b.id + 1 }));
    }
  }, [coach, intro]);

  useEffect(() => () => stopSpeaking(), []);

  const say = useCallback(
    (text: string, spoken?: string) => {
      setBubble((b) => ({ text, id: b.id + 1 }));
      speak(spoken ?? text, coach, voiceOn);
    },
    [coach, voiceOn],
  );

  const react = useCallback(
    (key: LineKey, spoken?: string) => {
      const text = coachLine(coach, key);
      setBubble((b) => ({ text, id: b.id + 1 }));
      speak(spoken ?? text, coach, voiceOn);
      return text;
    },
    [coach, voiceOn],
  );

  return { coach, voiceOn, soundOn, bubble, say, react };
}
