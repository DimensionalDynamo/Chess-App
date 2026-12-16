import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import type { Progress, Settings } from '../types';

const KEY = 'rookwise.progress.v1';

export const DEFAULT_SETTINGS: Settings = {
  voice: true,
  sound: true,
  coach: 'sage',
  theme: 'walnut',
  showEval: true,
  showCoach: true,
  showCoords: true,
};

export const DEFAULT_PROGRESS: Progress = {
  name: '',
  xp: 0,
  streak: 0,
  lastDay: '',
  lessonSteps: {},
  completedLessons: [],
  solvedPuzzles: [],
  gamesPlayed: 0,
  gamesWon: 0,
  gamesLost: 0,
  gamesDrawn: 0,
  settings: DEFAULT_SETTINGS,
};

export function dayKey(d = new Date()): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

/** Current streak as it should be displayed: a missed day breaks it. */
export function displayStreak(p: Progress): number {
  if (!p.lastDay) return 0;
  const today = dayKey();
  const yesterday = dayKey(new Date(Date.now() - 86400000));
  return p.lastDay === today || p.lastDay === yesterday ? p.streak : 0;
}

function bumpStreak(p: Progress): Progress {
  const today = dayKey();
  if (p.lastDay === today) return p;
  const yesterday = dayKey(new Date(Date.now() - 86400000));
  return { ...p, streak: p.lastDay === yesterday ? p.streak + 1 : 1, lastDay: today };
}

function load(): Progress {
  if (typeof window === 'undefined') return DEFAULT_PROGRESS;
  try {
    const raw = window.localStorage.getItem(KEY);
    if (!raw) return DEFAULT_PROGRESS;
    const parsed = JSON.parse(raw) as Partial<Progress>;
    return {
      ...DEFAULT_PROGRESS,
      ...parsed,
      lessonSteps: parsed.lessonSteps ?? {},
      completedLessons: parsed.completedLessons ?? [],
      solvedPuzzles: parsed.solvedPuzzles ?? [],
      settings: { ...DEFAULT_SETTINGS, ...(parsed.settings ?? {}) },
    };
  } catch {
    return DEFAULT_PROGRESS;
  }
}

interface ProgressContextValue {
  progress: Progress;
  update: (fn: (p: Progress) => Progress, opts?: { streak?: boolean }) => void;
  addXp: (amount: number) => void;
  setLessonStep: (lessonId: string, step: number) => void;
  completeLesson: (lessonId: string, xp: number) => void;
  solvePuzzle: (puzzleId: string) => void;
  recordGame: (result: 'win' | 'loss' | 'draw') => void;
  setSettings: (patch: Partial<Settings>) => void;
  setName: (name: string) => void;
  resetProgress: () => void;
}

const ProgressContext = createContext<ProgressContextValue | null>(null);

export function ProgressProvider({ children }: { children: ReactNode }) {
  const [progress, setProgress] = useState<Progress>(() => load());

  useEffect(() => {
    try {
      window.localStorage.setItem(KEY, JSON.stringify(progress));
    } catch {
      /* Storage can be full or blocked. The app still works for this session. */
    }
  }, [progress]);

  const update = useCallback((fn: (p: Progress) => Progress, opts?: { streak?: boolean }) => {
    setProgress((prev) => {
      let next = fn(prev);
      if (opts?.streak) next = bumpStreak(next);
      return next;
    });
  }, []);

  const value = useMemo<ProgressContextValue>(
    () => ({
      progress,
      update,
      addXp: (amount) => update((p) => ({ ...p, xp: p.xp + amount }), { streak: true }),
      setLessonStep: (lessonId, step) =>
        update((p) => ({
          ...p,
          lessonSteps: { ...p.lessonSteps, [lessonId]: Math.max(p.lessonSteps[lessonId] ?? 0, step) },
        })),
      completeLesson: (lessonId, xp) =>
        update(
          (p) => {
            const already = p.completedLessons.includes(lessonId);
            return {
              ...p,
              lessonSteps: { ...p.lessonSteps, [lessonId]: 999 },
              completedLessons: already ? p.completedLessons : [...p.completedLessons, lessonId],
              xp: already ? p.xp : p.xp + xp,
            };
          },
          { streak: true },
        ),
      solvePuzzle: (puzzleId) =>
        update(
          (p) => {
            const first = !p.solvedPuzzles.includes(puzzleId);
            return {
              ...p,
              solvedPuzzles: first ? [...p.solvedPuzzles, puzzleId] : p.solvedPuzzles,
              xp: first ? p.xp + 15 : p.xp,
            };
          },
          { streak: true },
        ),
      recordGame: (result) =>
        update(
          (p) => ({
            ...p,
            gamesPlayed: p.gamesPlayed + 1,
            gamesWon: p.gamesWon + (result === 'win' ? 1 : 0),
            gamesLost: p.gamesLost + (result === 'loss' ? 1 : 0),
            gamesDrawn: p.gamesDrawn + (result === 'draw' ? 1 : 0),
            xp: p.xp + (result === 'win' ? 60 : result === 'draw' ? 35 : 20),
          }),
          { streak: true },
        ),
      setSettings: (patch) => update((p) => ({ ...p, settings: { ...p.settings, ...patch } })),
      setName: (name) => update((p) => ({ ...p, name: name.slice(0, 24) })),
      resetProgress: () =>
        setProgress((p) => ({ ...DEFAULT_PROGRESS, name: p.name, settings: p.settings })),
    }),
    [progress, update],
  );

  return <ProgressContext.Provider value={value}>{children}</ProgressContext.Provider>;
}

export function useProgress(): ProgressContextValue {
  const ctx = useContext(ProgressContext);
  if (!ctx) throw new Error('useProgress must be used inside ProgressProvider');
  return ctx;
}
