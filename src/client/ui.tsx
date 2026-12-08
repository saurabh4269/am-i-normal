import { useEffect, useState, type ReactNode } from 'react';
import { prettyDay } from '../shared/game';
import { reducedMotion, setSound, soundOn } from './fx';
import { clock } from './lib';

export const hexPath = (s: number) =>
  Array.from({ length: 6 }, (_, i) => {
    const a = (Math.PI / 3) * i - Math.PI / 2;
    return `${(s + s * Math.cos(a)).toFixed(2)},${(s + s * Math.sin(a)).toFixed(2)}`;
  }).join(' ');

/** Five hex cells that fill with honey as you lock cards. The boss is ember. */
export const Pips = ({ done, current }: { done: number; current: number }) => (
  <div className="flex gap-[5px]" aria-label={`Card ${Math.min(current + 1, 5)} of 5`}>
    {Array.from({ length: 5 }, (_, i) => {
      const boss = i === 4;
      const filled = i < done;
      const active = i === current;
      const fill = filled ? (boss ? '#e2603a' : '#f4a71c') : 'transparent';
      const stroke = active ? '#ffd36b' : filled ? 'transparent' : boss ? '#e2603a' : '#5a4a33';
      return (
        <svg key={i} width="14" height="16" viewBox="-1 -1 16 18" aria-hidden="true">
          <polygon points={hexPath(7).replace(/,/g, ',')} transform="translate(0,1)" fill={fill} stroke={stroke} strokeWidth="1.6" />
        </svg>
      );
    })}
  </div>
);

const SoundToggle = () => {
  const [on, setOn] = useState(soundOn());
  return (
    <button
      type="button"
      className="btn btn-ghost btn-sm"
      style={{ minHeight: 36, padding: '0 10px' }}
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
        {on ? (
          <>
            <path d="M16.5 8.5a5 5 0 0 1 0 7" />
            <path d="M19 6a8.5 8.5 0 0 1 0 12" />
          </>
        ) : (
          <path d="M17 9l5 6M22 9l-5 6" />
        )}
      </svg>
    </button>
  );
};

export const Header = ({
  number,
  day,
  isToday,
  right,
  onBack,
}: {
  number: number;
  day: string;
  isToday: boolean;
  right?: ReactNode | undefined;
  onBack?: (() => void) | undefined;
}) => (
  <header className="flex items-center justify-between gap-3 pt-3 pb-2">
    <div className="flex items-center gap-2 min-w-0">
      {onBack && (
        <button type="button" className="btn btn-ghost btn-sm" style={{ minHeight: 36, padding: '0 10px' }} onClick={onBack} aria-label="Back">
          ←
        </button>
      )}
      <div className="min-w-0">
        <div className="display text-[22px] leading-none font-[680] text-[var(--wax)]">
          Am I <span className="text-[var(--honey)]">Normal?</span>
        </div>
        <div className="label mt-1 truncate">
          #{number} · {prettyDay(day)}
          {!isToday && <span className="text-[var(--ember)]"> · archive</span>}
        </div>
      </div>
    </div>
    <div className="flex items-center gap-3">
      {right}
      <SoundToggle />
    </div>
  </header>
);

/** Archetype badge: a honey hex with the name beside it. */
export const Badge = ({ name, line, size = 'lg' }: { name: string; line?: string; size?: 'lg' | 'sm' }) => {
  const s = size === 'lg' ? 30 : 18;
  return (
    <div className="flex items-center gap-3">
      <svg width={s * 2} height={s * 2} viewBox={`-2 -2 ${s * 2 + 4} ${s * 2 + 4}`} aria-hidden="true" className="shrink-0 pop-in">
        <polygon points={hexPath(s)} fill="#f4a71c" stroke="#ffd36b" strokeWidth="2" />
        <polygon points={hexPath(s)} transform={`translate(${s * 0.3},${s * 0.3}) scale(0.7)`} fill="none" stroke="#2a1a03" strokeWidth="2.5" />
      </svg>
      <div className="min-w-0">
        <div className={`display leading-tight font-[650] ${size === 'lg' ? 'text-[26px]' : 'text-[18px]'}`}>{name}</div>
        {line && <div className="text-[14px] text-[var(--wax-dim)] leading-snug mt-0.5">{line}</div>}
      </div>
    </div>
  );
};

/** Counts up to a number once (instantly under reduced motion). */
export const CountUp = ({ to, ms = 700, delay = 0 }: { to: number; ms?: number; delay?: number }) => {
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

export const Poles = ({ left, right }: { left: string; right: string }) => (
  <div className="flex justify-between gap-4 -mt-1 px-0.5 text-[14px] font-bold leading-tight">
    <span className="text-left max-w-[45%]">{left}</span>
    <span className="text-right max-w-[45%]">{right}</span>
  </div>
);

export const Spinner = ({ text = 'Waking the hive…' }: { text?: string }) => (
  <div className="flex flex-col items-center justify-center gap-3 py-16 text-[var(--wax-dim)]">
    <svg width="40" height="40" viewBox="-2 -2 44 44" aria-hidden="true">
      <polygon points={hexPath(20)} fill="none" stroke="#f4a71c" strokeWidth="3" className="breathe" />
    </svg>
    <div className="text-sm">{text}</div>
  </div>
);
