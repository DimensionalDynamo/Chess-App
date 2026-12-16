import { useMemo } from 'react';
import { Board } from '../components/Board';
import { CoachAvatar } from '../components/Coach';
import { Icon } from '../components/Icons';
import { Chip, ProgressBar } from '../components/UI';
import { ALL_LESSONS, COURSES } from '../data/courses';
import { COACH_BY_ID } from '../data/coaches';
import { PUZZLES, PUZZLE_THEMES, dailyPuzzle } from '../data/puzzles';
import { displayStreak, useProgress } from '../lib/storage';
import { useCoachBubble } from '../lib/useCoachBubble';
import type { CoachId, Course } from '../types';

const HERO_FEN = 'r1bqk2r/pppp1ppp/2n2n2/2b1p3/2B1P3/5N2/PPPP1PPP/RNBQ1RK1 b kq - 5 5';

const FEATURES: { icon: string; title: string; text: string; color: string }[] = [
  {
    icon: 'analyze',
    title: 'Full-strength engine',
    text: 'Stockfish 19 Lite runs in your browser. Play it, analyse with it and switch on Full Power. No “Pro” engine, no limits.',
    color: '#f2b84b',
  },
  {
    icon: 'coaches',
    title: 'Six coaches, six voices',
    text: 'Sage, Blaze, Vera, Knox, Pip and Mira each have their own style, lines and voice. Every coach is unlocked.',
    color: '#46d3b0',
  },
  {
    icon: 'learn',
    title: 'Interactive lessons',
    text: '17 guided lessons with 91 steps. You do not just read — you move the pieces and answer questions while your coach reacts.',
    color: '#7aa7ff',
  },
  {
    icon: 'target',
    title: 'Tactics trainer',
    text: 'Mates, forks, pins and skewers. Solve puzzles by theme, keep your streak alive and build pattern recognition.',
    color: '#ff8a3d',
  },
  {
    icon: 'openings',
    title: 'Opening lab',
    text: 'Step through six classic openings move by move. See the ideas, the key squares and the plans for both sides.',
    color: '#f39ac0',
  },
  {
    icon: 'unlock',
    title: 'Free, open and private',
    text: 'No account, no ads, no subscription. Your progress stays in this browser. Every feature is free, forever.',
    color: '#a78bfa',
  },
];

function StatTile({ icon, value, label, color }: { icon: string; value: string; label: string; color: string }) {
  return (
    <div className="stat-tile">
      <span className="stat-icon" style={{ color, background: `${color}1c` }}>
        <Icon name={icon} size={20} />
      </span>
      <div>
        <div className="stat-value">{value}</div>
        <div className="stat-label">{label}</div>
      </div>
    </div>
  );
}

export default function Home({ navigate }: { navigate: (path: string) => void }) {
  const { progress } = useProgress();
  const { coach, bubble } = useCoachBubble({ intro: 'hello' });
  const streak = displayStreak(progress);
  const totalLessons = ALL_LESSONS.length;

  const next = useMemo(() => {
    return (
      ALL_LESSONS.find((x) => !progress.completedLessons.includes(x.lesson.id) && (progress.lessonSteps[x.lesson.id] ?? 0) > 0) ??
      ALL_LESSONS.find((x) => !progress.completedLessons.includes(x.lesson.id)) ??
      ALL_LESSONS[0]
    );
  }, [progress.completedLessons, progress.lessonSteps]);

  const daily = useMemo(() => dailyPuzzle(), []);
  const dailyTheme = PUZZLE_THEMES.find((t) => t.id === daily.theme);
  const tip = useMemo(() => coach.lines.greeting[Math.floor(Math.random() * coach.lines.greeting.length)], [coach.id]);
  const hour = new Date().getHours();
  const greeting = hour < 12 ? 'Good morning' : hour < 18 ? 'Good afternoon' : 'Good evening';
  const allDone = progress.completedLessons.length >= totalLessons;
  const doneInCourse = (c: Course) => c.lessons.filter((l) => progress.completedLessons.includes(l.id)).length;

  return (
    <div className="home">
      <section className="hero">
        <div className="hero-copy">
          <div className="eyebrow">
            <span className="pulse-dot" /> FREE CHESS COACH · NOTHING LOCKED
          </div>
          <h1 className="hero-title">
            Learn chess. Play anyone.
            <br />
            <span className="grad-text">Nothing locked.</span>
          </h1>
          <p className="hero-sub">
            {progress.name ? `${greeting}, ${progress.name}. ` : ''}A complete chess coach with interactive lessons, tactics, six coaches with voices and a
            full-strength engine. Every “premium” feature is open to you, free.
          </p>
          <div className="hero-cta">
            <button type="button" className="btn btn-primary btn-lg" onClick={() => navigate(`/learn/${next.course.id}/${next.lesson.id}`)}>
              <Icon name={allDone ? 'refresh' : 'playSmall'} size={18} />
              {allDone ? 'Review a lesson' : progress.lessonSteps[next.lesson.id] ? 'Continue learning' : 'Start learning'}
            </button>
            <button type="button" className="btn btn-ghost btn-lg" onClick={() => navigate('/play')}>
              <Icon name="play" size={16} />
              Play a game
            </button>
          </div>
          <div className="hero-trust">
            <span>
              <Icon name="check" size={14} /> Full-strength engine
            </span>
            <span>
              <Icon name="check" size={14} /> 6 coaches &amp; voices
            </span>
            <span>
              <Icon name="check" size={14} /> {totalLessons} lessons
            </span>
            <span>
              <Icon name="check" size={14} /> {PUZZLES.length} puzzles
            </span>
          </div>
        </div>

        <div className="hero-visual" aria-hidden="true">
          <div className="hero-glow" />
          <div className="hero-board">
            <Board fen={HERO_FEN} interactive={false} lastMove={{ from: 'e1', to: 'g1' }} className="board-hero" />
          </div>
          <div className="float-card float-card-top">
            <div className="float-avatars">
              {(['sage', 'blaze', 'vera', 'knox', 'pip', 'mira'] as const).map((id) => (
                <CoachAvatarMini key={id} id={id} />
              ))}
            </div>
            <div>
              <strong>6 coaches unlocked</strong>
              <span>6 voices. 0 paywalls.</span>
            </div>
          </div>
          <div className="float-card float-card-bottom">
            <div className="float-engine-head">
              <span className="float-live" />
              <strong>Stockfish 19 · Full Power</strong>
            </div>
            <div className="float-eval">
              <span className="float-eval-bar">
                <i style={{ width: '62%' }} />
              </span>
              <span>No limits</span>
            </div>
          </div>
        </div>
      </section>

      <section className="stat-strip">
        <StatTile icon="star" value={progress.xp.toLocaleString()} label="Experience points" color="#f2b84b" />
        <StatTile icon="flame" value={`${streak} day${streak === 1 ? '' : 's'}`} label="Practice streak" color="#ff8a3d" />
        <StatTile icon="learn" value={`${progress.completedLessons.length} / ${totalLessons}`} label="Lessons completed" color="#46d3b0" />
        <StatTile icon="target" value={`${progress.solvedPuzzles.length} / ${PUZZLES.length}`} label="Puzzles solved" color="#a78bfa" />
      </section>

      <section className="home-grid">
        <article className="card continue-card">
          <div className="card-eyebrow">YOUR PATH</div>
          <div className="continue-head">
            <span className="course-icon" style={{ background: `${next.course.color}1f`, color: next.course.color }}>
              {next.course.icon}
            </span>
            <div>
              <div className="muted small">{next.course.title}</div>
              <h2 className="card-title">{allDone ? 'All lessons complete!' : next.lesson.title}</h2>
            </div>
          </div>
          <p className="muted">{allDone ? 'You finished every lesson. Replay any of them or test your skills in Play and Puzzles.' : next.lesson.blurb}</p>
          <div className="continue-meta">
            <Chip>
              <Icon name="clock" size={13} /> {next.lesson.minutes} min
            </Chip>
            <Chip color="#f2b84b">+{next.lesson.xp} XP</Chip>
            <Chip color={next.course.color}>{next.course.level}</Chip>
          </div>
          <button type="button" className="btn btn-primary" onClick={() => navigate(`/learn/${next.course.id}/${next.lesson.id}`)}>
            {allDone ? 'Review lesson' : 'Open lesson'} <Icon name="arrowRight" size={16} />
          </button>
          <div className="continue-progress">
            <div className="continue-progress-row">
              <span className="muted small">Course progress</span>
              <span className="small">
                {doneInCourse(next.course)} / {next.course.lessons.length} lessons
              </span>
            </div>
            <ProgressBar value={(doneInCourse(next.course) / next.course.lessons.length) * 100} color={next.course.color} />
          </div>
        </article>

        <article className="card daily-card">
          <div className="card-eyebrow">PUZZLE OF THE DAY</div>
          <div className="daily-body">
            <div className="daily-board">
              <Board fen={daily.fen} interactive={false} />
            </div>
            <div className="daily-text">
              <h2 className="card-title">{daily.title}</h2>
              <div className="muted small">
                {dailyTheme?.icon} {dailyTheme?.label} · rating {daily.rating}
              </div>
              <p className="muted">{daily.task}</p>
              <button type="button" className="btn btn-soft" onClick={() => navigate('/puzzles')}>
                Solve it <Icon name="arrowRight" size={15} />
              </button>
            </div>
          </div>
        </article>

        <article className="card tip-card">
          <div className="card-eyebrow">TODAY’S COACH</div>
          <div className="tip-coach">
            <CoachAvatar coach={coach} size="lg" glow />
            <div>
              <div className="tip-name" style={{ color: coach.color }}>
                {coach.name}
              </div>
              <div className="muted small">{coach.role}</div>
            </div>
          </div>
          <p className="tip-quote" key={bubble.id}>
            “{tip}”
          </p>
          <div className="tip-actions">
            <button type="button" className="btn btn-soft" onClick={() => navigate('/coaches')}>
              Meet the coaches
            </button>
            <button type="button" className="btn btn-ghost" onClick={() => navigate('/settings')}>
              Change coach
            </button>
          </div>
        </article>
      </section>

      <section className="home-section">
        <div className="section-head">
          <div>
            <div className="eyebrow">EVERYTHING INCLUDED</div>
            <h2 className="section-title">The full coach. None of the paywall.</h2>
          </div>
          <p className="section-sub">Other chess apps hide strength, coaches and lessons behind a subscription. Rookwise does not. Here is what you get on day one.</p>
        </div>
        <div className="feature-grid">
          {FEATURES.map((f) => (
            <article className="feature-card" key={f.title}>
              <span className="feature-icon" style={{ color: f.color, background: `${f.color}18`, borderColor: `${f.color}33` }}>
                <Icon name={f.icon} size={22} />
              </span>
              <h3>{f.title}</h3>
              <p>{f.text}</p>
            </article>
          ))}
        </div>
      </section>

      <section className="promise-banner">
        <div className="promise-icon">
          <Icon name="unlock" size={26} />
        </div>
        <div className="promise-text">
          <h2>Our promise: no premium tier. Ever.</h2>
          <p>
            Every lesson, every coach and voice, every puzzle, opening, game analysis and the strongest engine level are free. There is no account to create and no
            card to enter. Your progress is saved on this device only.
          </p>
        </div>
        <div className="promise-stats">
          <div>
            <strong>0</strong>
            <span>paywalls</span>
          </div>
          <div>
            <strong>{COURSES.length}</strong>
            <span>courses</span>
          </div>
          <div>
            <strong>∞</strong>
            <span>games</span>
          </div>
        </div>
      </section>
    </div>
  );
}

function CoachAvatarMini({ id }: { id: CoachId }) {
  return <CoachAvatar coach={COACH_BY_ID[id]} size="xs" />;
}
