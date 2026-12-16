import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Chess, type Move } from 'chess.js';
import { Board } from '../components/Board';
import { CoachAvatar, CoachBubble } from '../components/Coach';
import { EvalBar } from '../components/EvalBar';
import { Icon } from '../components/Icons';
import { Chip, PageHeader } from '../components/UI';
import { COACHES, COACH_BY_ID } from '../data/coaches';
import { sanToSpeech, materialBalance, pieceUrl, START_FEN } from '../lib/chessUtils';
import { coachLine } from '../lib/coachTalk';
import { ENGINE_LEVELS, engine } from '../lib/engine';
import { playSound } from '../lib/sound';
import { useProgress } from '../lib/storage';
import { useCoachBubble } from '../lib/useCoachBubble';
import type { CoachId } from '../types';

type Promo = 'q' | 'r' | 'b' | 'n';
type Reaction = 'blunder' | 'mistake' | 'inaccuracy' | 'good' | 'great';

interface HistMove {
  san: string;
  from: string;
  to: string;
  color: 'w' | 'b';
  captured?: string;
  fenAfter: string;
  reaction?: Reaction;
}

interface GameConfig {
  id: number;
  coachId: CoachId;
  levelId: string;
  playerColor: 'w' | 'b';
}

interface GameResult {
  outcome: 'win' | 'loss' | 'draw';
  reason: string;
}

const REACTION_MARK: Record<Reaction, string> = {
  blunder: '??',
  mistake: '?',
  inaccuracy: '?!',
  good: '',
  great: '!',
};

const REACTION_LABEL: Record<Reaction, string> = {
  blunder: 'Blunder',
  mistake: 'Mistake',
  inaccuracy: 'Inaccuracy',
  good: 'Good move',
  great: 'Great move',
};

function levelText(levelId: string): string {
  const l = ENGINE_LEVELS.find((x) => x.id === levelId);
  if (!l) return '';
  return l.label === 'FULL' ? 'Full Power' : `${l.label} Elo`;
}

/* ------------------------------------------------------------------ */
/* Game                                                                */
/* ------------------------------------------------------------------ */

function Game({
  config,
  onRematch,
  onNewSetup,
  navigate,
}: {
  config: GameConfig;
  onRematch: () => void;
  onNewSetup: () => void;
  navigate: (p: string) => void;
}) {
  const { progress, recordGame } = useProgress();
  const settings = progress.settings;
  const level = ENGINE_LEVELS.find((l) => l.id === config.levelId) ?? ENGINE_LEVELS[3];
  const { coach, soundOn, bubble, say, react } = useCoachBubble({ intro: 'greeting', coachId: config.coachId });

  const playerColor = config.playerColor;
  const engineColor: 'w' | 'b' = playerColor === 'w' ? 'b' : 'w';
  const playerIsWhite = playerColor === 'w';

  const chessRef = useRef<Chess>(new Chess());
  const tokenRef = useRef(0);
  const thinkingRef = useRef(false);
  const aliveRef = useRef(true);
  const lastEvalRef = useRef(0);
  const statsRef = useRef({ blunders: 0, mistakes: 0, inaccuracies: 0, good: 0 });
  const fbTimer = useRef<number | null>(null);

  const [fen, setFen] = useState(START_FEN);
  const [turn, setTurn] = useState<'w' | 'b'>('w');
  const [history, setHistory] = useState<HistMove[]>([]);
  const [status, setStatus] = useState<'playing' | 'over'>('playing');
  const [result, setResult] = useState<GameResult | null>(null);
  const [thinking, setThinking] = useState(false);
  const [lastMove, setLastMove] = useState<{ from: string; to: string } | null>(null);
  const [hint, setHint] = useState<{ from: string; to: string } | null>(null);
  const [hintLoading, setHintLoading] = useState(false);
  const [feedback, setFeedback] = useState<{ square: string; kind: 'good' | 'bad'; id: number } | null>(null);
  const [shakeId, setShakeId] = useState(0);
  const [evalInfo, setEvalInfo] = useState<{ cpWhite: number | null; mateWhite: number | null }>({ cpWhite: 0, mateWhite: null });
  const [orientation, setOrientation] = useState<'white' | 'black'>(playerIsWhite ? 'white' : 'black');
  const [confirmResign, setConfirmResign] = useState(false);
  const [copied, setCopied] = useState(false);
  const [showPgn, setShowPgn] = useState(false);
  const [startLine] = useState(() => {
    const first = playerIsWhite
      ? `You are White against ${coach.name} at ${level.name} level. You move first. Good luck!`
      : `You are Black against ${coach.name} at ${level.name} level. ${coach.name} moves first. Good luck!`;
    return first;
  });

  useEffect(() => {
    if (status === 'playing' && history.length === 0) {
      say(startLine);
    }
    // Only on mount.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(
    () => () => {
      aliveRef.current = false;
      tokenRef.current++;
      if (fbTimer.current) window.clearTimeout(fbTimer.current);
    },
    [],
  );

  const pushMove = useCallback((mv: Move) => {
    const chess = chessRef.current;
    const fenAfter = chess.fen();
    setHistory((h) => [...h, { san: mv.san, from: mv.from, to: mv.to, color: mv.color, captured: mv.captured, fenAfter }]);
    setFen(fenAfter);
    setTurn(chess.turn());
    setLastMove({ from: mv.from, to: mv.to });
    setHint(null);
    return fenAfter;
  }, []);

  const flash = useCallback((square: string, kind: 'good' | 'bad') => {
    setFeedback({ square, kind, id: Date.now() });
    if (fbTimer.current) window.clearTimeout(fbTimer.current);
    fbTimer.current = window.setTimeout(() => setFeedback(null), 800);
  }, []);

  const endGame = useCallback(
    (outcomeOverride?: 'win' | 'loss' | 'draw', reasonOverride?: string) => {
      const chess = chessRef.current;
      tokenRef.current++;
      thinkingRef.current = false;
      setThinking(false);
      let outcome: 'win' | 'loss' | 'draw';
      let reason = reasonOverride ?? '';
      if (outcomeOverride) {
        outcome = outcomeOverride;
      } else if (chess.isCheckmate()) {
        outcome = chess.turn() === playerColor ? 'loss' : 'win';
        reason = 'checkmate';
      } else if (chess.isStalemate()) {
        outcome = 'draw';
        reason = 'stalemate';
      } else if (chess.isInsufficientMaterial()) {
        outcome = 'draw';
        reason = 'insufficient material';
      } else if (chess.isThreefoldRepetition()) {
        outcome = 'draw';
        reason = 'threefold repetition';
      } else if (chess.isDraw()) {
        outcome = 'draw';
        reason = 'fifty-move rule';
      } else {
        outcome = 'draw';
        reason = 'draw';
      }
      setStatus('over');
      setResult({ outcome, reason });
      recordGame(outcome);
      playSound(outcome === 'win' ? 'win' : outcome === 'loss' ? 'lose' : 'success', soundOn);
      react(outcome === 'win' ? 'win' : outcome === 'loss' ? 'lose' : 'draw');
    },
    [playerColor, recordGame, react, soundOn],
  );

  async function engineMove() {
    if (thinkingRef.current) return;
    const chess = chessRef.current;
    if (chess.isGameOver() || chess.turn() !== engineColor) return;
    const token = tokenRef.current;
    thinkingRef.current = true;
    setThinking(true);
    try {
      const res = await engine.chooseMove(chess.fen(), level);
      if (!aliveRef.current || tokenRef.current !== token) return;
      let mv: Move | null = null;
      try {
        mv = chess.move({
          from: res.uci.slice(0, 2),
          to: res.uci.slice(2, 4),
          promotion: res.uci.length > 4 ? (res.uci[4] as never) : undefined,
        });
      } catch {
        mv = null;
      }
      if (!mv) {
        const legal = chess.moves({ verbose: true });
        if (!legal.length) {
          endGame();
          return;
        }
        mv = chess.move(legal[Math.floor(Math.random() * legal.length)]);
      }
      pushMove(mv);
      if (res.analysis) {
        lastEvalRef.current = res.analysis.evalWhite;
        setEvalInfo({ cpWhite: res.analysis.cpWhite, mateWhite: res.analysis.mateWhite });
      }
      if (mv.captured) playSound('capture', soundOn);
      else playSound('move', soundOn);
      if (mv.san.includes('+') || mv.san.includes('#')) playSound('check', soundOn);
      if (chess.isGameOver()) {
        endGame();
        return;
      }
      if (settings.showCoach) {
        if (mv.san.includes('+') && Math.random() < 0.7) say(coachLine(coach, 'check'));
        else if (mv.captured && Math.random() < 0.4) say(coachLine(coach, 'capture'));
      }
    } catch {
      if (aliveRef.current && tokenRef.current === token) {
        const c2 = chessRef.current;
        const legal = c2.moves({ verbose: true });
        if (legal.length) {
          const mv = c2.move(legal[Math.floor(Math.random() * legal.length)]);
          pushMove(mv);
          if (c2.isGameOver()) endGame();
        }
      }
    } finally {
      thinkingRef.current = false;
      if (aliveRef.current) setThinking(false);
    }
  }

  // The engine moves whenever it is its turn.
  useEffect(() => {
    if (status !== 'playing' || turn !== engineColor) return;
    void engineMove();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [turn, status]);

  async function evaluatePlayerMove(fenAfter: string, san: string) {
    const token = tokenRef.current;
    try {
      const a = await engine.quickEval(fenAfter);
      if (!aliveRef.current || tokenRef.current !== token) return;
      const before = lastEvalRef.current;
      const after = a.evalWhite;
      lastEvalRef.current = after;
      setEvalInfo({ cpWhite: a.cpWhite, mateWhite: a.mateWhite });
      if (a.fallback) return;
      const sign = playerIsWhite ? 1 : -1;
      const delta = (after - before) * sign;
      let cls: Reaction = 'good';
      if (delta <= -2.5) cls = 'blunder';
      else if (delta <= -1.2) cls = 'mistake';
      else if (delta <= -0.5) cls = 'inaccuracy';
      else if (delta >= 1.5) cls = 'great';
      if (cls !== 'good') {
        setHistory((h) => {
          const copy = h.slice();
          for (let i = copy.length - 1; i >= 0; i--) {
            if (copy[i].san === san && copy[i].color === playerColor) {
              copy[i] = { ...copy[i], reaction: cls };
              break;
            }
          }
          return copy;
        });
      }
      if (cls === 'blunder') statsRef.current.blunders++;
      else if (cls === 'mistake') statsRef.current.mistakes++;
      else if (cls === 'inaccuracy') statsRef.current.inaccuracies++;
      else if (cls === 'great') statsRef.current.good++;
      if (settings.showCoach) {
        if (cls === 'blunder') react('blunder');
        else if (cls === 'mistake') react('mistake');
        else if (cls === 'inaccuracy') react('inaccuracy');
        else if (cls === 'great') react('praise');
        else if (cls === 'good' && Math.random() < 0.25) react('good');
      }
    } catch {
      /* Evaluation is optional commentary. Never break the game for it. */
    }
  }

  function onPlayerMove(from: string, to: string, promo?: Promo) {
    if (status !== 'playing' || turn !== playerColor) return;
    const chess = chessRef.current;
    let mv: Move | null = null;
    try {
      mv = chess.move({ from, to, promotion: promo });
    } catch {
      return;
    }
    if (!mv) return;
    const fenAfter = pushMove(mv);
    if (mv.captured) playSound('capture', soundOn);
    else playSound('move', soundOn);
    if (mv.san.includes('+') || mv.san.includes('#')) playSound('check', soundOn);
    if (mv.san.includes('#')) flash(to, 'good');
    if (chess.isGameOver()) {
      endGame();
      return;
    }
    void evaluatePlayerMove(fenAfter, mv.san);
  }

  async function handleHint() {
    if (status !== 'playing' || turn !== playerColor || hintLoading) return;
    const token = tokenRef.current;
    const fenNow = chessRef.current.fen();
    setHintLoading(true);
    try {
      const a = await engine.analyze(fenNow, { depth: 14, movetime: 1800, skill: 20, limitStrength: false, multipv: 1 });
      if (!aliveRef.current || tokenRef.current !== token) return;
      if (a.bestUci) {
        setHint({ from: a.bestUci.slice(0, 2), to: a.bestUci.slice(2, 4) });
        const line = coachLine(coach, 'hint');
        say(`${line} Try ${a.bestSan}.`, `${line} Try ${sanToSpeech(a.bestSan)}.`);
        playSound('click', soundOn);
      }
    } catch {
      say('I could not calculate a hint just now. Try a different move and I will look again.');
    } finally {
      setHintLoading(false);
    }
  }

  function handleUndo() {
    if (status !== 'playing') return;
    const chess = chessRef.current;
    if (!history.some((m) => m.color === playerColor)) return;
    try {
      chess.undo();
    } catch {
      return;
    }
    const h = history.slice(0, -1);
    if (chess.turn() !== playerColor && h.length) {
      try {
        chess.undo();
      } catch {
        /* ignore */
      }
      h.pop();
    }
    tokenRef.current++;
    thinkingRef.current = false;
    setThinking(false);
    setHistory(h);
    setFen(chess.fen());
    setTurn(chess.turn());
    setLastMove(h.length ? { from: h[h.length - 1].from, to: h[h.length - 1].to } : null);
    setHint(null);
    setFeedback(null);
    lastEvalRef.current = 0;
    playSound('click', soundOn);
  }

  const pgn = useMemo(() => {
    const c = new Chess();
    for (const h of history) {
      try {
        c.move(h.san);
      } catch {
        /* ignore */
      }
    }
    return c.pgn();
  }, [history]);

  const pairs = useMemo(() => {
    const out: HistMove[][] = [];
    for (let i = 0; i < history.length; i += 2) out.push(history.slice(i, i + 2));
    return out;
  }, [history]);

  const capturedByCoach: string[] = [];
  const capturedByPlayer: string[] = [];
  for (const h of history) {
    if (!h.captured) continue;
    if (h.color === engineColor) capturedByCoach.push(h.captured);
    else capturedByPlayer.push(h.captured);
  }
  const diff = materialBalance(fen);
  const playerAhead = Math.max(0, playerIsWhite ? diff : -diff);
  const coachAhead = Math.max(0, playerIsWhite ? -diff : diff);

  const myTurn = status === 'playing' && turn === playerColor;
  const interactive = myTurn;

  const resultLine =
    result?.reason === 'checkmate'
      ? result.outcome === 'win'
        ? 'Checkmate! Your coach has no legal move.'
        : 'Checkmate. Your coach found the finish this time.'
      : result?.reason === 'resignation'
        ? 'You resigned. Review the game and try again.'
        : result?.reason === 'stalemate'
          ? 'Stalemate: the side to move has no legal move and is not in check.'
          : 'The game ended in a draw.';

  const resultXp = result ? (result.outcome === 'win' ? 60 : result.outcome === 'draw' ? 35 : 20) : 0;

  return (
    <div className="page-inner play-game">
      <div className="game-topbar">
        <button type="button" className="btn btn-ghost btn-small" onClick={onNewSetup}>
          <Icon name="chevronLeft" size={16} /> New game
        </button>
        <div className="game-title">
          <strong>You</strong> <span className="muted">vs</span> <strong style={{ color: coach.color }}>{coach.name}</strong>
          <Chip color={coach.color}>
            {level.name} · {levelText(level.id)}
          </Chip>
        </div>
        <div className="game-topbar-actions">
          <button type="button" className="btn btn-ghost btn-small" onClick={() => setOrientation((o) => (o === 'white' ? 'black' : 'white'))}>
            <Icon name="refresh" size={14} /> Flip
          </button>
          <button type="button" className="btn btn-ghost btn-small btn-danger-ghost" onClick={() => setConfirmResign(true)} disabled={status !== 'playing'}>
            <Icon name="flag" size={14} /> Resign
          </button>
        </div>
      </div>

      <div className="play-grid">
        <div className="play-board-col">
          <div className="player-bar">
            <CoachAvatar coach={coach} size="sm" />
            <div className="player-bar-text">
              <strong style={{ color: coach.color }}>{coach.name}</strong>
              <span className="muted small">
                {level.name} · {levelText(level.id)}
              </span>
            </div>
            <div className="player-tray">
              {capturedByCoach.map((p, i) => (
                <img key={i} src={pieceUrl(playerColor, p)} alt="" />
              ))}
              {coachAhead > 0 && <span className="mat-diff">+{coachAhead}</span>}
            </div>
          </div>

          <div className="board-frame" data-theme={settings.theme}>
            <div className="board-with-eval">
              {settings.showEval && <EvalBar cpWhite={evalInfo.cpWhite} mateWhite={evalInfo.mateWhite} orientation={orientation} />}
              <Board
                fen={fen}
                orientation={orientation}
                interactive={interactive}
                lastMove={lastMove}
                hint={hint}
                feedback={feedback}
                shakeId={shakeId}
                onMove={onPlayerMove}
              />
            </div>
          </div>

          <div className="player-bar">
            <div className="player-you" aria-hidden="true">
              {playerIsWhite ? '♔' : '♚'}
            </div>
            <div className="player-bar-text">
              <strong>{progress.name || 'You'}</strong>
              <span className="muted small">Playing {playerIsWhite ? 'White' : 'Black'} · Free game</span>
            </div>
            <div className="player-tray">
              {capturedByPlayer.map((p, i) => (
                <img key={i} src={pieceUrl(engineColor, p)} alt="" />
              ))}
              {playerAhead > 0 && <span className="mat-diff">+{playerAhead}</span>}
            </div>
          </div>
          <div className="play-status-line">
            {status === 'over' ? 'Game over' : myTurn ? 'Your move' : `${coach.name} is thinking…`}
          </div>
        </div>

        <aside className="play-side">
          <div className="card play-turn">
            <span className={`turn-dot ${turn === 'w' ? 'turn-dot-white' : 'turn-dot-black'}`} />
            <div>
              <strong>{status === 'over' ? 'Game over' : myTurn ? 'Your turn' : `${coach.name} is thinking…`}</strong>
              <span className="muted small">
                {status === 'over'
                  ? 'Open the result to play again or copy the PGN.'
                  : myTurn
                    ? 'Take your time. Ask for a hint or undo a move if you need it.'
                    : `${coach.name} is choosing a move at ${level.name} strength.`}
              </span>
            </div>
            {thinking && <span className="spinner" />}
          </div>

          {settings.showCoach && <CoachBubble coach={coach} text={bubble.text} />}

          <div className="card play-controls">
            <div className="play-controls-grid">
              <button
                type="button"
                className="btn btn-soft"
                onClick={handleHint}
                disabled={!myTurn || hintLoading || thinking}
              >
                <Icon name="bulb" size={16} /> {hintLoading ? 'Thinking…' : 'Hint'}
              </button>
              <button
                type="button"
                className="btn btn-soft"
                onClick={handleUndo}
                disabled={status !== 'playing' || !history.some((m) => m.color === playerColor)}
              >
                <Icon name="undo" size={16} /> Undo
              </button>
            </div>
            {confirmResign && (
              <div className="confirm-box">
                <p>Resign this game? It counts as a loss.</p>
                <div className="confirm-actions">
                  <button
                    type="button"
                    className="btn btn-danger btn-small"
                    onClick={() => {
                      setConfirmResign(false);
                      endGame('loss', 'resignation');
                    }}
                  >
                    Yes, resign
                  </button>
                  <button type="button" className="btn btn-soft btn-small" onClick={() => setConfirmResign(false)}>
                    Keep playing
                  </button>
                </div>
              </div>
            )}
          </div>

          <div className="card play-moves">
            <div className="card-eyebrow">MOVES</div>
            {history.length === 0 ? (
              <p className="muted small">
                No moves yet. {playerIsWhite ? 'You are White, so make the first move.' : `${coach.name} moves first.`}
              </p>
            ) : (
              <div className="move-list game-move-list">
                {pairs.map((pair, i) => (
                  <span className="move-pair" key={i}>
                    <span className="move-no">{i + 1}.</span>
                    {pair.map((m, j) => (
                      <span
                        key={j}
                        className={`move-token ${m.color === playerColor ? 'move-token-mine' : ''}`}
                        title={m.reaction ? REACTION_LABEL[m.reaction] : undefined}
                      >
                        {m.san}
                        {m.reaction && REACTION_MARK[m.reaction] && <i className={`reaction reaction-${m.reaction}`}>{REACTION_MARK[m.reaction]}</i>}
                      </span>
                    ))}
                  </span>
                ))}
              </div>
            )}
          </div>
        </aside>
      </div>

      {result && (
        <div className="modal-backdrop" role="dialog" aria-modal="true" aria-label="Game over">
          <div className="modal result-modal">
            <div className={`result-icon ${result.outcome}`}>
              <Icon name={result.outcome === 'win' ? 'star' : result.outcome === 'loss' ? 'flag' : 'shield'} size={28} />
            </div>
            <div className="eyebrow">{result.reason.toUpperCase()}</div>
            <h2 className="result-title">{result.outcome === 'win' ? 'You win!' : result.outcome === 'loss' ? `${coach.name} wins` : 'A draw'}</h2>
            <p className="muted">{resultLine}</p>

            <div className="result-stats">
              <div>
                <strong>{Math.ceil(history.length / 2)}</strong>
                <span>moves</span>
              </div>
              <div>
                <strong>{statsRef.current.blunders}</strong>
                <span>blunders</span>
              </div>
              <div>
                <strong>{statsRef.current.mistakes}</strong>
                <span>mistakes</span>
              </div>
              <div>
                <strong>{statsRef.current.inaccuracies}</strong>
                <span>inaccuracies</span>
              </div>
              <div>
                <strong>+{resultXp}</strong>
                <span>XP</span>
              </div>
            </div>

            <div className="result-coach">
              <CoachBubble coach={coach} text={bubble.text} size="sm" />
            </div>

            <div className="result-actions">
              <button type="button" className="btn btn-primary btn-lg" onClick={onRematch}>
                <Icon name="refresh" size={16} /> Play again
              </button>
              <button type="button" className="btn btn-soft" onClick={onNewSetup}>
                Change setup
              </button>
              <button type="button" className="btn btn-ghost" onClick={() => setShowPgn((v) => !v)}>
                <Icon name="learn" size={15} /> {showPgn ? 'Hide PGN' : 'Show PGN'}
              </button>
              <button
                type="button"
                className="btn btn-ghost"
                onClick={() => {
                  try {
                    void navigator.clipboard?.writeText(pgn || '(no moves)');
                    setCopied(true);
                    window.setTimeout(() => setCopied(false), 1600);
                  } catch {
                    setShowPgn(true);
                  }
                }}
              >
                <Icon name="check" size={15} /> {copied ? 'Copied!' : 'Copy PGN'}
              </button>
              <button type="button" className="btn btn-ghost" onClick={() => navigate('/analyze')}>
                <Icon name="analyze" size={15} /> Engine Lab
              </button>
            </div>
            {showPgn && <pre className="pgn-box">{pgn || 'No moves yet.'}</pre>}
          </div>
        </div>
      )}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Play: setup or game                                                 */
/* ------------------------------------------------------------------ */

export default function Play({ navigate }: { navigate: (p: string) => void }) {
  const { progress } = useProgress();
  const settings = progress.settings;
  const [phase, setPhase] = useState<'setup' | 'game'>('setup');
  const [config, setConfig] = useState<GameConfig | null>(null);
  const [gameKey, setGameKey] = useState(0);
  const [setupCoach, setSetupCoach] = useState<CoachId>(settings.coach);
  const [levelId, setLevelId] = useState('rook');
  const [side, setSide] = useState<'white' | 'black' | 'random'>('white');

  function start() {
    const playerColor: 'w' | 'b' = side === 'random' ? (Math.random() < 0.5 ? 'w' : 'b') : side === 'white' ? 'w' : 'b';
    setConfig({ id: Date.now(), coachId: setupCoach, levelId, playerColor });
    setGameKey((k) => k + 1);
    setPhase('game');
  }

  if (phase === 'game' && config) {
    return (
      <Game
        key={gameKey}
        config={config}
        onRematch={() => setGameKey((k) => k + 1)}
        onNewSetup={() => setPhase('setup')}
        navigate={navigate}
      />
    );
  }

  const setupCoachObj = COACH_BY_ID[setupCoach];
  const setupLevel = ENGINE_LEVELS.find((l) => l.id === levelId) ?? ENGINE_LEVELS[3];

  return (
    <div className="page-inner">
      <PageHeader
        eyebrow="PLAY · ALL LEVELS FREE"
        title={
          <>
            Play a coach. <span className="grad-text">Every strength is free.</span>
          </>
        }
        subtitle="Choose a coach and an opponent strength from 400 Elo to Full Power. No clock, no account. Ask for hints, take moves back, and hear your coach react to your play. The strongest setting costs the same as the weakest: nothing."
      >
        <div className="play-record card">
          <div>
            <strong>{progress.gamesPlayed}</strong>
            <span>games played</span>
          </div>
          <div>
            <strong>{progress.gamesWon}</strong>
            <span>wins</span>
          </div>
          <div>
            <strong>{progress.gamesDrawn}</strong>
            <span>draws</span>
          </div>
          <div>
            <strong>{progress.gamesLost}</strong>
            <span>losses</span>
          </div>
        </div>
      </PageHeader>

      <div className="setup-grid">
        <section className="card setup-card">
          <div className="card-eyebrow">1 · CHOOSE YOUR OPPONENT</div>
          <div className="setup-coaches">
            {COACHES.map((c) => (
              <button
                key={c.id}
                type="button"
                className={`setup-coach-btn ${setupCoach === c.id ? 'setup-coach-btn-active' : ''}`}
                style={setupCoach === c.id ? { borderColor: `${c.color}99`, background: `${c.color}14` } : undefined}
                onClick={() => setSetupCoach(c.id)}
              >
                <CoachAvatar coach={c} size="md" />
                <span className="setup-coach-name" style={setupCoach === c.id ? { color: c.color } : undefined}>
                  {c.name}
                </span>
                <span className="muted small">{c.role.replace('The ', '')}</span>
              </button>
            ))}
          </div>
        </section>

        <section className="card setup-card">
          <div className="card-eyebrow">2 · OPPONENT STRENGTH</div>
          <div className="level-grid">
            {ENGINE_LEVELS.map((l) => (
              <button
                key={l.id}
                type="button"
                className={`level-btn ${levelId === l.id ? 'level-btn-active' : ''} ${l.id === 'fullpower' ? 'level-btn-full' : ''}`}
                onClick={() => setLevelId(l.id)}
              >
                <span className="level-name">{l.name}</span>
                <span className="level-elo">{l.label === 'FULL' ? 'FULL POWER' : l.label}</span>
              </button>
            ))}
          </div>
          <div className="level-blurb">
            <strong>{setupLevel.name}</strong> · {setupLevel.blurb}
            <span className="level-free">
              <Icon name="unlock" size={13} /> Free
            </span>
          </div>
        </section>

        <section className="card setup-card">
          <div className="card-eyebrow">3 · YOUR SIDE</div>
          <div className="side-options">
            {(['white', 'random', 'black'] as const).map((s) => (
              <button key={s} type="button" className={`side-btn ${side === s ? 'side-btn-active' : ''}`} onClick={() => setSide(s)}>
                <img src={s === 'black' ? '/pieces/bK.svg' : '/pieces/wK.svg'} alt="" draggable={false} />
                <span>{s === 'white' ? 'White' : s === 'black' ? 'Black' : 'Random'}</span>
              </button>
            ))}
          </div>
          <p className="muted small">White moves first. Choose Random and the app will pick a side for you.</p>
        </section>

        <section className="card setup-card setup-start">
          <div className="card-eyebrow">READY?</div>
          <div className="setup-summary">
            <CoachAvatar coach={setupCoachObj} size="lg" glow />
            <div>
              <strong>{setupCoachObj.name}</strong>
              <span className="muted small">
                {setupLevel.name} · {levelText(setupLevel.id)} · You play {side === 'random' ? 'a random side' : side}
              </span>
            </div>
          </div>
          <button type="button" className="btn btn-primary btn-lg btn-block" onClick={start}>
            <Icon name="playSmall" size={18} /> Start game
          </button>
          <ul className="plain-list muted small">
            <li>
              <Icon name="check" size={13} /> Hints, undo and coach comments included.
            </li>
            <li>
              <Icon name="check" size={13} /> Full Power (full engine strength) is free.
            </li>
            <li>
              <Icon name="check" size={13} /> Finished games count toward your stats and XP.
            </li>
          </ul>
        </section>
      </div>
    </div>
  );
}
