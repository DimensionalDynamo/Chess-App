import { useEffect, useMemo, useRef, useState } from 'react';
import { Chess } from 'chess.js';
import { Board } from '../components/Board';
import { CoachBubble } from '../components/Coach';
import { Icon } from '../components/Icons';
import { Chip, PageHeader, ProgressBar } from '../components/UI';
import { ALL_LESSONS, COURSES, findLesson } from '../data/courses';
import { fenAtPly, sanLineToUci, START_FEN } from '../lib/chessUtils';
import { playSound } from '../lib/sound';
import { useProgress } from '../lib/storage';
import { useCoachBubble } from '../lib/useCoachBubble';
import type { Course, Lesson } from '../types';

interface Feedback {
  square: string;
  kind: 'good' | 'bad';
  id: number;
}

type Promo = 'q' | 'r' | 'b' | 'n';

/* ------------------------------------------------------------------ */
/* Course browser                                                      */
/* ------------------------------------------------------------------ */

function CourseBrowser({ navigate }: { navigate: (p: string) => void }) {
  const { progress } = useProgress();
  const total = ALL_LESSONS.length;
  const done = progress.completedLessons.length;
  const pct = total ? Math.round((done / total) * 100) : 0;

  return (
    <div className="page-inner">
      <PageHeader
        eyebrow="LEARN"
        title={
          <>
            Real lessons. Real moves. <span className="grad-text">All free.</span>
          </>
        }
        subtitle="Four courses take you from the rules to tactical thinking and winning endgames. Every step is interactive: you move the pieces, answer questions, and your coach reacts. Nothing is locked, so you can jump to any lesson."
      >
        <div className="learn-summary card">
          <div className="learn-summary-top">
            <strong>
              {done} of {total} lessons complete
            </strong>
            <span className="muted small">{pct}%</span>
          </div>
          <ProgressBar value={pct} />
          <div className="muted small">Each lesson takes 4–7 minutes. Your place is saved automatically.</div>
        </div>
      </PageHeader>

      <div className="course-list">
        {COURSES.map((course) => {
          const cDone = course.lessons.filter((l) => progress.completedLessons.includes(l.id)).length;
          return (
            <section className="course-block" key={course.id}>
              <div className="course-head">
                <span className="course-icon course-icon-lg" style={{ background: `${course.color}1f`, color: course.color, borderColor: `${course.color}44` }}>
                  {course.icon}
                </span>
                <div className="course-head-text">
                  <div className="course-title-row">
                    <h2>{course.title}</h2>
                    <Chip color={course.color}>{course.level}</Chip>
                  </div>
                  <div className="course-subtitle" style={{ color: course.color }}>
                    {course.subtitle}
                  </div>
                  <p className="muted">{course.description}</p>
                  <div className="course-progress-row">
                    <ProgressBar value={(cDone / course.lessons.length) * 100} color={course.color} />
                    <span className="small muted">
                      {cDone}/{course.lessons.length}
                    </span>
                  </div>
                </div>
              </div>

              <div className="lesson-grid">
                {course.lessons.map((lesson, i) => {
                  const completed = progress.completedLessons.includes(lesson.id);
                  const saved = progress.lessonSteps[lesson.id] ?? 0;
                  const inProgress = !completed && saved > 0;
                  return (
                    <button
                      type="button"
                      key={lesson.id}
                      className={`lesson-card ${completed ? 'lesson-card-done' : ''}`}
                      style={completed ? { borderColor: `${course.color}55` } : undefined}
                      onClick={() => navigate(`/learn/${course.id}/${lesson.id}`)}
                    >
                      <div className="lesson-card-top">
                        <span
                          className="lesson-index"
                          style={completed ? { background: `${course.color}24`, color: course.color } : undefined}
                        >
                          {completed ? <Icon name="check" size={16} /> : i + 1}
                        </span>
                        <span className="lesson-icon">{lesson.icon}</span>
                        {completed ? (
                          <span className="lesson-status lesson-status-done" style={{ color: course.color }}>
                            Completed
                          </span>
                        ) : inProgress ? (
                          <span className="lesson-status lesson-status-progress">In progress</span>
                        ) : (
                          <span className="lesson-status">New</span>
                        )}
                      </div>
                      <h3>{lesson.title}</h3>
                      <p className="muted small">{lesson.blurb}</p>
                      <div className="lesson-card-foot">
                        <span>
                          <Icon name="clock" size={13} /> {lesson.minutes} min
                        </span>
                        <span>
                          <Icon name="star" size={13} /> +{lesson.xp} XP
                        </span>
                        <span className="lesson-open" style={{ color: course.color }}>
                          {completed ? 'Review' : inProgress ? 'Continue' : 'Start'} <Icon name="arrowRight" size={14} />
                        </span>
                      </div>
                    </button>
                  );
                })}
              </div>
            </section>
          );
        })}
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Lesson player                                                       */
/* ------------------------------------------------------------------ */

function LessonPlayer({
  lesson,
  course,
  navigate,
}: {
  lesson: Lesson;
  course: Course;
  navigate: (p: string) => void;
}) {
  const { progress, setLessonStep, completeLesson } = useProgress();
  const { coach, soundOn, bubble, say, react } = useCoachBubble({ intro: 'lessonStart' });

  const alreadyDone = progress.completedLessons.includes(lesson.id);
  const savedStep = progress.lessonSteps[lesson.id] ?? 0;
  const initialStep = !alreadyDone && savedStep > 0 && savedStep < lesson.steps.length ? savedStep : 0;

  const [stepIdx, setStepIdx] = useState(initialStep);
  const [ply, setPly] = useState(0);
  const [quizState, setQuizState] = useState<'none' | 'correct'>('none');
  const [wrongOpts, setWrongOpts] = useState<number[]>([]);
  const [showHint, setShowHint] = useState(false);
  const [wrongMsg, setWrongMsg] = useState('');
  const [wrongCount, setWrongCount] = useState(0);
  const [feedback, setFeedback] = useState<Feedback | null>(null);
  const [shakeId, setShakeId] = useState(0);
  const [finished, setFinished] = useState(false);
  const [earnedXp, setEarnedXp] = useState(0);

  const solvedKeyRef = useRef('');
  const fbTimer = useRef<number | null>(null);
  const step = lesson.steps[Math.min(stepIdx, lesson.steps.length - 1)];

  const ucis = useMemo(() => (step.kind === 'move' ? sanLineToUci(step.fen, step.line) ?? [] : []), [step]);
  const pos = useMemo(() => (step.kind === 'move' ? fenAtPly(step.fen, step.line, ply) : null), [step, ply]);

  function flash(square: string, kind: 'good' | 'bad') {
    setFeedback({ square, kind, id: Date.now() });
    if (fbTimer.current) window.clearTimeout(fbTimer.current);
    fbTimer.current = window.setTimeout(() => setFeedback(null), 800);
  }

  function resetStepState() {
    setPly(0);
    setQuizState('none');
    setWrongOpts([]);
    setShowHint(false);
    setWrongMsg('');
    setWrongCount(0);
    setFeedback(null);
  }

  // Automatic opponent replies for move steps.
  useEffect(() => {
    if (step.kind !== 'move') return;
    if (ply <= 0 || ply >= step.line.length) return;
    if (ply % 2 === 0) return;
    const t = window.setTimeout(() => {
      setPly((p) => Math.min(step.line.length, p + 1));
      playSound('move', soundOn);
    }, 800);
    return () => window.clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ply, step, stepIdx]);

  // Celebrate when a move step is completed.
  useEffect(() => {
    if (step.kind !== 'move' || ply < step.line.length) return;
    const key = `${lesson.id}:${stepIdx}`;
    if (solvedKeyRef.current === key) return;
    solvedKeyRef.current = key;
    playSound('success', soundOn);
    react('praise');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ply, step, stepIdx]);

  useEffect(
    () => () => {
      if (fbTimer.current) window.clearTimeout(fbTimer.current);
    },
    [],
  );

  const solved = step.kind === 'read' ? true : step.kind === 'quiz' ? quizState === 'correct' : ply >= step.line.length;

  function handleHint() {
    if (step.kind !== 'move' || showHint) return;
    setShowHint(true);
    playSound('click', soundOn);
    say(step.hint);
  }

  function answerQuiz(i: number) {
    if (step.kind !== 'quiz' || quizState === 'correct' || wrongOpts.includes(i)) return;
    if (i === step.answer) {
      setQuizState('correct');
      playSound('success', soundOn);
      react('correct');
    } else {
      setWrongOpts((w) => [...w, i]);
      setShakeId((s) => s + 1);
      playSound('error', soundOn);
      react('wrong');
    }
  }

  function onMove(from: string, to: string, promo?: Promo) {
    if (step.kind !== 'move' || ply >= step.line.length || ply % 2 === 1) return;
    const expected = ucis[ply];
    const played = from + to + (promo ?? '');
    if (expected && played === expected) {
      let mv = null;
      try {
        const chess = new Chess(pos?.fen ?? step.fen);
        mv = chess.move({ from, to, promotion: promo });
      } catch {
        /* the move was legal on the board, so this should not happen */
      }
      setPly((p) => p + 1);
      setShowHint(false);
      setWrongMsg('');
      flash(to, 'good');
      if (mv?.captured) playSound('capture', soundOn);
      else if (mv?.san.includes('+') || mv?.san.includes('#')) playSound('check', soundOn);
      else playSound('move', soundOn);
    } else {
      const count = wrongCount + 1;
      setWrongCount(count);
      setShakeId((s) => s + 1);
      flash(to, 'bad');
      playSound('error', soundOn);
      if (count >= 2) {
        setShowHint(true);
        setWrongMsg(`Not quite. ${step.hint}`);
        say(`Not quite. ${step.hint}`);
      } else {
        setWrongMsg('Not quite. Try again, or ask for a hint.');
        react('wrong');
      }
    }
  }

  function goNext() {
    if (!solved) return;
    if (stepIdx + 1 >= lesson.steps.length) {
      const wasDone = progress.completedLessons.includes(lesson.id);
      setEarnedXp(wasDone ? 0 : lesson.xp);
      completeLesson(lesson.id, lesson.xp);
      setFinished(true);
      playSound('win', soundOn);
      react('lessonDone');
      return;
    }
    const next = stepIdx + 1;
    setLessonStep(lesson.id, next);
    setStepIdx(next);
    resetStepState();
  }

  function restartLesson() {
    setFinished(false);
    setStepIdx(0);
    resetStepState();
    say('Let us go through it again. Take your time.');
  }

  if (finished) {
    const idxInCourse = course.lessons.findIndex((l) => l.id === lesson.id);
    const nextInCourse = course.lessons[idxInCourse + 1];
    const courseIdx = COURSES.findIndex((c) => c.id === course.id);
    const nextCourse = COURSES[courseIdx + 1];
    const nextEntry = nextInCourse
      ? { course, lesson: nextInCourse }
      : nextCourse
        ? { course: nextCourse, lesson: nextCourse.lessons[0] }
        : null;

    return (
      <div className="page-inner lesson-finished">
        <div className="finish-card card">
          <div className="finish-burst" aria-hidden="true">
            <span />
            <span />
            <span />
            <span />
            <span />
            <span />
          </div>
          <div className="finish-badge" style={{ background: `${course.color}22`, color: course.color, borderColor: `${course.color}55` }}>
            <Icon name="check" size={30} />
          </div>
          <div className="eyebrow" style={{ color: course.color }}>
            {course.title.toUpperCase()} · LESSON COMPLETE
          </div>
          <h1 className="finish-title">{lesson.title}</h1>
          <p className="finish-sub">{lesson.blurb}</p>
          <div className="finish-stats">
            <div>
              <strong>+{earnedXp}</strong>
              <span>XP earned</span>
            </div>
            <div>
              <strong>{lesson.steps.length}</strong>
              <span>steps completed</span>
            </div>
            <div>
              <strong>{progress.completedLessons.length}</strong>
              <span>lessons done in total</span>
            </div>
          </div>
          <div className="finish-actions">
            {nextEntry && (
              <button type="button" className="btn btn-primary btn-lg" onClick={() => navigate(`/learn/${nextEntry.course.id}/${nextEntry.lesson.id}`)}>
                Next: {nextEntry.lesson.title} <Icon name="arrowRight" size={17} />
              </button>
            )}
            <button type="button" className="btn btn-soft" onClick={() => navigate('/learn')}>
              All courses
            </button>
            <button type="button" className="btn btn-ghost" onClick={() => navigate('/play')}>
              <Icon name="play" size={15} /> Play a game
            </button>
            <button type="button" className="btn btn-ghost" onClick={restartLesson}>
              <Icon name="refresh" size={15} /> Review lesson
            </button>
          </div>
        </div>
        <div className="finish-coach">
          <CoachBubble coach={coach} text={bubble.text} />
        </div>
      </div>
    );
  }

  const boardFen = step.kind === 'move' && pos ? pos.fen : step.fen ?? START_FEN;
  const interactive = step.kind === 'move' && ply < step.line.length && ply % 2 === 0;
  const hintProp =
    showHint && step.kind === 'move' && ply % 2 === 0 && ply < step.line.length && ucis[ply]
      ? { from: ucis[ply].slice(0, 2), to: ucis[ply].slice(2, 4) }
      : null;

  const stepLabel = step.kind === 'read' ? 'Lesson' : step.kind === 'quiz' ? 'Quick check' : 'Your move';
  const stepTitle =
    step.kind === 'read' ? step.title ?? `Step ${stepIdx + 1}` : step.kind === 'quiz' ? 'Think it through' : ply % 2 === 1 && !solved ? 'Opponent replies…' : 'Find the move';

  return (
    <div className="page-inner lesson-player">
      <div className="lesson-topbar">
        <button type="button" className="btn btn-ghost btn-small" onClick={() => navigate('/learn')}>
          <Icon name="chevronLeft" size={16} /> All courses
        </button>
        <div className="lesson-crumb">
          <span style={{ color: course.color }}>{course.title}</span>
          <span className="lesson-crumb-sep">/</span>
          <span>{lesson.title}</span>
        </div>
        <div className="step-dots" aria-label={`Step ${stepIdx + 1} of ${lesson.steps.length}`}>
          {lesson.steps.map((_, i) => (
            <span key={i} className={`step-dot ${i < stepIdx ? 'step-dot-done' : ''} ${i === stepIdx ? 'step-dot-current' : ''}`} />
          ))}
        </div>
      </div>

      <div className="lesson-grid-layout">
        <div className="lesson-board-col">
          <div className="board-frame" data-theme={progress.settings.theme}>
            <Board
              fen={boardFen}
              orientation="white"
              interactive={interactive}
              lastMove={step.kind === 'move' && pos ? pos.last : null}
              hint={hintProp}
              arrows={step.kind === 'move' ? undefined : step.arrows}
              highlight={step.highlight}
              feedback={feedback}
              shakeId={shakeId}
              onMove={onMove}
            />
          </div>
          <div className="lesson-under-board">
            <Chip color={course.color}>{stepLabel}</Chip>
            {step.kind === 'move' && !solved && (
              <span className="muted small">{ply % 2 === 1 ? 'Watch your opponent’s reply.' : 'Click a piece, then a highlighted square.'}</span>
            )}
            {step.kind === 'read' && step.fen && <span className="muted small">Study the position, then continue.</span>}
            {step.kind === 'quiz' && quizState !== 'correct' && <span className="muted small">Choose the best answer.</span>}
          </div>
        </div>

        <aside className="lesson-side">
          <div className="card lesson-panel">
            <div className="lesson-step-meta">
              <span className="eyebrow">
                STEP {stepIdx + 1} OF {lesson.steps.length}
              </span>
              <Chip color={course.color}>+{lesson.xp} XP on completion</Chip>
            </div>
            <h2 className="lesson-step-title">{stepTitle}</h2>
            <p className="lesson-step-text">{step.text}</p>

            {step.kind === 'quiz' && (
              <div className="quiz-options">
                {step.options.map((opt, i) => {
                  const isWrong = wrongOpts.includes(i);
                  const isRight = quizState === 'correct' && i === step.answer;
                  return (
                    <button
                      key={i}
                      type="button"
                      className={`quiz-option ${isWrong ? 'quiz-option-wrong' : ''} ${isRight ? 'quiz-option-right' : ''}`}
                      disabled={isWrong || quizState === 'correct'}
                      onClick={() => answerQuiz(i)}
                    >
                      <span className="quiz-letter">{String.fromCharCode(65 + i)}</span>
                      <span className="quiz-option-text">{opt}</span>
                      {isRight && <Icon name="check" size={16} />}
                      {isWrong && <Icon name="x" size={16} />}
                    </button>
                  );
                })}
              </div>
            )}

            {step.kind === 'quiz' && quizState === 'correct' && (
              <div className="explain-box">
                <strong>
                  <Icon name="check" size={15} /> Correct!
                </strong>
                <p>{step.explain}</p>
              </div>
            )}

            {step.kind === 'read' && step.tip && (
              <div className="tip-box">
                <Icon name="bulb" size={17} />
                <p>{step.tip}</p>
              </div>
            )}

            {step.kind === 'move' && wrongMsg && !solved && (
              <div className="error-note" role="alert">
                <Icon name="info" size={15} /> {wrongMsg}
              </div>
            )}

            {step.kind === 'move' && solved && (
              <div className="explain-box">
                <strong>
                  <Icon name="check" size={15} /> Well played!
                </strong>
                <p>{step.explain}</p>
              </div>
            )}

            <div className="lesson-actions">
              {step.kind === 'move' && !solved && (
                <button type="button" className="btn btn-soft" onClick={handleHint} disabled={showHint || ply % 2 === 1}>
                  <Icon name="bulb" size={16} /> {showHint ? 'Hint shown' : 'Need a hint?'}
                </button>
              )}
              {step.kind === 'quiz' && !solved && wrongOpts.length > 0 && (
                <span className="muted small">Not quite. Read the explanation after the right answer. Try another option.</span>
              )}
              {solved && (
                <button type="button" className="btn btn-primary" onClick={goNext}>
                  {stepIdx + 1 >= lesson.steps.length ? 'Finish lesson' : 'Next step'} <Icon name="arrowRight" size={16} />
                </button>
              )}
              {step.kind === 'move' && !solved && wrongCount > 0 && <span className="muted small lesson-tries">Missed tries: {wrongCount}</span>}
            </div>
          </div>

          {progress.settings.showCoach && <CoachBubble coach={coach} text={bubble.text} />}
        </aside>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */

export default function Learn({ rest, navigate }: { rest: string[]; navigate: (p: string) => void }) {
  const found = rest[1] ? findLesson(rest[1]) : undefined;
  if (found) {
    return <LessonPlayer key={found.lesson.id} lesson={found.lesson} course={found.course} navigate={navigate} />;
  }
  return <CourseBrowser navigate={navigate} />;
}
