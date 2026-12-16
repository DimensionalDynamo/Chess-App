import { useCallback, useEffect, useState } from 'react';
import { CoachAvatar } from './components/Coach';
import { Icon, type IconName } from './components/Icons';
import { COACH_BY_ID } from './data/coaches';
import { displayStreak, ProgressProvider, useProgress } from './lib/storage';
import Analyze from './pages/Analyze';
import Coaches from './pages/Coaches';
import Home from './pages/Home';
import Learn from './pages/Learn';
import Openings from './pages/Openings';
import Play from './pages/Play';
import Puzzles from './pages/Puzzles';
import Settings from './pages/Settings';

const PAGES = ['home', 'learn', 'puzzles', 'play', 'analyze', 'openings', 'coaches', 'settings'] as const;
type Page = (typeof PAGES)[number];

const NAV: { id: Page; label: string; icon: IconName; title: string }[] = [
  { id: 'home', label: 'Home', icon: 'home', title: 'Home' },
  { id: 'learn', label: 'Learn', icon: 'learn', title: 'Learn' },
  { id: 'puzzles', label: 'Puzzles', icon: 'target', title: 'Puzzles' },
  { id: 'play', label: 'Play', icon: 'play', title: 'Play' },
  { id: 'analyze', label: 'Analyze', icon: 'analyze', title: 'Engine Lab' },
  { id: 'openings', label: 'Openings', icon: 'openings', title: 'Opening Lab' },
  { id: 'coaches', label: 'Coaches', icon: 'coaches', title: 'Coaches' },
  { id: 'settings', label: 'Settings', icon: 'settings', title: 'Settings' },
];

function parseHash(): { page: Page; rest: string[] } {
  const raw = window.location.hash.replace(/^#\/?/, '');
  const parts = raw.split('/').filter(Boolean).map((p) => {
    try {
      return decodeURIComponent(p);
    } catch {
      return p;
    }
  });
  const first = parts[0] ?? '';
  const page = (PAGES as readonly string[]).includes(first) ? (first as Page) : 'home';
  return { page, rest: parts.slice(1) };
}

function navigate(path: string) {
  const next = path.startsWith('/') ? path : '/' + path;
  const target = '#' + next;
  if (window.location.hash === target) {
    window.scrollTo({ top: 0, behavior: 'smooth' });
    return;
  }
  window.location.hash = next;
}

function Logo() {
  return (
    <a className="logo" href="#/" aria-label="Rookwise home">
      <span className="logo-mark">
        <img src="/pieces/wN.svg" alt="" draggable={false} />
      </span>
      <span className="logo-text">
        Rookwise
        <small>FREE CHESS COACH</small>
      </span>
    </a>
  );
}

function Shell() {
  const { progress } = useProgress();
  const [{ page, rest }, setRoute] = useState(() => parseHash());
  const [floating, setFloating] = useState<{ id: number; text: string } | null>(null);

  useEffect(() => {
    const onHash = () => setRoute(parseHash());
    window.addEventListener('hashchange', onHash);
    if (!window.location.hash) window.history.replaceState(null, '', '#/');
    return () => window.removeEventListener('hashchange', onHash);
  }, []);

  useEffect(() => {
    window.scrollTo(0, 0);
  }, [page]);

  const nav = useCallback((path: string) => navigate(path), []);
  const coach = COACH_BY_ID[progress.settings.coach];
  const streak = displayStreak(progress);
  const current = NAV.find((n) => n.id === page) ?? NAV[0];

  // Small XP-gain toast when the total changes after the first render.
  useEffect(() => {
    setFloating((prev) => (prev ? null : prev));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [progress.xp]);

  return (
    <div className="app">
      <aside className="sidebar">
        <Logo />
        <nav className="side-nav" aria-label="Main navigation">
          {NAV.map((n) => (
            <a key={n.id} href={`#/${n.id === 'home' ? '' : n.id}`} className={`side-link ${page === n.id ? 'side-link-active' : ''}`} aria-current={page === n.id ? 'page' : undefined}>
              <span className="side-link-icon">
                <Icon name={n.icon} size={19} />
              </span>
              <span>{n.label}</span>
              {n.id === 'play' && <span className="side-link-tag">FREE</span>}
            </a>
          ))}
        </nav>
        <div className="side-bottom">
          <div className="side-unlock">
            <span className="side-unlock-icon">
              <Icon name="unlock" size={17} />
            </span>
            <div>
              <strong>Everything unlocked</strong>
              <span>No premium tier. No locked strength.</span>
            </div>
          </div>
          <a className="side-profile" href="#/settings">
            <CoachAvatar coach={coach} size="sm" />
            <div className="side-profile-text">
              <strong>{progress.name || 'Guest player'}</strong>
              <span>
                {coach.name} · {progress.xp} XP
              </span>
            </div>
            <Icon name="settings" size={16} />
          </a>
        </div>
      </aside>

      <div className="main">
        <header className="topbar">
          <div className="topbar-left">
            <span className="topbar-logo">
              <Logo />
            </span>
            <span className="topbar-title">{current.title}</span>
          </div>
          <div className="topbar-right">
            <button type="button" className="pill pill-button" onClick={() => nav('/coaches')} title="Active coach">
              <CoachAvatar coach={coach} size="xs" />
              <span className="pill-coach-name">{coach.name}</span>
            </button>
            <span className="pill" title="Experience points">
              <Icon name="star" size={15} className="pill-gold" />
              <strong>{progress.xp}</strong>
              <span className="pill-unit">XP</span>
            </span>
            <span className="pill" title="Daily practice streak">
              <Icon name="flame" size={15} className="pill-flame" />
              <strong>{streak}</strong>
              <span className="pill-unit">day{streak === 1 ? '' : 's'}</span>
            </span>
          </div>
        </header>

        <nav className="mobile-nav" aria-label="Main navigation">
          {NAV.map((n) => (
            <a key={n.id} href={`#/${n.id === 'home' ? '' : n.id}`} className={`mobile-link ${page === n.id ? 'mobile-link-active' : ''}`}>
              <Icon name={n.icon} size={16} />
              {n.label}
            </a>
          ))}
        </nav>

        <main className="page" key={page}>
          {page === 'home' && <Home navigate={nav} />}
          {page === 'learn' && <Learn rest={rest} navigate={nav} />}
          {page === 'puzzles' && <Puzzles />}
          {page === 'play' && <Play navigate={nav} />}
          {page === 'analyze' && <Analyze />}
          {page === 'openings' && <Openings />}
          {page === 'coaches' && <Coaches />}
          {page === 'settings' && <Settings />}
        </main>

        <footer className="footer">
          <span>Rookwise — a free chess coach. No paywalls, no accounts, no ads.</span>
          <span className="footer-meta">
            Engine: Stockfish 19 Lite (GPLv3) · Pieces: cburnett by Colin M.L. Burnett (CC BY-SA 3.0, via Lichess) · Fonts: Fraunces &amp; Manrope (OFL)
          </span>
        </footer>
      </div>
    </div>
  );
}

export default function App() {
  return (
    <ProgressProvider>
      <Shell />
    </ProgressProvider>
  );
}
