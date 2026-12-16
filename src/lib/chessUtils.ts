import { Chess, type Move } from 'chess.js';

export const START_FEN = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';

export interface SimpleMove {
  from: string;
  to: string;
  promotion?: string;
}

export function moveToUci(mv: SimpleMove): string {
  return mv.from + mv.to + (mv.promotion ?? '');
}

export function uciToMove(uci: string): SimpleMove {
  return { from: uci.slice(0, 2), to: uci.slice(2, 4), promotion: uci.length > 4 ? uci[4] : undefined };
}

/** Convert a UCI move into SAN for a given position. Returns '' when illegal. */
export function uciToSan(fen: string, uci: string): string {
  if (!uci || uci.length < 4) return '';
  try {
    const chess = new Chess(fen);
    const mv = chess.move(uciToMove(uci));
    return mv ? mv.san : '';
  } catch {
    return '';
  }
}

/** Convert a UCI principal variation into SAN, stopping at the first illegal move. */
export function uciLineToSan(fen: string, ucis: string[]): string[] {
  const out: string[] = [];
  try {
    const chess = new Chess(fen);
    for (const uci of ucis) {
      try {
        const mv = chess.move(uciToMove(uci));
        if (!mv) break;
        out.push(mv.san);
      } catch {
        break;
      }
    }
  } catch {
    /* ignore */
  }
  return out;
}

/** Play a SAN line from a FEN. Returns the resulting chess instance. */
export function playSan(fen: string, sans: string[]): Chess {
  const chess = new Chess(fen);
  for (const san of sans) {
    try {
      chess.move(san);
    } catch {
      break;
    }
  }
  return chess;
}

/** UCI moves for each ply of a SAN line. Returns null if the line is illegal. */
export function sanLineToUci(fen: string, sans: string[]): string[] | null {
  try {
    const chess = new Chess(fen);
    const out: string[] = [];
    for (const san of sans) {
      const mv = chess.move(san);
      if (!mv) return null;
      out.push(moveToUci(mv));
    }
    return out;
  } catch {
    return null;
  }
}

/** Legal destination squares for the piece on a square, with promotion info. */
export function legalMovesFrom(fen: string, square: string): Move[] {
  try {
    const chess = new Chess(fen);
    return chess.moves({ square: square as never, verbose: true });
  } catch {
    return [];
  }
}

export function pieceUrl(color: 'w' | 'b', type: string): string {
  return `/pieces/${color}${type.toUpperCase()}.svg`;
}

export function findKing(fen: string, color: 'w' | 'b'): string | null {
  try {
    const chess = new Chess(fen);
    const board = chess.board();
    for (const row of board) {
      for (const sq of row) {
        if (sq && sq.type === 'k' && sq.color === color) return sq.square;
      }
    }
  } catch {
    /* ignore */
  }
  return null;
}

export function isCheck(fen: string): boolean {
  try {
    return new Chess(fen).isCheck();
  } catch {
    return false;
  }
}

/** Material balance in pawns (positive = White is ahead), including captured info. */
export function materialBalance(fen: string): number {
  const values: Record<string, number> = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 0 };
  let score = 0;
  try {
    const board = new Chess(fen).board();
    for (const row of board) {
      for (const sq of row) {
        if (!sq) continue;
        score += (sq.color === 'w' ? 1 : -1) * values[sq.type];
      }
    }
  } catch {
    /* ignore */
  }
  return score;
}

/** Human description of a move for speech, e.g. "Knight takes f7, check". */
export function sanToSpeech(san: string): string {
  if (!san) return '';
  const names: Record<string, string> = { K: 'King', Q: 'Queen', R: 'Rook', B: 'Bishop', N: 'Knight' };
  let suffix = '';
  let core = san;
  if (core.endsWith('#')) {
    suffix = ', checkmate';
    core = core.slice(0, -1);
  } else if (core.endsWith('+')) {
    suffix = ', check';
    core = core.slice(0, -1);
  }
  if (core === 'O-O') return 'castles kingside' + suffix;
  if (core === 'O-O-O') return 'castles queenside' + suffix;
  let promo = '';
  const pm = core.match(/=([QRBN])$/);
  if (pm) {
    promo = ', promotes to ' + names[pm[1]].toLowerCase();
    core = core.slice(0, -2);
  }
  const m = core.match(/^([KQRBN]?)([a-h])?([1-8])?(x)?([a-h][1-8])$/);
  if (!m) return san;
  const [, piece, , , capture, dest] = m;
  const destSpoken = dest[0] + ' ' + dest[1];
  if (!piece) {
    return (capture ? 'Pawn takes ' : 'Pawn to ') + destSpoken + promo + suffix;
  }
  return names[piece] + (capture ? ' takes ' : ' to ') + destSpoken + promo + suffix;
}

export interface PlyPosition {
  fen: string;
  last: { from: string; to: string } | null;
}

/** Position after `ply` moves of a SAN line, with the last move played. */
export function fenAtPly(fen: string, sans: string[], ply: number): PlyPosition {
  try {
    const chess = new Chess(fen);
    let last: { from: string; to: string } | null = null;
    const count = Math.max(0, Math.min(ply, sans.length));
    for (let i = 0; i < count; i++) {
      const mv = chess.move(sans[i]);
      if (!mv) break;
      last = { from: mv.from, to: mv.to };
    }
    return { fen: chess.fen(), last };
  } catch {
    return { fen, last: null };
  }
}
