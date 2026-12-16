/**
 * Validates all lesson, puzzle and opening content with chess.js.
 * Run: npm run validate
 */
import { Chess } from 'chess.js';
import { COURSES } from '../src/data/courses.ts';
import { PUZZLES } from '../src/data/puzzles.ts';
import { OPENINGS } from '../src/data/openings.ts';

const START = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';
const errors = [];
const warnings = [];
let checks = 0;
let lessonSteps = 0;
let moveSteps = 0;

function fail(msg) {
  errors.push(msg);
}

function checkFen(fen, where) {
  if (fen === undefined) return;
  checks++;
  try {
    new Chess(fen);
  } catch (e) {
    fail(`${where}: invalid FEN "${fen}" (${e.message})`);
  }
}

function replayLine(fen, line, where) {
  const chess = new Chess(fen);
  const ucis = [];
  for (let i = 0; i < line.length; i++) {
    let mv;
    try {
      mv = chess.move(line[i]);
    } catch (e) {
      fail(`${where}: illegal SAN "${line[i]}" at ply ${i + 1} (${e.message}) — FEN ${fen}`);
      return null;
    }
    if (!mv) {
      fail(`${where}: move "${line[i]}" rejected at ply ${i + 1}`);
      return null;
    }
    if (i % 2 === 0) ucis.push(mv.from + mv.to + (mv.promotion || ''));
  }
  return { chess, ucis };
}

// ---------- Lessons ----------
for (const course of COURSES) {
  if (!course.lessons.length) fail(`course ${course.id} has no lessons`);
  for (const lesson of course.lessons) {
    const where = `lesson ${course.id}/${lesson.id} "${lesson.title}"`;
    if (!lesson.steps.length) fail(`${where} has no steps`);
    lesson.steps.forEach((step, idx) => {
      lessonSteps++;
      const sw = `${where} step ${idx + 1} (${step.kind})`;
      checkFen(step.fen, sw);
      if (step.kind === 'quiz') {
        if (!Array.isArray(step.options) || step.options.length < 2) fail(`${sw}: quiz needs 2+ options`);
        if (!(step.answer >= 0 && step.answer < step.options.length)) fail(`${sw}: answer index out of range`);
        if (!step.explain) fail(`${sw}: quiz needs an explanation`);
      }
      if (step.kind === 'move') {
        moveSteps++;
        if (!step.fen) fail(`${sw}: move step needs a FEN`);
        if (!step.line || !step.line.length) fail(`${sw}: move step needs a line`);
        if (!step.hint || !step.explain) fail(`${sw}: move step needs hint and explain`);
        if (step.fen && step.line) {
          const res = replayLine(step.fen, step.line, sw);
          if (res) {
            // Replay from the data FEN must be legal; if step text implies colours check side to move.
            const firstTurn = new Chess(step.fen).turn();
            if (firstTurn !== 'w' && firstTurn !== 'b') fail(`${sw}: odd side to move`);
          }
        }
        for (const sq of step.highlight || []) if (!/^[a-h][1-8]$/.test(sq)) fail(`${sw}: bad highlight square ${sq}`);
      }
      for (const sq of step.highlight || []) if (!/^[a-h][1-8]$/.test(sq)) fail(`${sw}: bad highlight square ${sq}`);
      for (const arrow of step.arrows || []) {
        if (!Array.isArray(arrow) || arrow.length !== 2 || !arrow.every((s) => /^[a-h][1-8]$/.test(s))) fail(`${sw}: bad arrow ${JSON.stringify(arrow)}`);
      }
    });
  }
}

// ---------- Puzzles ----------
for (const p of PUZZLES) {
  const where = `puzzle ${p.id} "${p.title}"`;
  checkFen(p.fen, where);
  if (!p.moves.length) fail(`${where}: no moves`);
  if (!p.hint || !p.explanation || !p.task) fail(`${where}: missing hint/explanation/task`);
  const res = replayLine(p.fen, p.moves, where);
  if (res) {
    const { chess } = res;
    const mateThemes = p.theme === 'mate1' || p.theme === 'mate2';
    const lastIsMate = p.explanation.includes('#') || /mate/i.test(p.task);
    if (mateThemes && !chess.isCheckmate()) fail(`${where}: expected final move to be checkmate (moves ${p.moves.join(' ')})`);
    if (mateThemes && !/mate/i.test(p.task)) fail(`${where}: mate puzzle task should mention mate`);
    if (!mateThemes && chess.isCheckmate() && !/mate/i.test(p.task)) warnings.push(`${where}: line ends in checkmate, but theme is ${p.theme}`);
    // mate in 1 uniqueness
    if (p.theme === 'mate1') {
      const c2 = new Chess(p.fen);
      let mates = 0;
      for (const mv of c2.moves({ verbose: true })) {
        c2.move(mv);
        if (c2.isCheckmate()) mates++;
        c2.undo();
      }
      if (mates !== 1) warnings.push(`${where}: ${mates} different mate-in-1 moves exist (expected 1)`);
    }
    if (p.theme === 'mate2') {
      if (p.moves.length !== 3) fail(`${where}: mate-in-2 should have 3 plies (user, reply, mate)`);
    }
  }
}

// ---------- Openings ----------
for (const o of OPENINGS) {
  const where = `opening ${o.id} "${o.name}"`;
  const res = replayLine(START, o.moves, where);
  if (!res) continue;
  if (!o.ideas?.length) fail(`${where}: add ideas`);
  if (!o.summary) fail(`${where}: add summary`);
  for (const sq of o.keySquares || []) if (!/^[a-h][1-8]$/.test(sq)) fail(`${where}: bad key square ${sq}`);
}

const lessonCount = COURSES.reduce((n, c) => n + c.lessons.length, 0);

console.log(`Checked ${COURSES.length} courses, ${lessonCount} lessons, ${lessonSteps} lesson steps (${moveSteps} move steps), ${PUZZLES.length} puzzles, ${OPENINGS.length} openings; ${checks} FENs validated.`);
if (warnings.length) {
  console.log(`\nWarnings (${warnings.length}):`);
  for (const w of warnings) console.log('  ! ' + w);
}
if (errors.length) {
  console.error(`\nErrors (${errors.length}):`);
  for (const e of errors) console.error('  x ' + e);
  process.exit(1);
}
console.log('All content is legal and consistent.');
