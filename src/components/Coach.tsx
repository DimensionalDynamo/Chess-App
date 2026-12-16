import type { Coach } from '../types';
import { pieceUrl } from '../lib/chessUtils';

export function CoachAvatar({ coach, size = 'md', glow = false }: { coach: Coach; size?: 'xs' | 'sm' | 'md' | 'lg' | 'xl'; glow?: boolean }) {
  const emblemType = coach.emblem[1].toLowerCase();
  return (
    <div
      className={`avatar avatar-${size} ${glow ? 'avatar-glow' : ''}`}
      style={{
        background: `radial-gradient(circle at 30% 22%, ${coach.color}66, transparent 62%), linear-gradient(155deg, ${coach.deep}, #0e141c 88%)`,
        borderColor: `${coach.color}66`,
        boxShadow: glow ? `0 0 26px ${coach.color}55, inset 0 1px 0 rgba(255,255,255,.12)` : undefined,
      }}
      aria-hidden="true"
    >
      <img src={pieceUrl('w', emblemType)} alt="" draggable={false} />
      <span className="avatar-mono" style={{ background: coach.color }}>
        {coach.monogram}
      </span>
    </div>
  );
}

export function CoachBubble({
  coach,
  text,
  size = 'md',
  showName = true,
  label,
}: {
  coach: Coach;
  text: string;
  size?: 'sm' | 'md';
  showName?: boolean;
  label?: string;
}) {
  return (
    <div className={`coach-bubble coach-bubble-${size}`} style={{ borderColor: `${coach.color}36` }}>
      <CoachAvatar coach={coach} size={size === 'sm' ? 'sm' : 'md'} />
      <div className="coach-bubble-body">
        {showName && (
          <div className="coach-bubble-name">
            <span style={{ color: coach.color }}>{coach.name}</span>
            <span className="coach-bubble-role">{label ?? coach.role}</span>
          </div>
        )}
        <p className="coach-bubble-text">{text}</p>
      </div>
    </div>
  );
}
