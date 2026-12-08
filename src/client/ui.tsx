import { useEffect, useState, type ReactNode } from 'react';
import { paletteFor } from '../shared/game';
import { reducedMotion, setSound, soundOn } from './fx';
import { ShirtIcon } from './Line';
import { clock } from './lib';

/** Hang the day's line-up of crowd shirt colours on the whole page. */
export const useDayPalette = (day: string | null | undefined) => {
  useEffect(() => {
    if (!day) return;
    const p = paletteFor(day);
    const root = document.documentElement.style;
    p.crowd.forEach((c, i) => root.setProperty(`--crowd-${i + 1}`, c));
  }, [day]);
};

/** Short date for the masthead, from the post's own day: "08 DEC". */
export const shortDay = (day: string) => {
  const d = new Date(`${day}T00:00:00Z`);
  return `${String(d.getUTCDate()).padStart(2, '0')} ${d.toLocaleString('en-US', { month: 'short', timeZone: 'UTC' }).toUpperCase()}`;
};

export const Arrow = () => (
  <svg className="arrow" viewBox="0 0 22 12" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M1 6h20M15.5 1 21 6l-5.5 5" />
  </svg>
);

const SoundToggle = () => {
  const [on, setOn] = useState(soundOn());
  return (
    <button
      type="button"
      className="w-9 h-9 -mr-2 flex items-center justify-center rounded-[6px] border-0 bg-transparent cursor-pointer text-[var(--ink)]"
      aria-pressed={on}
      aria-label={on ? 'Sound on' : 'Sound off'}
      title={on ? 'Sound on' : 'Sound off'}
      onClick={() => {
        setSound(!on);
        setOn(!on);
      }}
    >
      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="M4 9h4l5-4v14l-5-4H4z" fill="currentColor" stroke="none" />
        {on ? <path d="M16.5 8.5a5 5 0 0 1 0 7M19 6a8.5 8.5 0 0 1 0 12" /> : <path d="M17 9l5 6M22 9l-5 6" />}
      </svg>
    </button>
  );
};

/** "Am I Normal?" on the left; context on the right; one hairline under it. */
export const Masthead = ({ meta, onBack, sound = true, shirt = true }: { meta: ReactNode; onBack?: (() => void) | undefined; sound?: boolean; shirt?: boolean }) => (
  <header className="masthead">
    <div className="flex items-center gap-1 min-w-0">
      {onBack && (
        <button type="button" className="w-9 h-9 -ml-2 flex items-center justify-center border-0 bg-transparent cursor-pointer rounded-[6px]" onClick={onBack} aria-label="Back">
          <svg width="20" height="14" viewBox="0 0 22 12" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M21 6H1M6.5 1 1 6l5.5 5" />
          </svg>
        </button>
      )}
      <div className="title">Am I Normal?</div>
    </div>
    <div className="flex items-center gap-1.5">
      {shirt && meta ? <ShirtIcon kind="crowd" size={20} /> : null}
      <div className="meta">{meta}</div>
      {sound && <SoundToggle />}
    </div>
  </header>
);

/** Counts up to a number once (instantly under reduced motion). */
export const CountUp = ({ to, ms = 600, delay = 0 }: { to: number; ms?: number; delay?: number }) => {
  const [v, setV] = useState(reducedMotion() ? to : 0);
  useEffect(() => {
    if (reducedMotion()) return;
    let raf = 0;
    const start = clock() + delay;
    const frame = () => {
      const t = Math.min(1, Math.max(0, (clock() - start) / ms));
      setV(Math.round(to * (1 - (1 - t) ** 3)));
      if (t < 1) raf = requestAnimationFrame(frame);
    };
    raf = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(raf);
  }, [to, ms, delay]);
  return <>{v}</>;
};

/** Loading: an empty line with one peg, waiting. */
export const Loading = ({ text = 'Pegging out the line…' }: { text?: string }) => (
  <div className="flex flex-col items-center justify-center gap-3 py-16 muted" role="status">
    <svg width="120" height="28" viewBox="0 0 120 28" aria-hidden="true">
      <path d="M2 6 Q60 22 118 6" fill="none" stroke="var(--rope)" strokeWidth="2" strokeLinecap="round" />
      <rect x="57" y="8" width="4" height="12" rx="1" fill="var(--wood)" className="fade-in" />
    </svg>
    <div className="text-[15px]">{text}</div>
  </div>
);

const SHIRT_MASK = 'radial-gradient(ellipse 19% 80% at 35% 50%, #000 68%, transparent 100%)';

/**
 * The theme illustration washed in the day's crowd colour, so each day's post looks different in the feed.
 * The orange "you" shirt is masked back in untinted (it is the one constant).
 */
export const DayArt = ({ day, className = '', position = '50% 26%' }: { day: string; className?: string; position?: string }) => {
  const tint = paletteFor(day).crowd[0];
  const img = { objectPosition: position };
  return (
    <div className={`relative overflow-hidden ${className}`} aria-hidden="true">
      <img className="art h-full" src="/art/laundry.webp" alt="" style={img} />
      <div className="absolute inset-0" style={{ background: tint, mixBlendMode: 'color', opacity: 0.7 }} />
      <img className="art h-full absolute inset-0 w-full" src="/art/laundry.webp" alt="" style={{ ...img, WebkitMaskImage: SHIRT_MASK, maskImage: SHIRT_MASK }} />
    </div>
  );
};

/** When the open edition settles: the next 00:00 UTC, in the viewer's own time ("Wed 5:30 AM"). */
export const settlesAt = (now: number = clock()): string => {
  const d = new Date(now);
  const next = Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate() + 1);
  return new Date(next).toLocaleString(undefined, { weekday: 'short', hour: 'numeric', minute: '2-digit' });
};

/** One line that says whether this edition is open or settled. */
export const editionStatus = (final: boolean) => (final ? 'Settled · final scores' : `Open · settles ${settlesAt()}`);
