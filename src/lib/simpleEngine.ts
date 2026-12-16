import { Chess, type Move } from 'chess.js';

/**
 * A tiny built-in fallback engine (alpha-beta + quiescence).
 * It is only used when the Stockfish WASM worker cannot start, so that
 * Play, Puzzles and Analysis still work everywhere.
 */

const VALUE: Record<string, number> = { p: 100, n: 320, b: 330, r: 500, q: 900, k: 0 };

function squareBonus(type: string, file: number, rankFromWhite: number): number {
  const center = (3.5 - Math.abs(file - 3.5)) + (3.5 - Math.abs(rankFromWhite - 3.5));
  if (type === 'n' || type === 'b') return Math.round(center * 9);
  if (type === 'p') return Math.round(center * 3 + rankFromWhite * 6);
  if (type === 'r') return Math.round(center * 2);
  if (type === 'q') return Math.round(center * 3);
  if (type === 'k') return Math.round((3.5 - Math.abs(file - 3.5)) * 4);
  return 0;
}

function evaluate(chess: Chess): number {
  let score = 0;
  let whiteBishops = 0;
  let blackBishops = 0;
  const board = chess.board();
  for (let row = 0; row < 8; row++) {
    for (let col = 0; col < 8; col++) {
      const sq = board[row][col];
      if (!sq) continue;
      // row 0 is rank 8. rankFromWhite is 0 on rank 1 for White, 7 on rank 8 for White.
      const rankFromWhite = sq.color === 'w' ? 7 - row : row;
      const v = VALUE[sq.type] + squareBonus(sq.type, col, rankFromWhite);
      if (sq.type === 'b') {
        if (sq.color === 'w') whiteBishops++;
        else blackBishops++;
      }
      score += sq.color === 'w' ? v : -v;
    }
  }
  if (whiteBishops >= 2) score += 25;
  if (blackBishops >= 2) score -= 25;
  return score;
}

function evaluateSide(chess: Chess): number {
  const white = evaluate(chess);
  return chess.turn() === 'w' ? white : -white;
}

function orderMoves(moves: Move[]): Move[] {
  return moves.slice().sort((a, b) => {
    const sa = (a.captured ? VALUE[a.captured] : 0) + (a.promotion ? 800 : 0);
    const sb = (b.captured ? VALUE[b.captured] : 0) + (b.promotion ? 800 : 0);
    return sb - sa;
  });
}

function quiesce(chess: Chess, alpha: number, beta: number): number {
  const stand = evaluateSide(chess);
  if (stand >= beta) return beta;
  if (stand > alpha) alpha = stand;
  const captures = orderMoves(chess.moves({ verbose: true }).filter((m) => m.captured || m.promotion));
  for (const mv of captures) {
    chess.move(mv);
    const score = -quiesce(chess, -beta, -alpha);
    chess.undo();
    if (score >= beta) return beta;
    if (score > alpha) alpha = score;
  }
  return alpha;
}

function search(chess: Chess, depth: number, alpha: number, beta: number): number {
  const moves = chess.moves({ verbose: true });
  if (moves.length === 0) {
    if (chess.isCheckmate()) return -100000 + (4 - depth) * 100;
    return 0;
  }
  if (depth <= 0) return quiesce(chess, alpha, beta);
  for (const mv of orderMoves(moves)) {
    chess.move(mv);
    const score = -search(chess, depth - 1, -beta, -alpha);
    chess.undo();
    if (score >= beta) return beta;
    if (score > alpha) alpha = score;
  }
  return alpha;
}

export function fallbackAnalyze(fen: string, depth = 2): { bestUci: string; cpWhite: number; depth: number } {
  const chess = new Chess(fen);
  const moves = orderMoves(chess.moves({ verbose: true }));
  if (!moves.length) return { bestUci: '', cpWhite: 0, depth: 0 };
  let bestScore = -Infinity;
  let bestMove: Move = moves[0];
  let alpha = -Infinity;
  for (const mv of moves) {
    chess.move(mv);
    const score = -search(chess, depth - 1, -Infinity, -alpha);
    chess.undo();
    if (score > bestScore) {
      bestScore = score;
      bestMove = mv;
      if (score > alpha) alpha = score;
    }
  }
  const cpWhite = chess.turn() === 'w' ? bestScore : -bestScore;
  return {
    bestUci: bestMove.from + bestMove.to + (bestMove.promotion ?? ''),
    cpWhite: Math.max(-10000, Math.min(10000, Math.round(cpWhite))),
    depth,
  };
}
