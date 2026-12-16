import type { Puzzle, PuzzleTheme } from '../types';

export const PUZZLE_THEMES: { id: PuzzleTheme | 'all'; label: string; icon: string }[] = [
  { id: 'all', label: 'All puzzles', icon: '✦' },
  { id: 'mate1', label: 'Mate in 1', icon: '♔' },
  { id: 'mate2', label: 'Mate in 2', icon: '♕' },
  { id: 'material', label: 'Win material', icon: '⚔' },
  { id: 'endgame', label: 'Endgames', icon: '♙' },
];

export const PUZZLES: Puzzle[] = [
  {
    id: 'p1',
    title: 'Back-Rank Blitz',
    theme: 'mate1',
    fen: '6k1/5ppp/8/8/8/8/5PPP/R5K1 w - - 0 1',
    moves: ['Ra8#'],
    task: 'White to play. Mate in one.',
    hint: 'The a-file is wide open. Slide the rook to the eighth rank.',
    explanation: 'Ra8#! The rook controls the whole eighth rank while Black’s own pawns block every escape square.',
    rating: 600,
  },
  {
    id: 'p2',
    title: 'Scholar’s Strike',
    theme: 'mate1',
    fen: 'r1bqkbnr/pppp1ppp/2n5/4p3/2B1P3/5Q2/PPPP1PPP/RNB1K1NR w KQkq - 4 4',
    moves: ['Qxf7#'],
    task: 'White to play. Mate in one.',
    hint: 'Your bishop on c4 is aiming at f7. So is your queen.',
    explanation: 'Qxf7#! The queen takes the pawn, protected by the bishop on c4. The black king cannot take her and has no escape.',
    rating: 650,
  },
  {
    id: 'p3',
    title: 'Pinned to the King',
    theme: 'material',
    fen: '4k3/p4ppp/2n5/1B6/8/8/5PPP/6K1 w - - 0 1',
    moves: ['Bxc6+'],
    task: 'White to play. Win material.',
    hint: 'The knight on c6 cannot run away. It is shielding the king from your bishop.',
    explanation: 'Bxc6+ wins a whole knight. The knight was pinned to the king, so it could not move. Capture pinned pieces!',
    rating: 700,
  },
  {
    id: 'p4',
    title: 'Royal Fork',
    theme: 'material',
    fen: 'r3k3/p5pp/8/1N1P4/8/8/8/6KR w - - 0 1',
    moves: ['Nc7+', 'Kd7', 'Nxa8'],
    task: 'White to play. Win material.',
    hint: 'Jump the knight from b5 to c7. Look for a square that attacks two things.',
    explanation: 'Nc7+ forks the king on e8 and the rook on a8. Black must answer the check, and then Nxa8 wins a whole rook. Your pawn on d5 guards the c6 escape square, so the knight is safe.',
    rating: 800,
  },
  {
    id: 'p5',
    title: 'Long-Distance Queen',
    theme: 'endgame',
    fen: 'k7/8/1K6/8/8/8/7Q/8 w - - 0 1',
    moves: ['Qh8#'],
    task: 'White to play. Mate in one.',
    hint: 'Slide the queen all the way up to h8. Your king on b6 guards a7 and b7.',
    explanation: 'Qh8#! The queen covers the whole eighth rank from a distance while your king takes away a7 and b7. Queen and king working as a team.',
    rating: 750,
  },
  {
    id: 'p6',
    title: 'Smothered Crown',
    theme: 'mate1',
    fen: '6rk/6pp/8/6N1/8/8/8/6QK w - - 0 1',
    moves: ['Nf7#'],
    task: 'White to play. Mate in one.',
    hint: 'The black king is buried by his own rook and pawns. Let the knight deliver the blow.',
    explanation: 'Nf7#! The knight checks the king on h8. The rook on g8 and pawns on g7 and h7 block every escape square.',
    rating: 900,
  },
  {
    id: 'p7',
    title: 'Queen’s Corridor',
    theme: 'mate1',
    fen: '7k/8/6K1/8/8/8/8/5Q2 w - - 0 1',
    moves: ['Qf8#'],
    task: 'White to play. Mate in one.',
    hint: 'Slide the queen up the f-file to the eighth rank.',
    explanation: 'Qf8#! The queen covers g8 along the eighth rank, and your king on g6 guards g7 and h7. The corner is a cage.',
    rating: 800,
  },
  {
    id: 'p8',
    title: 'Corner Coronation',
    theme: 'endgame',
    fen: 'k7/7Q/1K6/8/8/8/8/8 w - - 0 1',
    moves: ['Qa7#'],
    task: 'White to play. Mate in one.',
    hint: 'Place the queen right beside the black king on a7. Your king on b6 protects her.',
    explanation: 'Qa7#! King and queen side by side: the queen covers a8 and b8, and your king protects her. That is the basic queen mate.',
    rating: 700,
  },
  {
    id: 'p9',
    title: 'King and Rook Finish',
    theme: 'endgame',
    fen: '7k/8/6K1/8/8/8/8/R7 w - - 0 1',
    moves: ['Ra8#'],
    task: 'White to play. Mate in one.',
    hint: 'Your king already guards g7 and h7. Bring the rook to the eighth rank.',
    explanation: 'Ra8#! The rook covers the whole eighth rank, and your king takes away g7 and h7. The basic rook mate.',
    rating: 700,
  },
  {
    id: 'p10',
    title: 'The Smothered Sacrifice',
    theme: 'mate2',
    fen: 'r4r1k/pp2N1pp/8/6N1/8/8/Q4PPP/6K1 w - - 0 1',
    moves: ['Qg8+', 'Rxg8', 'Nf7#'],
    task: 'White to play. Mate in two.',
    hint: 'Give up the queen on g8. The knight on e7 protects her, so the king cannot take. Then look at f7.',
    explanation: 'Qg8+!! Rxg8 is forced because the knight on e7 guards g8. Then Nf7# — the knight from g5 checks while the rook on g8 and the pawns on g7 and h7 smother the king. A classic queen sacrifice.',
    rating: 1400,
  },
  {
    id: 'p11',
    title: 'Royal Skewer',
    theme: 'material',
    fen: 'q7/8/k7/8/8/8/5PPP/4R1K1 w - - 0 1',
    moves: ['Ra1+', 'Kb5', 'Rxa8'],
    task: 'White to play. Win material.',
    hint: 'Check the king on a6 along the a-file and line up with the queen on a8 at the same time.',
    explanation: 'Ra1+! The king on a6 is in check. When it steps aside, Rxa8 wins the queen. If Black tries 1...Kb7, Rxa8+ still wins the queen for the rook, and your three pawns make that a winning trade. The more valuable piece was in front: that is a skewer.',
    rating: 900,
  },
  {
    id: 'p12',
    title: 'Knight’s Double Attack',
    theme: 'material',
    fen: 'r2q3k/ppp3pp/8/6N1/8/8/5PPP/3Q2K1 w - - 0 1',
    moves: ['Nf7+', 'Kg8', 'Nxd8'],
    task: 'White to play. Win material.',
    hint: 'From g5, jump the knight to f7. It checks the king on h8 and hits the queen on d8.',
    explanation: 'Nf7+ forks the king on h8 and the queen on d8. Black must move the king to g8, and then Nxd8 wins the queen. Even if Black takes the knight afterwards, trading a knight for a queen is a huge gain.',
    rating: 1100,
  },
];

export const PUZZLE_BY_ID: Record<string, Puzzle> = PUZZLES.reduce(
  (acc, p) => {
    acc[p.id] = p;
    return acc;
  },
  {} as Record<string, Puzzle>,
);

/** Puzzle of the day: same puzzle for everyone on the same date. */
export function dailyPuzzle(date = new Date()): Puzzle {
  const key = `${date.getFullYear()}-${date.getMonth() + 1}-${date.getDate()}`;
  let hash = 0;
  for (let i = 0; i < key.length; i++) hash = (hash * 31 + key.charCodeAt(i)) >>> 0;
  return PUZZLES[hash % PUZZLES.length];
}
