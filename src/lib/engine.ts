import { Chess } from 'chess.js';
import type { Analysis, EngineLevel, EngineLine } from '../types';
import { fallbackAnalyze } from './simpleEngine';
import { uciLineToSan, uciToSan } from './chessUtils';

/**
 * All strengths are free. Levels under 1320 Elo use a low skill setting, a shallow
 * search and (for the weakest coaches) an occasional random legal move. Higher
 * levels use Stockfish's strength limiter. Full Power removes every limit.
 */
export const ENGINE_LEVELS: EngineLevel[] = [
  {
    id: 'pawn',
    name: 'Pawn',
    elo: 400,
    label: '400',
    blurb: 'Just learning. Misses tactics and gives you chances.',
    skill: 0,
    depth: 1,
    movetime: 150,
    random: 0.55,
    limitStrength: false,
  },
  {
    id: 'knight',
    name: 'Knight',
    elo: 700,
    label: '700',
    blurb: 'Knows how the pieces move, still leaves pieces loose.',
    skill: 0,
    depth: 2,
    movetime: 180,
    random: 0.35,
    limitStrength: false,
  },
  {
    id: 'bishop',
    name: 'Bishop',
    elo: 1000,
    label: '1000',
    blurb: 'Sees one-move threats. Punishes obvious blunders.',
    skill: 2,
    depth: 3,
    movetime: 220,
    random: 0.15,
    limitStrength: false,
  },
  {
    id: 'rook',
    name: 'Rook',
    elo: 1300,
    label: '1300',
    blurb: 'A steady club player. Tactics are on the menu.',
    skill: 5,
    depth: 6,
    movetime: 320,
    random: 0.02,
    limitStrength: false,
  },
  {
    id: 'queen',
    name: 'Queen',
    elo: 1600,
    label: '1600',
    blurb: 'Strong club level. Punishes mistakes at once.',
    skill: 20,
    depth: 16,
    movetime: 500,
    random: 0,
    limitStrength: true,
  },
  {
    id: 'king',
    name: 'King',
    elo: 1900,
    label: '1900',
    blurb: 'Tournament strength. Precise tactics and clean plans.',
    skill: 20,
    depth: 18,
    movetime: 650,
    random: 0,
    limitStrength: true,
  },
  {
    id: 'master',
    name: 'Master',
    elo: 2200,
    label: '2200',
    blurb: 'Master strength. Very few chances given.',
    skill: 20,
    depth: 20,
    movetime: 850,
    random: 0,
    limitStrength: true,
  },
  {
    id: 'grandmaster',
    name: 'Grandmaster',
    elo: 2500,
    label: '2500',
    blurb: 'Elite strength. Bring your best calculation.',
    skill: 20,
    depth: 22,
    movetime: 1100,
    random: 0,
    limitStrength: true,
  },
  {
    id: 'fullpower',
    name: 'Full Power',
    elo: 3190,
    label: 'FULL',
    blurb: 'No limits, no paywall. Stockfish at full strength.',
    skill: 20,
    depth: 24,
    movetime: 1800,
    random: 0,
    limitStrength: false,
  },
];

export interface GoOptions {
  depth?: number;
  movetime?: number;
  skill?: number;
  limitStrength?: boolean;
  elo?: number;
  multipv?: number;
}

interface RawLine {
  idx: number;
  cp: number | null;
  mate: number | null;
  pv: string[];
  depth: number;
}

function toWhite(cp: number | null, mate: number | null, turn: 'w' | 'b'): { cpWhite: number | null; mateWhite: number | null } {
  if (mate != null) return { cpWhite: null, mateWhite: turn === 'w' ? mate : -mate };
  const value = cp ?? 0;
  return { cpWhite: turn === 'w' ? value : -value, mateWhite: null };
}

/** Convert a white-perspective evaluation to a single pawn-like number. Mates are +-15..20. */
export function evalToNumber(cpWhite: number | null, mateWhite: number | null): number {
  if (mateWhite != null) {
    const mag = Math.max(0.5, Math.min(Math.abs(mateWhite), 10));
    return mateWhite > 0 ? 20 - mag * 0.5 : -20 + mag * 0.5;
  }
  return (cpWhite ?? 0) / 100;
}

export function formatEval(cpWhite: number | null, mateWhite: number | null): string {
  if (mateWhite != null) return (mateWhite > 0 ? '#' : '-#') + Math.abs(mateWhite);
  if (cpWhite == null) return '0.0';
  const v = cpWhite / 100;
  const sign = v > 0 ? '+' : v < 0 ? '−' : '';
  return sign + Math.abs(v).toFixed(1);
}

/** White's expected score (0-100) for the evaluation bar. */
export function winPercent(cpWhite: number | null, mateWhite: number | null): number {
  if (mateWhite != null) return mateWhite > 0 ? 100 : 0;
  const cp = cpWhite ?? 0;
  const p = 100 / (1 + Math.exp(-cp / 380));
  return Math.max(2, Math.min(98, p));
}

export function scoreText(cpWhite: number | null, mateWhite: number | null): string {
  if (mateWhite != null) return mateWhite > 0 ? `Mate in ${Math.abs(mateWhite)}` : `Mated in ${Math.abs(mateWhite)}`;
  const v = (cpWhite ?? 0) / 100;
  if (Math.abs(v) < 0.25) return 'Equal';
  return v > 0 ? `White +${v.toFixed(1)}` : `Black +${Math.abs(v).toFixed(1)}`;
}

class Engine {
  private worker: Worker | null = null;
  private initPromise: Promise<boolean> | null = null;
  private initResolve: ((ok: boolean) => void) | null = null;
  private listeners = new Set<(line: string) => void>();
  private queue: Promise<unknown> = Promise.resolve();
  private unavailable = false;
  private _name = 'Stockfish 19 Lite';

  get name(): string {
    return this._name;
  }

  private failInit() {
    this.unavailable = true;
    if (this.worker) {
      try {
        this.worker.terminate();
      } catch {
        /* ignore */
      }
      this.worker = null;
    }
    if (this.initResolve) {
      const r = this.initResolve;
      this.initResolve = null;
      r(false);
    }
  }

  private ensure(): Promise<boolean> {
    if (this.worker) return Promise.resolve(true);
    if (this.unavailable || typeof Worker === 'undefined') {
      this.unavailable = true;
      return Promise.resolve(false);
    }
    if (this.initPromise) return this.initPromise;
    this.initPromise = new Promise<boolean>((resolve) => {
      this.initResolve = resolve;
      try {
        const w = new Worker('/engine/stockfish-19-lite-single.js');
        this.worker = w;
        const timer = window.setTimeout(() => {
          if (this.initResolve) this.failInit();
        }, 15000);
        w.onmessage = (e: MessageEvent) => {
          const line = typeof e.data === 'string' ? e.data : '';
          if (!line) return;
          if (line.startsWith('id name')) this._name = line.slice(7).trim();
          if (line === 'uciok') w.postMessage('isready');
          if (line === 'readyok' && this.initResolve) {
            window.clearTimeout(timer);
            const r = this.initResolve;
            this.initResolve = null;
            r(true);
          }
          this.listeners.forEach((l) => l(line));
        };
        w.onerror = () => this.failInit();
        w.postMessage('uci');
      } catch {
        this.failInit();
      }
    });
    return this.initPromise;
  }

  /** Resolves true when the Stockfish WASM worker is ready, false when the fallback will be used. */
  async ready(): Promise<boolean> {
    return this.ensure();
  }

  private analyzeStockfish(fen: string, opts: GoOptions): Promise<{ best: string; lines: RawLine[]; depth: number }> {
    return new Promise((resolve, reject) => {
      const w = this.worker;
      if (!w) {
        reject(new Error('Engine is not ready'));
        return;
      }
      const multipv = Math.max(1, Math.min(5, opts.multipv ?? 1));
      const set = (name: string, value: string | number) => w.postMessage(`setoption name ${name} value ${value}`);
      set('UCI_LimitStrength', opts.limitStrength ? 'true' : 'false');
      if (opts.limitStrength) set('UCI_Elo', opts.elo ?? 1600);
      set('Skill Level', opts.skill ?? 20);
      set('MultiPV', multipv);
      w.postMessage(`position fen ${fen}`);
      const depth = opts.depth ?? 12;
      const movetime = opts.movetime ?? 800;
      if (opts.depth && opts.movetime) w.postMessage(`go depth ${depth} movetime ${movetime}`);
      else if (opts.depth) w.postMessage(`go depth ${depth}`);
      else w.postMessage(`go movetime ${movetime}`);

      const raw = new Map<number, RawLine>();
      let lastInfo: RawLine | null = null;
      let done = false;
      const timer = window.setTimeout(() => {
        if (!done) w.postMessage('stop');
      }, Math.max(6000, movetime * 2 + 3000));

      const listener = (line: string) => {
        if (line.startsWith('info ') && line.includes(' pv ')) {
          const d = line.match(/ depth (\d+)/);
          const mp = line.match(/multipv (\d+)/);
          const sc = line.match(/score (cp|mate) (-?\d+)/);
          if (!sc) return;
          const pv = line.slice(line.indexOf(' pv ') + 4).trim().split(/\s+/);
          const idx = mp ? parseInt(mp[1], 10) : 1;
          const entry: RawLine = {
            idx,
            cp: sc[1] === 'cp' ? parseInt(sc[2], 10) : null,
            mate: sc[1] === 'mate' ? parseInt(sc[2], 10) : null,
            pv,
            depth: d ? parseInt(d[1], 10) : 0,
          };
          raw.set(idx, entry);
          lastInfo = entry;
        } else if (line.startsWith('bestmove')) {
          if (done) return;
          done = true;
          window.clearTimeout(timer);
          this.listeners.delete(listener);
          const best = line.split(/\s+/)[1] ?? '';
          const lines: RawLine[] = [];
          for (let i = 1; i <= multipv; i++) {
            const l = raw.get(i) ?? (i === 1 ? lastInfo : null);
            if (l) lines.push(l);
          }
          resolve({ best, lines, depth: lastInfo?.depth ?? 0 });
        }
      };
      this.listeners.add(listener);
    });
  }

  private fallback(fen: string, depth = 2): Analysis {
    try {
      const r = fallbackAnalyze(fen, depth);
      const bestSan = uciToSan(fen, r.bestUci);
      return {
        bestUci: r.bestUci,
        bestSan,
        cpWhite: r.cpWhite,
        mateWhite: null,
        evalWhite: r.cpWhite / 100,
        depth: r.depth,
        pvSan: bestSan ? [bestSan] : [],
        lines: [{ pv: r.bestUci ? [r.bestUci] : [], cpWhite: r.cpWhite, mateWhite: null }],
        fallback: true,
      };
    } catch {
      return {
        bestUci: '',
        bestSan: '',
        cpWhite: 0,
        mateWhite: null,
        evalWhite: 0,
        depth: 0,
        pvSan: [],
        lines: [],
        fallback: true,
      };
    }
  }

  async analyze(fen: string, opts: GoOptions = {}): Promise<Analysis> {
    let chess: Chess;
    try {
      chess = new Chess(fen);
    } catch {
      throw new Error('Invalid position');
    }
    const turn = chess.turn();
    if (chess.isGameOver()) {
      const isMate = chess.isCheckmate();
      const mateWhite = isMate ? (turn === 'w' ? -1 : 1) : null;
      return {
        bestUci: '',
        bestSan: '',
        cpWhite: isMate ? null : 0,
        mateWhite,
        evalWhite: mateWhite == null ? 0 : mateWhite > 0 ? 19.5 : -19.5,
        depth: 0,
        pvSan: [],
        lines: [],
        fallback: false,
      };
    }
    const ok = await this.ensure();
    if (!ok || !this.worker) return this.fallback(fen);
    const task = this.queue.then(() => this.analyzeStockfish(fen, opts));
    this.queue = task.catch(() => undefined);
    let res: { best: string; lines: RawLine[]; depth: number };
    try {
      res = await task;
    } catch {
      return this.fallback(fen);
    }
    if (!res.best || res.best === '(none)' || res.best.length < 4) return this.fallback(fen);
    const converted: EngineLine[] = res.lines.map((l) => ({ pv: l.pv, ...toWhite(l.cp, l.mate, turn) }));
    let top = converted[0];
    if (!top) top = { pv: [res.best], cpWhite: 0, mateWhite: null };
    const bestSan = uciToSan(fen, res.best);
    if (!bestSan) return this.fallback(fen);
    return {
      bestUci: res.best,
      bestSan,
      cpWhite: top.cpWhite,
      mateWhite: top.mateWhite,
      evalWhite: evalToNumber(top.cpWhite, top.mateWhite),
      depth: res.depth,
      pvSan: uciLineToSan(fen, top.pv.slice(0, 10)),
      lines: converted,
      fallback: false,
    };
  }

  /** Fast evaluation used while playing to classify the player's moves. */
  async quickEval(fen: string): Promise<Analysis> {
    return this.analyze(fen, { depth: 8, movetime: 260, skill: 20, limitStrength: false, multipv: 1 });
  }

  /** Pick a move for an engine level. */
  async chooseMove(fen: string, level: EngineLevel): Promise<{ uci: string; san: string; analysis: Analysis | null; random: boolean }> {
    const chess = new Chess(fen);
    const moves = chess.moves({ verbose: true });
    if (!moves.length) throw new Error('No legal moves');
    const pickRandom = () => {
      const m = moves[Math.floor(Math.random() * moves.length)];
      return { uci: m.from + m.to + (m.promotion ?? ''), san: m.san, analysis: null, random: true };
    };
    const delay = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));
    if (Math.random() < level.random) {
      await delay(300 + Math.random() * 450);
      return pickRandom();
    }
    await delay(level.limitStrength || level.elo >= 1500 ? 550 + Math.random() * 350 : 300 + Math.random() * 300);
    const analysis = await this.analyze(fen, {
      depth: level.depth,
      movetime: level.movetime,
      skill: level.skill,
      limitStrength: level.limitStrength,
      elo: level.elo,
      multipv: 1,
    });
    const mv = moves.find((m) => m.from + m.to + (m.promotion ?? '') === analysis.bestUci);
    if (!mv) return pickRandom();
    return { uci: analysis.bestUci, san: mv.san, analysis, random: false };
  }
}

export const engine = new Engine();
