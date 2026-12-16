import { useEffect, useState } from 'react';
import { Icon } from '../components/Icons';
import { PageHeader, Toggle } from '../components/UI';
import { COACH_BY_ID } from '../data/coaches';
import { engine } from '../lib/engine';
import { useProgress } from '../lib/storage';
import type { BoardThemeId } from '../types';

const THEMES: { id: BoardThemeId; name: string; light: string; dark: string }[] = [
  { id: 'walnut', name: 'Walnut', light: '#f0d9b5', dark: '#b58863' },
  { id: 'midnight', name: 'Midnight', light: '#a7b4d4', dark: '#3f4c6e' },
  { id: 'emerald', name: 'Emerald', light: '#e7eed4', dark: '#6d9a5d' },
  { id: 'slate', name: 'Slate', light: '#cfd8e3', dark: '#54627a' },
];

export default function Settings() {
  const { progress, setSettings, setName, resetProgress } = useProgress();
  const [confirmReset, setConfirmReset] = useState(false);
  const [resetDone, setResetDone] = useState(false);
  const [engineStatus, setEngineStatus] = useState('Checking engine…');
  const s = progress.settings;
  const coach = COACH_BY_ID[s.coach];

  useEffect(() => {
    let alive = true;
    engine
      .ready()
      .then((ok) => {
        if (alive) setEngineStatus(ok ? `${engine.name} (WebAssembly) is ready` : 'Stockfish could not start. The built-in backup engine will be used.');
      })
      .catch(() => {
        if (alive) setEngineStatus('Stockfish could not start. The built-in backup engine will be used.');
      });
    return () => {
      alive = false;
    };
  }, []);

  return (
    <div className="page-inner settings">
      <PageHeader
        eyebrow="SETTINGS"
        title="Make it yours."
        subtitle="Your preferences and progress are saved only in this browser. There is no account and nothing is sent anywhere."
      />

      <section className="settings-grid">
        <article className="card settings-card">
          <h2 className="card-title">Player</h2>
          <p className="muted small">Your coaches will greet you by this name.</p>
          <label className="field">
            <span className="field-label">Display name</span>
            <input
              className="input"
              type="text"
              value={progress.name}
              maxLength={24}
              placeholder="e.g. Alex"
              onChange={(e) => setName(e.target.value)}
            />
          </label>
          <div className="settings-coach-row">
            <span className="muted small">Active coach</span>
            <a className="btn btn-soft btn-small" href="#/coaches">
              {coach.name} · change
            </a>
          </div>
        </article>

        <article className="card settings-card">
          <h2 className="card-title">Experience</h2>
          <Toggle checked={s.voice} onChange={(v) => setSettings({ voice: v })} label="Coach voices" hint="Speak coach lines with browser voices. Captions always show." />
          <Toggle checked={s.sound} onChange={(v) => setSettings({ sound: v })} label="Sound effects" hint="Short synthesised sounds for moves, captures and results." />
          <Toggle checked={s.showCoach} onChange={(v) => setSettings({ showCoach: v })} label="Coach comments during games" hint="Your coach reacts to your good moves and mistakes." />
          <Toggle checked={s.showEval} onChange={(v) => setSettings({ showEval: v })} label="Evaluation bar in Play" hint="Show the engine evaluation next to the board while you play." />
          <Toggle checked={s.showCoords} onChange={(v) => setSettings({ showCoords: v })} label="Board coordinates" hint="Show files a–h and ranks 1–8 on the board." />
        </article>

        <article className="card settings-card">
          <h2 className="card-title">Board theme</h2>
          <p className="muted small">Choose how the squares look in every mode.</p>
          <div className="theme-grid">
            {THEMES.map((t) => (
              <button
                type="button"
                key={t.id}
                className={`theme-swatch ${s.theme === t.id ? 'theme-swatch-active' : ''}`}
                onClick={() => setSettings({ theme: t.id })}
                aria-pressed={s.theme === t.id}
              >
                <span className="theme-preview" style={{ background: `linear-gradient(135deg, ${t.light} 50%, ${t.dark} 50%)` }} />
                <span className="theme-name">{t.name}</span>
                {s.theme === t.id && (
                  <span className="theme-check">
                    <Icon name="check" size={12} />
                  </span>
                )}
              </button>
            ))}
          </div>
        </article>

        <article className="card settings-card">
          <h2 className="card-title">Engine</h2>
          <div className="engine-status">
            <span className="float-live" />
            <span>{engineStatus}</span>
          </div>
          <p className="muted small">
            Play, Puzzles and the Engine Lab use Stockfish 19 Lite compiled to WebAssembly. It runs in a background worker on your device. If WebAssembly or workers are
            blocked, a small built-in alpha-beta engine takes over automatically so nothing breaks.
          </p>
          <ul className="plain-list muted small">
            <li>All nine strength levels, including Full Power, are free.</li>
            <li>Analysis depth in the Engine Lab is adjustable and unlimited.</li>
            <li>No network requests are made for moves or analysis.</li>
          </ul>
        </article>

        <article className="card settings-card settings-card-wide">
          <h2 className="card-title">Progress</h2>
          <p className="muted small">
            You have <strong>{progress.xp} XP</strong>, <strong>{progress.completedLessons.length}</strong>{' '}
            {progress.completedLessons.length === 1 ? 'completed lesson' : 'completed lessons'}, <strong>{progress.solvedPuzzles.length}</strong>{' '}
            {progress.solvedPuzzles.length === 1 ? 'solved puzzle' : 'solved puzzles'} and <strong>{progress.gamesPlayed}</strong>{' '}
            {progress.gamesPlayed === 1 ? 'finished game' : 'finished games'}. This data lives in your browser’s local storage.
          </p>
          {!confirmReset && !resetDone && (
            <button type="button" className="btn btn-danger btn-small" onClick={() => setConfirmReset(true)}>
              <Icon name="refresh" size={15} /> Reset progress
            </button>
          )}
          {resetDone && (
            <div className="inline-note">
              <Icon name="check" size={15} /> Progress reset. Your settings were kept.
            </div>
          )}
          {confirmReset && (
            <div className="confirm-box">
              <p>
                Reset all XP, streaks, lesson progress, solved puzzles and game history? <strong>This cannot be undone.</strong>
              </p>
              <div className="confirm-actions">
                <button
                  type="button"
                  className="btn btn-danger btn-small"
                  onClick={() => {
                    resetProgress();
                    setConfirmReset(false);
                    setResetDone(true);
                  }}
                >
                  Yes, reset everything
                </button>
                <button type="button" className="btn btn-soft btn-small" onClick={() => setConfirmReset(false)}>
                  Cancel
                </button>
              </div>
            </div>
          )}
        </article>

        <article className="card settings-card settings-card-wide">
          <h2 className="card-title">About Rookwise</h2>
          <p className="muted small">
            Rookwise is an original, free chess coach built for learners. It is not affiliated with, copied from, or endorsed by any other chess app. All lessons,
            puzzles, coach characters and lines were written for this project.
          </p>
          <ul className="plain-list muted small">
            <li>
              <strong>Engine:</strong> Stockfish 19 Lite WASM (GPLv3). Source and license: github.com/nmrugg/stockfish.js. The license text is included at{' '}
              <code>/licenses/Stockfish-Copying.txt</code>.
            </li>
            <li>
              <strong>Piece set:</strong> “cburnett” by Colin M.L. Burnett, CC BY-SA 3.0, used via the Lichess project.
            </li>
            <li>
              <strong>Fonts:</strong> Fraunces and Manrope (SIL Open Font License), bundled locally.
            </li>
            <li>
              <strong>Libraries:</strong> React, chess.js, Vite.
            </li>
          </ul>
        </article>
      </section>
    </div>
  );
}
