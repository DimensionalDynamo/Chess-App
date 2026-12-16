import type { Coach, LineKey } from '../types';

/** Pick a random line from a coach's line bank. */
export function coachLine(coach: Coach, key: LineKey): string {
  const lines = coach.lines[key];
  if (!lines || !lines.length) return '';
  return lines[Math.floor(Math.random() * lines.length)];
}

/** Pick a line that is not the same as the previous one, when possible. */
export function coachLineDifferent(coach: Coach, key: LineKey, previous: string): string {
  const lines = coach.lines[key] ?? [];
  if (!lines.length) return '';
  if (lines.length === 1) return lines[0];
  for (let i = 0; i < 6; i++) {
    const pick = lines[Math.floor(Math.random() * lines.length)];
    if (pick !== previous) return pick;
  }
  return lines[0];
}
