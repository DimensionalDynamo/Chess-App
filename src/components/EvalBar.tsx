import { formatEval, scoreText, winPercent } from '../lib/engine';

export function EvalBar({
  cpWhite,
  mateWhite,
  orientation = 'white',
}: {
  cpWhite: number | null;
  mateWhite: number | null;
  orientation?: 'white' | 'black';
}) {
  const pct = winPercent(cpWhite, mateWhite);
  const label = formatEval(cpWhite, mateWhite);
  const whiteAhead = pct >= 50;
  return (
    <div
      className={`eval-bar ${orientation === 'black' ? 'eval-flip' : ''}`}
      title={`Evaluation: ${scoreText(cpWhite, mateWhite)}`}
      aria-label={`Evaluation: ${scoreText(cpWhite, mateWhite)}`}
    >
      <div className="eval-white" style={{ height: `${pct}%` }} />
      <span className={`eval-label ${whiteAhead ? 'eval-label-bottom' : 'eval-label-top'}`}>{label}</span>
    </div>
  );
}
