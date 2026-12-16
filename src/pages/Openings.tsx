import { useEffect, useMemo, useState } from 'react';
import { Chess } from 'chess.js';
import { Board } from '../components/Board';
import { Icon } from '../components/Icons';
import { Chip, PageHeader } from '../components/UI';
import { OPENINGS } from '../data/openings';

interface Position {
  fen: string;
  last: { from: string; to: string } | null;
}

export default function Openings() {
  const [openId, setOpenId] = useState(OPENINGS[0].id);
  const [ply, setPly] = useState(0);
  const [playing, setPlaying] = useState(false);
  const opening = OPENINGS.find((o) => o.id === openId) ?? OPENINGS[0];

  const positions = useMemo<Position[]>(() => {
    const chess = new Chess();
    const list: Position[] = [{ fen: chess.fen(), last: null }];
    for (const san of opening.moves) {
      try {
        const mv = chess.move(san);
        list.push({ fen: chess.fen(), last: mv ? { from: mv.from, to: mv.to } : null });
      } catch {
        break;
      }
    }
    return list;
  }, [opening]);

  useEffect(() => {
    setPly(0);
    setPlaying(false);
  }, [openId]);

  useEffect(() => {
    if (!playing) return;
    if (ply >= opening.moves.length) {
      setPlaying(false);
      return;
    }
    const t = window.setTimeout(() => setPly((p) => Math.min(p + 1, opening.moves.length)), 850);
    return () => window.clearTimeout(t);
  }, [playing, ply, opening.moves.length]);

  const cur = positions[Math.min(ply, positions.length - 1)];
  const orientation = opening.side === 'White' ? 'white' : 'black';

  return (
    <div className="page-inner">
      <PageHeader
        eyebrow="OPENING LAB"
        title="Understand openings, not just memorise them."
        subtitle="Step through six classics that are easy to learn and strong at every level. Every move comes with the idea behind it. Watch the line play out or click any move to jump there."
      />

      <div className="opening-picker" role="tablist" aria-label="Openings">
        {OPENINGS.map((o) => (
          <button
            type="button"
            key={o.id}
            role="tab"
            aria-selected={o.id === openId}
            className={`opening-chip ${o.id === openId ? 'opening-chip-active' : ''}`}
            style={{ borderColor: o.id === openId ? `${o.color}99` : undefined, background: o.id === openId ? `${o.color}18` : undefined }}
            onClick={() => setOpenId(o.id)}
          >
            <span className="opening-chip-dot" style={{ background: o.color }} />
            <span className="opening-chip-text">
              <strong>{o.name}</strong>
              <small>
                {o.side} · {o.eco}
              </small>
            </span>
          </button>
        ))}
      </div>

      <div className="study-grid">
        <div className="study-board-col">
          <div className="board-frame" data-theme="walnut">
            <Board fen={cur.fen} orientation={orientation} interactive={false} lastMove={cur.last} />
          </div>
          <div className="study-controls">
            <button type="button" className="icon-btn" onClick={() => { setPlaying(false); setPly(0); }} disabled={ply === 0} aria-label="Start of line">
              <Icon name="chevronLeft" size={18} />
              <Icon name="chevronLeft" size={18} className="icon-double" />
            </button>
            <button type="button" className="icon-btn" onClick={() => { setPlaying(false); setPly((p) => Math.max(0, p - 1)); }} disabled={ply === 0} aria-label="Previous move">
              <Icon name="chevronLeft" size={18} />
            </button>
            <button type="button" className="btn btn-primary btn-small study-play" onClick={() => { if (ply >= opening.moves.length) setPly(0); setPlaying((v) => !v); }}>
              <Icon name={playing ? 'flag' : 'playSmall'} size={15} />
              {playing ? 'Pause' : ply >= opening.moves.length ? 'Replay' : 'Play line'}
            </button>
            <button type="button" className="icon-btn" onClick={() => { setPlaying(false); setPly((p) => Math.min(opening.moves.length, p + 1)); }} disabled={ply >= opening.moves.length} aria-label="Next move">
              <Icon name="chevronRight" size={18} />
            </button>
            <button type="button" className="icon-btn" onClick={() => { setPlaying(false); setPly(opening.moves.length); }} disabled={ply >= opening.moves.length} aria-label="End of line">
              <Icon name="chevronRight" size={18} />
              <Icon name="chevronRight" size={18} className="icon-double" />
            </button>
          </div>
          <div className="study-ply">
            Move {ply} of {opening.moves.length}
            {ply > 0 && <span> · last move {opening.moves[ply - 1]}</span>}
          </div>
        </div>

        <div className="study-info">
          <div className="study-title-row">
            <div>
              <div className="eyebrow" style={{ color: opening.color }}>
                {opening.side.toUpperCase()} · {opening.eco}
              </div>
              <h2 className="section-title">{opening.name}</h2>
            </div>
            <Chip color={opening.color}>{opening.side} opening</Chip>
          </div>
          <p className="study-summary">{opening.summary}</p>

          <h3 className="study-subtitle">Main ideas</h3>
          <ul className="idea-list">
            {opening.ideas.map((idea) => (
              <li key={idea}>
                <span className="idea-bullet" style={{ color: opening.color }}>
                  <Icon name="check" size={14} />
                </span>
                {idea}
              </li>
            ))}
          </ul>

          {opening.keySquares && opening.keySquares.length > 0 && (
            <>
              <h3 className="study-subtitle">Key squares</h3>
              <div className="chip-row">
                {opening.keySquares.map((sq) => (
                  <Chip key={sq} color={opening.color}>
                    {sq}
                  </Chip>
                ))}
              </div>
            </>
          )}

          <h3 className="study-subtitle">Move by move</h3>
          <div className="move-list" aria-label="Opening moves">
            {opening.moves.map((san, i) => {
              const moveNo = Math.floor(i / 2) + 1;
              const active = ply === i + 1;
              return (
                <span key={`${san}-${i}`} className="move-pair">
                  {i % 2 === 0 && <span className="move-no">{moveNo}.</span>}
                  <button type="button" className={`move-token ${active ? 'move-token-active' : ''}`} onClick={() => { setPlaying(false); setPly(i + 1); }}>
                    {san}
                  </button>
                </span>
              );
            })}
          </div>
          <p className="muted small study-hint">
            <Icon name="bulb" size={14} /> Tip: open Play and try the opening against a coach. Start at Knight or Bishop level, then raise the strength as you improve.
          </p>
        </div>
      </div>
    </div>
  );
}
