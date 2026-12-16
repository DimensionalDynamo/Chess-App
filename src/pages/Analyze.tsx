import { useEffect, useRef, useState } from 'react';
import { Chess } from 'chess.js';
import { Board } from '../components/Board';
import { EvalBar } from '../components/EvalBar';
import { Icon } from '../components/Icons';
import { Chip, PageHeader } from '../components/UI';
import { START_FEN, uciLineToSan } from '../lib/chessUtils';
import { engine, formatEval, scoreText } from '../lib/engine';
import type { Analysis } from '../types';

const PRESETS: { name: string; fen: string }[] = [
  { name: 'Italian Game', fen: 'r1bqk2r/pppp1ppp/2n2n2/2b1p3/2B1P3/5N2/PPPP1PPP/RNBQ1RK1 w kq - 5 5' },
  { name: 'Mate in 2 puzzle', fen: 'r4r1k/pp2N1pp/8/6N1/8/8/Q4PPP/6K1 w - - 0 1' },
  { name: 'Rook endgame', fen: '8/5pk1/6p1/8/8/6P1/5PK1/3R4 w - - 0 1' },
  { name: 'Starting position', fen: START_FEN },
];

function formatSanLine(startFen: string, sans: string[]): string {
  if (!sans.length) return '';
  const parts = startFen.split(' ');
  const turn = parts[1] === 'b' ? 'b' : 'w';
  let num = parseInt(parts[5] ?? '1', 10) || 1;
  const out: string[] = [];
  sans.forEach((san, i) => {
    const isWhiteMove = turn === 'w' ? i % 2 === 0 : i % 2 === 1;
    if (isWhiteMove) {
      out.push(`${num}. ${san}`);
    } else if (i === 0) {
      out.push(`${num}... ${san}`);
    } else {
      out.push(san);
    }
    if ((turn === 'w' && i % 2 === 1) || (turn === 'b' && i % 2 === 0)) num++;
  });
  return out.join(' ');
}

export default function Analyze() {
  const [fenInput, setFenInput] = useState(PRESETS[0].fen);
  const [fen, setFen] = useState(PRESETS[0].fen);
  const [error, setError] = useState('');
  const [analysis, setAnalysis] = useState<Analysis | null>(null);
  const [loading, setLoading] = useState(false);
  const [depth, setDepth] = useState(16);
  const [lines, setLines] = useState(3);
  const [engineLabel, setEngineLabel] = useState('Starting Stockfish 19 Lite…');
  const runId = useRef(0);
  const autoRan = useRef(false);
  const resultRef = useRef<HTMLDivElement | null>(null);

  async function runAnalysis(customFen?: string, customDepth?: number, customLines?: number) {
    const f = (customFen ?? fenInput).trim();
    let valid = true;
    try {
      new Chess(f);
    } catch {
      valid = false;
    }
    if (!valid) {
      setError('That FEN is not a legal position. Check the piece placement, side to move, castling and en passant fields.');
      return;
    }
    setError('');
    setFen(f);
    setLoading(true);
    const id = ++runId.current;
    try {
      const res = await engine.analyze(f, {
        depth: customDepth ?? depth,
        movetime: 6000,
        skill: 20,
        limitStrength: false,
        multipv: customLines ?? lines,
      });
      if (id !== runId.current) return;
      setAnalysis(res);
      setEngineLabel(res.fallback ? 'Built-in backup engine (no WASM worker available)' : `${engine.name} · WebAssembly · no strength limit`);
    } catch {
      if (id === runId.current) setError('Analysis failed for this position. Check the FEN and try again.');
    } finally {
      if (id === runId.current) setLoading(false);
    }
  }

  useEffect(() => {
    let alive = true;
    engine
      .ready()
      .then((ok) => {
        if (alive) setEngineLabel(ok ? `${engine.name} · WebAssembly · no strength limit` : 'Built-in backup engine (no WASM worker available)');
      })
      .catch(() => undefined);
    return () => {
      alive = false;
      runId.current++;
    };
  }, []);

  useEffect(() => {
    if (autoRan.current) return;
    autoRan.current = true;
    void runAnalysis(PRESETS[0].fen, 16, 3);
    // Runs once on mount; later analyses are user-triggered.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function loadPreset(p: { name: string; fen: string }) {
    setFenInput(p.fen);
    void runAnalysis(p.fen);
  }

  const lineSan = analysis ? formatSanLine(fen, analysis.pvSan) : '';

  return (
    <div className="page-inner">
      <PageHeader
        eyebrow="ENGINE LAB · FREE"
        title={
          <>
            Full-strength analysis. <span className="grad-text">No upgrade needed.</span>
          </>
        }
        subtitle="Paste any FEN and let Stockfish 19 Lite examine it at full strength. You get the evaluation, the best move, the main line and the top three candidate moves."
      >
        <div className="engine-badge">
          <span className="float-live" />
          <div>
            <strong>{engineLabel}</strong>
            <span>Runs locally in your browser</span>
          </div>
        </div>
      </PageHeader>

      <div className="analyze-grid">
        <div className="analyze-input-col">
          <div className="card analyze-card">
            <label className="field">
              <span className="field-label">Position (FEN)</span>
              <textarea
                className="input textarea"
                rows={4}
                value={fenInput}
                spellCheck={false}
                onChange={(e) => setFenInput(e.target.value)}
                placeholder="Paste a FEN, e.g. r1bqk2r/pppp1ppp/2n2n2/2b1p3/2B1P3/5N2/PPPP1PPP/RNBQ1RK1 w kq - 5 5"
              />
            </label>
            {error && (
              <div className="error-note" role="alert">
                <Icon name="info" size={15} /> {error}
              </div>
            )}
            <div className="analyze-options">
              <label className="field field-row">
                <span className="field-label">Search depth</span>
                <select className="input select" value={depth} onChange={(e) => setDepth(parseInt(e.target.value, 10))}>
                  <option value={10}>10 · quick</option>
                  <option value={14}>14 · good</option>
                  <option value={16}>16 · strong</option>
                  <option value={20}>20 · very strong</option>
                  <option value={24}>24 · full power</option>
                </select>
              </label>
              <label className="field field-row">
                <span className="field-label">Candidate moves</span>
                <select className="input select" value={lines} onChange={(e) => setLines(parseInt(e.target.value, 10))}>
                  <option value={1}>1 · best move</option>
                  <option value={2}>2 lines</option>
                  <option value={3}>3 lines</option>
                </select>
              </label>
            </div>
            <button type="button" className="btn btn-primary btn-block" onClick={() => runAnalysis()} disabled={loading}>
              {loading ? (
                <>
                  <span className="spinner" /> Thinking…
                </>
              ) : (
                <>
                  <Icon name="analyze" size={17} /> Analyze position
                </>
              )}
            </button>
            <p className="muted small analyze-note">
              <Icon name="unlock" size={13} /> Unlimited analyses. Full-strength engine. Nothing to buy.
            </p>
          </div>

          <div className="card analyze-card">
            <h2 className="card-title">Try a position</h2>
            <div className="preset-list">
              {PRESETS.map((p) => (
                <button type="button" key={p.name} className={`preset-btn ${fenInput.trim() === p.fen ? 'preset-btn-active' : ''}`} onClick={() => loadPreset(p)}>
                  <span>{p.name}</span>
                  <Icon name="arrowRight" size={14} />
                </button>
              ))}
            </div>
            <p className="muted small">
              You can copy a FEN from any chess site, or from the Rookwise Puzzles and Lessons. The engine never leaves your device.
            </p>
          </div>
        </div>

        <div className="analyze-board-col">
          <div className="board-frame" data-theme="walnut">
            <div className="board-with-eval">
              <EvalBar cpWhite={analysis?.cpWhite ?? 0} mateWhite={analysis?.mateWhite ?? null} orientation="white" />
              <Board fen={fen} interactive={false} />
            </div>
          </div>
          <div ref={resultRef} className="card analyze-result" aria-live="polite">
            {loading && !analysis && (
              <div className="analyze-loading">
                <span className="spinner spinner-lg" /> Asking Stockfish…
              </div>
            )}
            {analysis && (
              <>
                <div className="result-top">
                  <div>
                    <div className="card-eyebrow">EVALUATION</div>
                    <div className={`result-eval ${(analysis.evalWhite ?? 0) >= 0 ? 'result-eval-white' : 'result-eval-black'}`}>
                      {formatEval(analysis.cpWhite, analysis.mateWhite)}
                    </div>
                    <div className="muted small">
                      {scoreText(analysis.cpWhite, analysis.mateWhite)} · depth {analysis.depth}
                    </div>
                  </div>
                  <div className="result-best">
                    <div className="card-eyebrow">BEST MOVE</div>
                    {analysis.bestSan ? (
                      <>
                        <div className="best-move-san">{analysis.bestSan}</div>
                        <div className="muted small">{lineSan}</div>
                      </>
                    ) : (
                      <div className="muted">The game is already over in this position.</div>
                    )}
                  </div>
                </div>

                {analysis.lines.length > 1 && (
                  <div className="result-lines">
                    <div className="card-eyebrow">TOP MOVES</div>
                    {analysis.lines.slice(0, 3).map((line, i) => {
                      const sans = uciLineToSan(fen, line.pv.slice(0, 10));
                      return (
                        <div className="result-line" key={i}>
                          <span className="result-line-eval">{formatEval(line.cpWhite, line.mateWhite)}</span>
                          <span className="result-line-moves">{formatSanLine(fen, sans)}</span>
                        </div>
                      );
                    })}
                  </div>
                )}

                <div className="result-footer">
                  <Chip color={analysis.fallback ? '#ff8a3d' : '#46d3b0'}>
                    <Icon name={analysis.fallback ? 'info' : 'check'} size={12} /> {analysis.fallback ? 'Backup engine' : 'Stockfish 19 Lite WASM'}
                  </Chip>
                  <span className="muted small">{loading ? 'Updating…' : 'Full strength is free. Always.'}</span>
                </div>
              </>
            )}
            {loading && analysis && <div className="result-updating">Refreshing at depth {depth}…</div>}
          </div>
        </div>
      </div>
    </div>
  );
}
