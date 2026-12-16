# Rookwise — Free Chess Coach

Rookwise is an original, free chess learning website. It gives you the complete package with **no premium tier**:
interactive lessons, a tactics trainer, games against a full-strength engine, position analysis, an opening lab and
six coaches with voices. No account, no ads, no subscription. Progress is saved only in your browser.

**Live version:** https://rookwise-oodfxy-preview.freebuff.site

> Rookwise is not affiliated with, copied from, or endorsed by Dr. Wolf or any other chess app. It was built from
> scratch as a free alternative. All lessons, puzzles, coach characters and coach lines are original to this project.
> No voice recordings, lesson text, artwork or code from any other app are used.

## What is inside

| Area | What you get |
| --- | --- |
| **Learn** | 4 courses, 17 lessons, 91 interactive steps. Read, quiz and "play the move" steps with live coach reactions. Lessons can be replayed; all are unlocked. |
| **Puzzles** | 12 checked tactics puzzles across mate-in-1, mate-in-2, win-material and endgame themes, with hints, forced replies and explanations. |
| **Play** | Play any of the 6 coaches at 9 strengths: Pawn (400), Knight (700), Bishop (1000), Rook (1300), Queen (1600), King (1900), Master (2200), Grandmaster (2500) and **Full Power** (no limits). Hints, undo, evaluation bar, coach comments, move grading, captured pieces, PGN export and result summary. |
| **Analyze (Engine Lab)** | Paste any FEN, pick a depth and get the evaluation, best move, main line and up to three candidate moves. |
| **Openings** | 6 classic openings with animated main lines, key ideas, key squares and clickable move lists. |
| **Coaches** | Sage, Blaze, Vera, Knox, Pip and Mira. Each has a role, teaching style, line bank (praise, hints, blunders, game results, etc.), voice pitch/rate and preferred browser voice. |
| **Settings** | Name, voice, sound, coach comments, evaluation bar, board coordinates, four board themes and progress reset. |

## Engine

- **Stockfish 19 Lite** compiled to WebAssembly (single-threaded, `public/engine/stockfish-19-lite-single.js` + `.wasm`),
  running in a Web Worker. Strength levels use skill level, limited depth and occasional random moves (lowest levels), or
  Stockfish's `UCI_LimitStrength` / `UCI_Elo` (1600–2500). **Full Power** removes every limit.
- A small built-in alpha-beta engine (`src/lib/simpleEngine.ts`) is used automatically if the worker/WASM cannot start,
  so Play, Puzzles and Analyze still work.
- Stockfish is GPLv3. License text: `public/licenses/Stockfish-Copying.txt`. Source: https://github.com/nmrugg/stockfish.js

## Coaches and voices

Voices use the browser's built-in Web Speech API (`speechSynthesis`). Each coach has a different pitch, rate and a list of
preferred English voices. Nothing is downloaded for speech, and every spoken line is also shown as a caption. If your
browser has no speech voices (some Linux browsers), captions still work.

## Content correctness

All lesson FENs, move lines, puzzle solutions and opening lines are checked by `scripts/validate.mjs` (chess.js):

```bash
npm run validate
```

The puzzles were also checked with Stockfish in Node: for every puzzle the engine's best move matched the intended
solution, and all mate puzzles end in checkmate.

## Run locally

```bash
npm install
npm run dev        # http://localhost:3000
npm run build      # type-check + production build into dist/
npm run preview    # serve dist/ on port 3000
npm run validate   # check every lesson / puzzle / opening
```

The site is a static single-page app (React + Vite + TypeScript). Serve `dist/` over HTTP(S) — the engine worker and
WASM need HTTP(S), so opening `dist/index.html` via `file://` will not load the engine (the built-in backup engine is
used in that case).

## Deploy

`dist/` is fully static. Deploy it to any static host (Cloudflare Pages, Netlify, GitHub Pages, an S3 bucket...).
`worker.js` is the Cloudflare Worker entry used for Sites: it serves `dist/` through `env.ASSETS`.

## Project layout

```
index.html
public/
  engine/            Stockfish 19 Lite WASM + loader
  pieces/            cburnett piece SVGs
  licenses/          Stockfish GPL text
  favicon.svg
src/
  App.tsx            shell, sidebar, mobile nav, hash router
  main.tsx           entry + fonts
  styles.css         full design system (dark premium theme, responsive)
  types.ts
  components/        Board, CoachAvatar/CoachBubble, EvalBar, Icons, UI
  data/
    coaches.ts       six coaches + line banks + voice settings
    courses.ts       four courses, 17 lessons, 91 steps
    puzzles.ts       12 puzzles
    openings.ts      6 openings
  lib/
    engine.ts        Stockfish worker wrapper, levels, eval helpers
    simpleEngine.ts  built-in fallback engine
    storage.tsx      progress/settings context + localStorage
    speech.ts        Web Speech API + move-to-speech text
    sound.ts         synthesised sound effects (Web Audio)
    chessUtils.ts    FEN/SAN/UCI helpers, speech text
    useCoachBubble.ts coach bubble + speech hook
  pages/             Home, Learn, Puzzles, Play, Analyze, Openings, Coaches, Settings
scripts/validate.mjs content checker
worker.js            Cloudflare Worker entry for static hosting
```

## Licences and credits

- **Engine:** Stockfish 19 Lite WASM (GPLv3), packaged by stockfish.js — https://github.com/nmrugg/stockfish.js
- **Piece set:** "cburnett" by Colin M.L. Burnett, CC BY-SA 3.0, taken from the Lichess project
  (https://github.com/lichess-org/lila/tree/master/public/piece/cburnett)
- **Fonts:** Fraunces and Manrope, SIL Open Font License, bundled via `@fontsource-variable/*`
- **Libraries:** React, chess.js, Vite

## Known limits

- Speech quality depends on the voices installed in your browser/OS.
- No online multiplayer, accounts or cloud sync. Progress lives in this browser's local storage.
- The Stockfish Lite build is weaker than the full desktop engine, but it is far above any human level for practical play.
- Coach move grading during Play uses a fast depth-8 evaluation, so it is an estimate, not a full game review.
