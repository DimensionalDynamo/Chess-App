export type CoachId = 'sage' | 'blaze' | 'vera' | 'knox' | 'pip' | 'mira';

export type LineKey =
  | 'hello'
  | 'greeting'
  | 'praise'
  | 'good'
  | 'inaccuracy'
  | 'mistake'
  | 'blunder'
  | 'hint'
  | 'thinking'
  | 'capture'
  | 'check'
  | 'win'
  | 'lose'
  | 'draw'
  | 'correct'
  | 'wrong'
  | 'lessonStart'
  | 'lessonDone'
  | 'puzzleStart'
  | 'puzzleSolved'
  | 'puzzleMiss'
  | 'promote';

export interface Coach {
  id: CoachId;
  name: string;
  role: string;
  tagline: string;
  bio: string;
  style: string;
  /** Main accent colour. */
  color: string;
  /** Deep colour used for gradients. */
  deep: string;
  /** Piece emblem shown in the avatar. */
  emblem: 'wK' | 'wQ' | 'wR' | 'wB' | 'wN' | 'wP';
  /** Short monogram. */
  monogram: string;
  voice: {
    pitch: number;
    rate: number;
    prefer: string[];
  };
  lines: Record<LineKey, string[]>;
}

export type Step =
  | {
      kind: 'read';
      title?: string;
      text: string;
      fen?: string;
      highlight?: string[];
      arrows?: [string, string][];
      tip?: string;
    }
  | {
      kind: 'quiz';
      text: string;
      fen?: string;
      options: string[];
      answer: number;
      explain: string;
      highlight?: string[];
      arrows?: [string, string][];
    }
  | {
      kind: 'move';
      text: string;
      fen: string;
      /** SAN line. Even indexes are the student's moves; odd indexes are automatic replies. */
      line: string[];
      hint: string;
      explain: string;
      highlight?: string[];
      arrows?: [string, string][];
    };

export interface Lesson {
  id: string;
  title: string;
  blurb: string;
  minutes: number;
  xp: number;
  icon: string;
  steps: Step[];
}

export interface Course {
  id: string;
  title: string;
  subtitle: string;
  description: string;
  level: string;
  /** Emoji or short glyph. */
  icon: string;
  color: string;
  deep: string;
  lessons: Lesson[];
}

export type PuzzleTheme = 'mate1' | 'mate2' | 'material' | 'endgame';

export interface Puzzle {
  id: string;
  title: string;
  theme: PuzzleTheme;
  fen: string;
  /** SAN line. Even indexes are the student's moves; odd indexes are automatic replies. */
  moves: string[];
  task: string;
  hint: string;
  explanation: string;
  rating: number;
}

export interface Opening {
  id: string;
  name: string;
  eco: string;
  side: 'White' | 'Black';
  color: string;
  summary: string;
  /** SAN line from the starting position. */
  moves: string[];
  ideas: string[];
  keySquares?: string[];
}

export type BoardThemeId = 'walnut' | 'midnight' | 'emerald' | 'slate';

export interface Settings {
  voice: boolean;
  sound: boolean;
  coach: CoachId;
  theme: BoardThemeId;
  showEval: boolean;
  showCoach: boolean;
  showCoords: boolean;
}

export interface Progress {
  name: string;
  xp: number;
  streak: number;
  lastDay: string;
  /** lessonId -> number of completed steps */
  lessonSteps: Record<string, number>;
  completedLessons: string[];
  solvedPuzzles: string[];
  gamesPlayed: number;
  gamesWon: number;
  gamesLost: number;
  gamesDrawn: number;
  settings: Settings;
}

export interface EngineLevel {
  id: string;
  name: string;
  elo: number;
  blurb: string;
  /** 0-20 Stockfish skill level. */
  skill: number;
  depth: number;
  movetime: number;
  /** Chance that the coach plays a random legal move (beginner levels). */
  random: number;
  /** Use Stockfish's strength limiter with UCI_Elo. */
  limitStrength: boolean;
  /** Label shown on the level chip. */
  label: string;
}

export interface EngineLine {
  pv: string[];
  cpWhite: number | null;
  mateWhite: number | null;
}

export interface Analysis {
  bestUci: string;
  bestSan: string;
  cpWhite: number | null;
  mateWhite: number | null;
  /** White-perspective score in pawns, mates mapped to +-100. */
  evalWhite: number;
  depth: number;
  pvSan: string[];
  lines: EngineLine[];
  fallback: boolean;
}
