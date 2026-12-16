import { useEffect, useState } from 'react';
import { CoachAvatar } from '../components/Coach';
import { Icon } from '../components/Icons';
import { Chip, PageHeader, Toggle } from '../components/UI';
import { COACHES } from '../data/coaches';
import { coachLine } from '../lib/coachTalk';
import { countVoices, refreshSpeechVoices, speak, stopSpeaking, voiceAvailable } from '../lib/speech';
import { useProgress } from '../lib/storage';
import type { Coach, LineKey } from '../types';

const SAMPLES: { key: LineKey; label: string; icon: string }[] = [
  { key: 'praise', label: 'Praise', icon: 'star' },
  { key: 'hint', label: 'Hint', icon: 'bulb' },
  { key: 'blunder', label: 'Blunder', icon: 'flag' },
  { key: 'lessonStart', label: 'Lesson', icon: 'learn' },
];

function CoachCard({ coach, active, onActivate }: { coach: Coach; active: boolean; onActivate: () => void }) {
  const [quote, setQuote] = useState('');
  const [quoteKey, setQuoteKey] = useState(0);

  function sample(key: LineKey) {
    const line = coachLine(coach, key);
    setQuote(line);
    setQuoteKey((k) => k + 1);
    refreshSpeechVoices();
    speak(line, coach, true);
  }

  return (
    <article className={`coach-card ${active ? 'coach-card-active' : ''}`} style={active ? { borderColor: `${coach.color}80`, boxShadow: `0 0 0 1px ${coach.color}40, 0 24px 60px -30px ${coach.color}66` } : undefined}>
      <div className="coach-card-head">
        <CoachAvatar coach={coach} size="xl" glow={active} />
        <div className="coach-card-id">
          <div className="coach-card-name-row">
            <h2>{coach.name}</h2>
            {active && (
              <span className="active-badge" style={{ background: `${coach.color}22`, color: coach.color, borderColor: `${coach.color}55` }}>
                <Icon name="check" size={12} /> Active coach
              </span>
            )}
          </div>
          <div className="coach-role" style={{ color: coach.color }}>
            {coach.role}
          </div>
          <p className="coach-tagline">{coach.tagline}</p>
        </div>
      </div>
      <p className="coach-bio">{coach.bio}</p>
      <div className="coach-tags">
        <Chip color={coach.color}>{coach.style}</Chip>
        <Chip>
          Voice pitch {coach.voice.pitch.toFixed(2)} · speed {coach.voice.rate.toFixed(2)}
        </Chip>
        <Chip>Emblem: {coach.emblem[1] === 'K' ? 'King' : coach.emblem[1] === 'Q' ? 'Queen' : coach.emblem[1] === 'R' ? 'Rook' : coach.emblem[1] === 'B' ? 'Bishop' : coach.emblem[1] === 'N' ? 'Knight' : 'Pawn'}</Chip>
      </div>
      <div className="coach-samples">
        <span className="muted small">Hear a sample:</span>
        <div className="coach-sample-btns">
          {SAMPLES.map((s) => (
            <button type="button" key={s.key} className="btn btn-tiny" onClick={() => sample(s.key)}>
              <Icon name="volume" size={13} /> {s.label}
            </button>
          ))}
          {quote && (
            <button type="button" className="btn btn-tiny btn-tiny-muted" onClick={() => { stopSpeaking(); setQuote(''); }}>
              <Icon name="mute" size={13} /> Stop
            </button>
          )}
        </div>
      </div>
      <div className={`coach-quote ${quote ? 'coach-quote-show' : ''}`} key={quoteKey} style={{ borderColor: `${coach.color}45` }}>
        {quote ? <p>“{quote}”</p> : <p className="muted small">Tap a sample to hear {coach.name}’s voice and read a line.</p>}
      </div>
      <button type="button" className={`btn ${active ? 'btn-disabled' : 'btn-primary'} btn-block`} onClick={onActivate} disabled={active}>
        {active ? (
          <>
            <Icon name="check" size={16} /> Your coach
          </>
        ) : (
          <>
            <Icon name="coaches" size={16} /> Make {coach.name} my coach
          </>
        )}
      </button>
    </article>
  );
}

export default function Coaches() {
  const { progress, setSettings } = useProgress();
  const [nVoices, setNVoices] = useState(0);
  const supported = voiceAvailable();

  useEffect(() => {
    refreshSpeechVoices();
    const t = window.setTimeout(() => setNVoices(countVoices()), 700);
    return () => {
      window.clearTimeout(t);
      stopSpeaking();
    };
  }, []);

  function activate(coach: Coach) {
    stopSpeaking();
    setSettings({ coach: coach.id, voice: true });
  }

  return (
    <div className="page-inner">
      <PageHeader
        eyebrow="COACHES & VOICE PACKS"
        title={
          <>
            Six coaches. Six voices. <span className="grad-text">All unlocked.</span>
          </>
        }
        subtitle="Every coach teaches in a different way and speaks with their own pitch, speed and preferred browser voice. Pick the one that fits how you learn. You can switch at any time."
      >
        <div className="voice-status-card">
          <div className="voice-status-row">
            <span className="voice-status-icon">
              <Icon name={progress.settings.voice ? 'volume' : 'mute'} size={18} />
            </span>
            <div>
              <strong>Coach voices</strong>
              <div className="muted small">
                {supported
                  ? nVoices > 0
                    ? `${nVoices} English voice${nVoices === 1 ? '' : 's'} detected in this browser`
                    : 'Voices are loading, or this browser has none installed yet'
                  : 'Speech is not supported in this browser. Captions still work.'}
              </div>
            </div>
            <Toggle checked={progress.settings.voice} onChange={(v) => setSettings({ voice: v })} label="Voice on" />
          </div>
        </div>
      </PageHeader>

      <div className="coach-grid">
        {COACHES.map((coach) => (
          <CoachCard key={coach.id} coach={coach} active={progress.settings.coach === coach.id} onActivate={() => activate(coach)} />
        ))}
      </div>

      <section className="info-panel">
        <Icon name="info" size={18} />
        <div>
          <strong>How the voices work</strong>
          <p className="muted">
            Rookwise uses your browser’s built-in speech voices (Web Speech API). Each coach gets a separate pitch, rate and preferred voice, so they sound different
            without downloading audio packs. Speech runs on your device and works offline in most browsers. If your browser has no voices, every line still appears as
            text. No voice recordings from any other app are used or needed.
          </p>
        </div>
      </section>
    </div>
  );
}
