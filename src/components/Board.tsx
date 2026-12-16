import { useEffect, useMemo, useState } from 'react';
import { Chess } from 'chess.js';
import { findKing, isCheck, pieceUrl } from '../lib/chessUtils';

const FILES = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'];
type Promo = 'q' | 'r' | 'b' | 'n';

export interface BoardProps {
  fen: string;
  orientation?: 'white' | 'black';
  interactive?: boolean;
  lastMove?: { from: string; to: string } | null;
  hint?: { from: string; to: string } | null;
  arrows?: [string, string][];
  highlight?: string[];
  feedback?: { square: string; kind: 'good' | 'bad'; id: number } | null;
  onMove?: (from: string, to: string, promotion?: Promo) => void;
  shakeId?: number;
  className?: string;
}

function squareXY(square: string, orientation: 'white' | 'black'): { x: number; y: number } {
  const f = square.charCodeAt(0) - 97;
  const r = square.charCodeAt(1) - 49;
  if (orientation === 'white') return { x: f + 0.5, y: 7 - r + 0.5 };
  return { x: 7 - f + 0.5, y: r + 0.5 };
}

export function Board({
  fen,
  orientation = 'white',
  interactive = true,
  lastMove,
  hint,
  arrows,
  highlight,
  feedback,
  onMove,
  shakeId = 0,
  className = '',
}: BoardProps) {
  const [selected, setSelected] = useState<string | null>(null);
  const [promo, setPromo] = useState<{ from: string; to: string; color: 'w' | 'b' } | null>(null);
  const [shaking, setShaking] = useState(false);

  // Clear local selection whenever the position changes.
  useEffect(() => {
    setSelected(null);
    setPromo(null);
  }, [fen]);

  useEffect(() => {
    if (!shakeId) return;
    setShaking(true);
    const t = window.setTimeout(() => setShaking(false), 420);
    return () => window.clearTimeout(t);
  }, [shakeId]);

  const { pieces, turn, checkSq } = useMemo(() => {
    const map: Record<string, { type: string; color: 'w' | 'b' }> = {};
    let side: 'w' | 'b' = 'w';
    let check: string | null = null;
    try {
      const chess = new Chess(fen);
      side = chess.turn();
      for (const row of chess.board()) {
        for (const p of row) if (p) map[p.square] = { type: p.type, color: p.color };
      }
      if (isCheck(fen)) check = findKing(fen, side);
    } catch {
      /* invalid FEN: render an empty board */
    }
    return { pieces: map, turn: side, checkSq: check };
  }, [fen]);

  const targets = useMemo(() => {
    if (!selected || !interactive) return [] as { to: string; capture: boolean; promo: boolean }[];
    try {
      const chess = new Chess(fen);
      const moves = chess.moves({ square: selected as never, verbose: true });
      const byTo = new Map<string, { to: string; capture: boolean; promo: boolean }>();
      for (const m of moves) {
        const prev = byTo.get(m.to);
        byTo.set(m.to, {
          to: m.to,
          capture: Boolean(m.captured) || (prev?.capture ?? false),
          promo: Boolean(m.promotion) || (prev?.promo ?? false),
        });
      }
      return Array.from(byTo.values());
    } catch {
      return [];
    }
  }, [selected, interactive, fen]);

  const squares = useMemo(() => {
    const out: { sq: string; light: boolean }[] = [];
    for (let row = 0; row < 8; row++) {
      for (let col = 0; col < 8; col++) {
        const fileIdx = orientation === 'white' ? col : 7 - col;
        const rankIdx = orientation === 'white' ? 7 - row : row;
        out.push({ sq: FILES[fileIdx] + (rankIdx + 1), light: (fileIdx + rankIdx) % 2 === 1 });
      }
    }
    return out;
  }, [orientation]);

  const hintTargets = useMemo(() => new Set(targets.map((t) => t.to)), [targets]);
  const highlightSet = useMemo(() => new Set(highlight ?? []), [highlight]);

  function handleSquare(sq: string) {
    if (!interactive || promo) return;
    if (selected) {
      if (sq === selected) {
        setSelected(null);
        return;
      }
      if (hintTargets.has(sq)) {
        const target = targets.find((t) => t.to === sq);
        if (target?.promo) {
          setPromo({ from: selected, to: sq, color: pieces[selected]?.color ?? turn });
          setSelected(null);
          return;
        }
        const from = selected;
        setSelected(null);
        onMove?.(from, sq);
        return;
      }
    }
    const piece = pieces[sq];
    if (piece && piece.color === turn) {
      setSelected(sq);
    } else {
      setSelected(null);
    }
  }

  function choosePromotion(p: Promo) {
    if (!promo) return;
    const { from, to } = promo;
    setPromo(null);
    onMove?.(from, to, p);
  }

  const arrowList: { from: string; to: string; color: string }[] = [];
  if (hint) arrowList.push({ from: hint.from, to: hint.to, color: '#ffd24a' });
  if (arrows) for (const [from, to] of arrows) arrowList.push({ from, to, color: '#46d3b0' });

  return (
    <div className={`board-shell ${shaking ? 'shake' : ''} ${className}`}>
      <div className="board" role="grid" aria-label={`Chess board, ${orientation} at the bottom, ${turn === 'w' ? 'White' : 'Black'} to move`}>
        {squares.map(({ sq, light }, idx) => {
          const piece = pieces[sq];
          const isTarget = hintTargets.has(sq);
          const isSel = selected === sq;
          const isLast = lastMove && (lastMove.from === sq || lastMove.to === sq);
          const isHint = hint && (hint.from === sq || hint.to === sq);
          const isFb = feedback && feedback.square === sq;
          const cls = [
            'sq',
            light ? 'sq-light' : 'sq-dark',
            isSel ? 'sq-selected' : '',
            isLast ? 'sq-last' : '',
            isHint ? 'sq-hint' : '',
            highlightSet.has(sq) ? 'sq-highlight' : '',
            checkSq === sq ? 'sq-check' : '',
            isTarget ? 'sq-target' : '',
            isTarget && piece ? 'sq-target-capture' : '',
            isFb ? (feedback!.kind === 'good' ? 'sq-good' : 'sq-bad') : '',
            piece && piece.color === turn && interactive ? 'sq-movable' : '',
          ]
            .filter(Boolean)
            .join(' ');
          const showRank = idx % 8 === 0;
          const showFile = idx >= 56;
          return (
            <button
              type="button"
              key={sq}
              className={cls}
              data-square={sq}
              aria-label={sq + (piece ? `, ${piece.color === 'w' ? 'white' : 'black'} ${piece.type}` : '')}
              onClick={() => handleSquare(sq)}
              disabled={!interactive}
            >
              {showRank && <span className="coord coord-rank">{sq[1]}</span>}
              {showFile && <span className="coord coord-file">{sq[0]}</span>}
              {isTarget && !piece && <span className="target-dot" />}
              {piece && <img className="piece" src={pieceUrl(piece.color, piece.type)} alt="" draggable={false} />}
            </button>
          );
        })}
        {arrowList.length > 0 && (
          <svg className="board-arrows" viewBox="0 0 8 8" preserveAspectRatio="none" aria-hidden="true">
            <defs>
              <marker id="arrow-gold" markerWidth="4" markerHeight="4" refX="2.6" refY="2" orient="auto" markerUnits="strokeWidth">
                <path d="M0,0.4 L3.4,2 L0,3.6 z" fill="#ffd24a" />
              </marker>
              <marker id="arrow-teal" markerWidth="4" markerHeight="4" refX="2.6" refY="2" orient="auto" markerUnits="strokeWidth">
                <path d="M0,0.4 L3.4,2 L0,3.6 z" fill="#46d3b0" />
              </marker>
            </defs>
            {arrowList.map((a, i) => {
              const p1 = squareXY(a.from, orientation);
              const p2 = squareXY(a.to, orientation);
              const dx = p2.x - p1.x;
              const dy = p2.y - p1.y;
              const len = Math.hypot(dx, dy) || 1;
              const ux = dx / len;
              const uy = dy / len;
              const x1 = p1.x + ux * 0.3;
              const y1 = p1.y + uy * 0.3;
              const x2 = p2.x - ux * 0.36;
              const y2 = p2.y - uy * 0.36;
              const gold = a.color === '#ffd24a';
              return (
                <line
                  key={i}
                  x1={x1}
                  y1={y1}
                  x2={x2}
                  y2={y2}
                  stroke={a.color}
                  strokeOpacity={0.9}
                  strokeWidth={0.13}
                  strokeLinecap="round"
                  markerEnd={gold ? 'url(#arrow-gold)' : 'url(#arrow-teal)'}
                />
              );
            })}
          </svg>
        )}
      </div>
      {promo && (
        <div className="promo-backdrop" onClick={() => setPromo(null)} role="presentation">
          <div className="promo-panel" onClick={(e) => e.stopPropagation()}>
            <div className="promo-title">Promote to</div>
            <div className="promo-options">
              {(['q', 'r', 'b', 'n'] as Promo[]).map((p) => (
                <button type="button" key={p} className="promo-btn" onClick={() => choosePromotion(p)} aria-label={`Promote to ${p}`}>
                  <img src={pieceUrl(promo.color, p)} alt={p} />
                </button>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
