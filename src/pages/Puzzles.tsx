import { useEffect, useMemo, useRef, useState } from 'react';
import { Chess } from 'chess.js';
import { Board } from '../components/Board';
import { CoachBubble } from '../components/Coach';
import { Icon } from '../components/Icons';
import { Chip, PageHeader } from '../components/UI';
import { PUZZLES, PUZZLE_THEMES } from '../data/puzzles';
import { fenAtPly, sanLineToUci } from '../lib/chessUtils';
import { playSound } from '../lib/sound';
import { useProgress } from '../lib/storage';
import { useCoachBubble } from '../lib/useCoachBubble';
import type { Puzzle, PuzzleTheme } from '../types';

type Promo = 'q' | 'r' | 'b' | 'n';

interface Feedback {
  square: string;
  kind: 'good' | 'bad';
  id: number;
}

function formatSolution(moves: string[]): string {
  const out: string[] = [];
  moves.forEach((m, i) => {
    if (i % 2 === 0) out.push(`${i / 2 + 1}. ${m}`);
    else out.push(m);
  });
  return out.join(' ');
}

function PuzzlePlayer({ puzzle, onNext, nextLabel }: { puzzle: Puzzle; onNext: () => void; nextLabel: string }) {
  const { progress, solvePuzzle } = useProgress();
  const { coach, soundOn, bubble, say, react } = useCoachBubble({ intro: 'puzzleStart' });

  const [ply, setPly] = useState(0);
  const [wrongCount, setWrongCount] = useState(0);
  const [showHint, setShowHint] = useState(false);
  const [wrongMsg, setWrongMsg] = useState('');
  const [revealed, setRevealed] = useState(false);
  const [feedback, setFeedback] = useState<Feedback | null>(null);
  const [shakeId, setShakeId] = useState(0);
  const solvedRef = useRef(false);
  const fbTimer = useRef<number | null>(null);

  const ucis = useMemo(() => sanLineToUci(puzzle.fen, puzzle.moves) ?? [], [puzzle]);
  const pos = useMemo(() => fenAtPly(puzzle.fen, puzzle.moves, ply), [puzzle, ply]);
  const solved = ply >= puzzle.moves.length;
  const themeInfo = PUZZLE_THEMES.find((t) => t.id === puzzle.theme);
  const sideToMove = puzzle.fen.split(' ')[1] === 'b' ? 'Black' : 'White';
  const orientation = sideToMove === 'White' ? 'white' : 'black';
  const wasSolvedBefore = progress.solvedPuzzles.includes(puzzle.id);

  function flash(square: string, kind: 'good' | 'bad') {
    setFeedback({ square, kind, id: Date.now() });
    if (fbTimer.current) window.clearTimeout(fbTimer.current);
    fbTimer.current = window.setTimeout(() => setFeedback(null), 800);
  }

  // Automatic opponent replies.
  useEffect(() => {
    if (ply <= 0 || ply >= puzzle.moves.length) return;
    if (ply % 2 === 0) return;
    const t = window.setTimeout(() => {
      setPly((p) => Math.min(puzzle.moves.length, p + 1));
      playSound('move', soundOn);
    }, 800);
    return () => window.clearTimeout(t);
  }, [ply, puzzle, soundOn]);

  // Solved: grant XP and celebrate once.
  useEffect(() => {
    if (ply < puzzle.moves.length || solvedRef.current) return;
    solvedRef.current = true;
    playSound('success', soundOn);
    onSolvedEffect();
    react('puzzleSolved');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ply, puzzle]);

  useEffect(
    () => () => {
      if (fbTimer.current) window.clearTimeout(fbTimer.current);
    },
    [],
  );

  function onSolvedEffect() {
    solvePuzzle(puzzle.id);
  }

  function onMove(from: string, to: string, promo?: Promo) {
    if (solved || revealed) return;
    if (ply % 2 === 1) return;
    const expected = ucis[ply] ?? '';
    const played = from + to + (promo ?? '');
    if (expected && played === expected) {
      let mv = null;
      try {
        const chess = new Chess(pos.fen);
        mv = chess.move({ from, to, promotion: promo });
      } catch {
        /* ignore */
      }
      flash(to, 'good');
      setPly((p) => p + 1);
      setShowHint(false);
      setWrongMsg('');
      if (mv?.captured) playSound('capture', soundOn);
      else playSound('move', soundOn);
      if (mv?.san.includes('+') || mv?.san.includes('#')) playSound('check', soundOn);
    } else {
      const wc = wrongCount + 1;
      setWrongCount(wc);
      setShakeId((s) => s + 1);
      flash(to, 'bad');
      playSound('error', soundOn);
      if (wc >= 2) {
        setShowHint(true);
        setWrongMsg(`Not quite. ${puzzle.hint}`);
        say(puzzle.hint);
      } else {
        setWrongMsg('Not quite. Look for checks and captures first.');
        react('puzzleMiss');
      }
    }
  }

  function handleHint() {
    if (solved || revealed) return;
    setShowHint(true);
    playSound('click', soundOn);
    say(puzzle.hint);
  }

  function handleReveal() {
    if (solved) return;
    setRevealed(true);
    setShowHint(true);
    setWrongMsg('');
    playSound('click', soundOn);
    say('Here is the idea. Study it, then try the next puzzle.');
  }

  function handleReset() {
    if (solved) return;
    setPly(0);
    setWrongCount(0);
    setShowHint(false);
    setWrongMsg('');
    setRevealed(false);
    setFeedback(null);
    say('Fresh start. Take your time.');
  }

  const hintProp =
    showHint && !solved && !revealed && ply % 2 === 0 && ucis[ply]
      ? { from: ucis[ply].slice(0, 2), to: ucis[ply].slice(2, 4) }
      : null;
  const interactive = !solved && !revealed && ply % 2 === 0;

  return (
    <div className="puzzle-layout">
      <div className="puzzle-board-col">
        <div className="board-frame" data-theme={progress.settings.theme}>
          <Board
            fen={pos.fen}
            orientation={orientation}
            interactive={interactive}
            lastMove={pos.last}
            hint={hintProp}
            feedback={feedback}
            shakeId={shakeId}
            onMove={onMove}
          />
        </div>
        <div className="puzzle-under-board">
          <Chip color="#f2b84b">{themeInfo?.icon} {themeInfo?.label}</Chip>
          <Chip>{sideToMove} to move</Chip>
          <Chip>Rating {puzzle.rating}</Chip>
          {wasSolvedBefore && (
            <Chip color="#46d3b0">
              <Icon name="check" size={12} /> Solved before
            </Chip>
          )}
        </div>
      </div>

      <aside className="puzzle-side">
        <div className="card puzzle-card">
          <div className="puzzle-card-top">
            <div>
              <div className="eyebrow" style={{ color: '#f2b84b' }}>
                {solved ? 'PUZZLE SOLVED' : revealed ? 'SOLUTION' : 'FIND THE BEST MOVE'}
              </div>
              <h2 className="lesson-step-title">{puzzle.title}</h2>
            </div>
            <span className={`puzzle-state ${solved ? 'puzzle-state-done' : ''}`}>
              <Icon name={solved ? 'check' : 'target'} size={18} />
            </span>
          </div>
          <p className="lesson-step-text">{puzzle.task}</p>

          {!solved && !revealed && (
            <>
              <div className="puzzle-move-line">
                {puzzle.moves.map((_, i) => (
                  <span key={i} className={`ply-dot ${i < ply ? 'ply-dot-done' : ''} ${i === ply ? 'ply-dot-current' : ''}`} />
                ))}
              </div>
              {wrongMsg && (
                <div className="error-note" role="alert">
                  <Icon name="info" size={15} /> {wrongMsg}
                </div>
              )}
              <p className="muted small">
                {ply % 2 === 1 ? 'Watch the forced reply…' : 'Click one of your pieces, then click a highlighted square.'}
              </p>
            </>
          )}

          {solved && (
            <div className="explain-box">
              <strong>
                <Icon name="check" size={15} /> {puzzle.theme === 'mate1' || puzzle.theme === 'mate2' ? 'Checkmate!' : 'Solved!'}
              </strong>
              <p>{puzzle.explanation}</p>
              <div className="solution-line">
                <span className="solution-label">Solution</span>
                <span className="solution-moves">{formatSolution(puzzle.moves)}</span>
              </div>
            </div>
          )}

          {revealed && !solved && (
            <div className="explain-box explain-warn">
              <strong>
                <Icon name="bulb" size={15} /> Solution
              </strong>
              <div className="solution-line">
                <span className="solution-label">Line</span>
                <span className="solution-moves">{formatSolution(puzzle.moves)}</span>
              </div>
              <p>{puzzle.explanation}</p>
            </div>
          )}

          <div className="puzzle-actions">
            {!solved && (
              <>
                <button type="button" className="btn btn-soft" onClick={handleHint} disabled={showHint && !revealed}>
                  <Icon name="bulb" size={16} /> {showHint ? 'Hint shown' : 'Hint'}
                </button>
                <button type="button" className="btn btn-ghost" onClick={handleReset} disabled={ply === 0 && wrongCount === 0}>
                  <Icon name="refresh" size={15} /> Reset
                </button>
                {!revealed ? (
                  <button type="button" className="btn btn-ghost" onClick={handleReveal}>
                    Show solution
                  </button>
                ) : (
                  <button type="button" className="btn btn-primary" onClick={onNext}>
                    {nextLabel} <Icon name="arrowRight" size={16} />
                  </button>
                )}
              </>
            )}
            {solved && (
              <button type="button" className="btn btn-primary btn-block" onClick={onNext}>
                {nextLabel} <Icon name="arrowRight" size={16} />
              </button>
            )}
          </div>
        </div>

        {progress.settings.showCoach && <CoachBubble coach={coach} text={bubble.text} />}
      </aside>
    </div>
  );
}

export default function Puzzles() {
  const { progress } = useProgress();
  const [theme, setTheme] = useState<PuzzleTheme | 'all'>('all');
  const [index, setIndex] = useState(0);

  const filtered = useMemo(() => (theme === 'all' ? PUZZLES : PUZZLES.filter((p) => p.theme === theme)), [theme]);
  const safeIndex = Math.min(index, Math.max(0, filtered.length - 1));
  const puzzle = filtered[safeIndex] ?? PUZZLES[0];
  const solvedTotal = progress.solvedPuzzles.length;

  function pickTheme(next: PuzzleTheme | 'all') {
    setTheme(next);
    const list = next === 'all' ? PUZZLES : PUZZLES.filter((p) => p.theme === next);
    const firstUnsolved = list.findIndex((p) => !progress.solvedPuzzles.includes(p.id));
    setIndex(firstUnsolved >= 0 ? firstUnsolved : 0);
  }

  function nextPuzzle() {
    if (!filtered.length) return;
    setIndex((i) => (i + 1) % filtered.length);
  }

  return (
    <div className="page-inner">
      <PageHeader
        eyebrow="TACTICS TRAINER"
        title={
          <>
            Sharpen your eye. <span className="grad-text">One puzzle at a time.</span>
          </>
        }
        subtitle="Every puzzle is a real tactical idea: mates, forks, pins, skewers and endgame finishes. Find the best move, watch the reply, and learn why it works. Solved puzzles stay marked so you can review them."
      >
        <div className="puzzle-stats card">
          <div className="puzzle-stat">
            <strong>
              {solvedTotal}
              <span> / {PUZZLES.length}</span>
            </strong>
            <span className="muted small">Puzzles solved</span>
          </div>
          <div className="puzzle-stat">
            <strong>+15</strong>
            <span className="muted small">XP per new puzzle</span>
          </div>
        </div>
      </PageHeader>

      <div className="puzzle-toolbar">
        <div className="theme-chips" role="tablist" aria-label="Puzzle themes">
          {PUZZLE_THEMES.map((t) => (
            <button
              key={t.id}
              type="button"
              role="tab"
              aria-selected={theme === t.id}
              className={`theme-chip ${theme === t.id ? 'theme-chip-active' : ''}`}
              onClick={() => pickTheme(t.id)}
            >
              <span>{t.icon}</span> {t.label}
            </button>
          ))}
        </div>
        <div className="puzzle-strip" aria-label="Puzzles in this theme">
          {filtered.map((p, i) => {
            const done = progress.solvedPuzzles.includes(p.id);
            return (
              <button
                key={p.id}
                type="button"
                className={`puzzle-num ${i === safeIndex ? 'puzzle-num-active' : ''} ${done ? 'puzzle-num-done' : ''}`}
                onClick={() => setIndex(i)}
                aria-label={`Puzzle ${i + 1}${done ? ', solved' : ''}`}
                title={p.title}
              >
                {done ? <Icon name="check" size={13} /> : i + 1}
              </button>
            );
          })}
        </div>
      </div>

      {puzzle && (
        <PuzzlePlayer
          key={`${theme}-${puzzle.id}`}
          puzzle={puzzle}
          onNext={nextPuzzle}
          nextLabel={safeIndex + 1 >= filtered.length ? 'Back to first puzzle' : 'Next puzzle'}
        />
      )}
    </div>
  );
}
