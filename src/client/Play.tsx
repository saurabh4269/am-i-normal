import { useEffect, useRef, useState } from 'react';
import type { CardPlay, Crowd, InitResponse, LockResponse, PeekResponse } from '../shared/api';
import {
  BOSS_INDEX,
  CARDS_PER_DAY,
  cardScore,
  describeValue,
  histMedian,
  histTotal,
  packHist,
  shareNear,
  unpackHist,
  type Card,
} from '../shared/game';
import { chime, clunk, haptic, hum } from './fx';
import { Gauge, type Needle } from './Gauge';
import { api } from './lib';
import { CountUp, Poles } from './ui';

export type Mode = 'scored' | 'guest' | 'practice';

export type LocalRun = { plays: CardPlay[]; crowds: Crowd[] };

type Revealed = { crowd: Crowd; play: CardPlay; near: number };

/**
 * Adds the player's own take to a crowd they only peeked at (guest / practice).
 * In practice, a player who already locked this card is in the crowd already,
 * so their real take is swapped out for the practice one instead of counted twice.
 */
const withSelf = (crowd: Crowd, take: number, replaces?: number): Crowd => {
  const h = unpackHist(crowd.hist);
  if (replaces != null && (h[replaces] ?? 0) > 0) h[replaces] = (h[replaces] ?? 0) - 1;
  h[take] = (h[take] ?? 0) + 1;
  return { hist: packHist(h), n: histTotal(h), median: histMedian(h) };
};

const tagLine = (r: Revealed): string => {
  const others = r.crowd.n - 1;
  if (others <= 0) return 'You’re the first bee on this card today. The hive will gather around you.';
  if (others < 4) return `Only ${others + 1} takes so far. This median will move as the hive arrives.`;
  const pct = Math.round(r.near * 100);
  if (pct >= 40) return `You stand with ${pct}% of the hive.`;
  if (pct < 15) return `You’re in the ${Math.max(1, pct)}%. Out on the edge of the swarm.`;
  return `${pct}% of the hive stands near you.`;
};

export const Play = ({
  state,
  mode,
  startIndex,
  onState,
  onLocalDone,
  onPips,
}: {
  state: InitResponse;
  mode: Mode;
  startIndex: number;
  onState: (s: InitResponse) => void;
  onLocalDone: (run: LocalRun) => void;
  onPips: (done: number, current: number) => void;
}) => {
  const [index, setIndex] = useState(startIndex);
  const [take, setTake] = useState(50);
  const [guess, setGuess] = useState(50);
  const [touched, setTouched] = useState<{ take: boolean; guess: boolean }>({ take: false, guess: false });
  const [phase, setPhase] = useState<'set' | 'locking' | 'revealed'>('set');
  const [revealed, setRevealed] = useState<Revealed | null>(null);
  const [pendingState, setPendingState] = useState<InitResponse | null>(null);
  const [slow, setSlow] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const local = useRef<LocalRun>({ plays: [], crowds: [] });

  const card: Card = state.cards[index]!;
  const boss = index === BOSS_INDEX;
  const teaching = state.newbie || index === 0;

  useEffect(() => {
    onPips(index + (phase === 'revealed' ? 1 : 0), index);
  }, [index, phase, onPips]);

  const stage: Needle | null = !touched.take ? 'take' : !touched.guess ? 'guess' : null;
  const hint =
    stage === 'take'
      ? 'Where do you stand?'
      : stage === 'guess'
        ? 'Now: where will everyone else land?'
        : 'Happy with both? Lock it in.';

  const change = (which: Needle, v: number) => {
    if (phase !== 'set') return;
    if (which === 'take') setTake(v);
    else setGuess(v);
  };
  const release = (which: Needle) => {
    if (which === 'take' && !touched.take) {
      setGuess(take);
    }
    setTouched((t) => ({ ...t, [which]: true }));
  };

  const finishReveal = (r: Revealed) => {
    setRevealed(r);
    setPhase('revealed');
    hum(1.2);
    if (r.play.score / (boss ? 2 : 1) >= 90) {
      window.setTimeout(() => {
        chime();
        haptic([10, 40, 10]);
      }, 1300);
    }
  };

  const lock = () => {
    if (phase !== 'set' || !touched.take || !touched.guess) return;
    setPhase('locking');
    setError(null);
    clunk();
    haptic(12);
    const slowTimer = window.setTimeout(() => setSlow(true), 2500);
    const done = () => {
      window.clearTimeout(slowTimer);
      setSlow(false);
    };
    if (mode === 'scored') {
      api<LockResponse>('/api/lock', { day: state.day, index, take, guess })
        .then((res) => {
          done();
          setPendingState(res.state);
          finishReveal({ crowd: res.reveal.crowd, play: res.reveal.play, near: res.reveal.near });
        })
        .catch((e: Error) => {
          done();
          setPhase('set');
          setError(e.message);
        });
    } else {
      api<PeekResponse>('/api/peek', { day: state.day, index })
        .then((res) => {
          done();
          const crowd = withSelf(res.crowd, take, state.mine?.plays[index]?.take);
          const score = cardScore(guess, crowd.median, index);
          const r: Revealed = { crowd, play: { take, guess, score }, near: shareNear(unpackHist(crowd.hist), take) };
          local.current.plays[index] = r.play;
          local.current.crowds[index] = crowd;
          finishReveal(r);
        })
        .catch((e: Error) => {
          done();
          setPhase('set');
          setError(e.message);
        });
    }
  };

  const next = () => {
    if (phase !== 'revealed') return;
    if (index >= CARDS_PER_DAY - 1) {
      if (mode === 'scored' && pendingState) onState(pendingState);
      else onLocalDone(local.current);
      return;
    }
    if (mode === 'scored' && pendingState) {
      // keep the latest server view without leaving the play screen
      setPendingState(null);
    }
    setIndex(index + 1);
    setTake(50);
    setGuess(50);
    setTouched({ take: false, guess: false });
    setRevealed(null);
    setPhase('set');
  };

  const r = revealed;
  const off = r ? Math.abs(r.play.guess - r.crowd.median) : 0;
  const base = Math.max(0, 100 - off);

  return (
    <div className="flex flex-col gap-2 flex-1" key={index}>
      <div className="fade-up">
        <div className="flex items-center gap-2">
          <span className="label" style={boss ? { color: 'var(--ember)' } : undefined}>
            {boss ? 'Boss card · double points' : `Card ${index + 1} of 5`}
          </span>
          {mode === 'practice' && <span className="label text-[var(--pollen)]">· practice</span>}
          {mode === 'guest' && <span className="label text-[var(--pollen)]">· not saved</span>}
        </div>
        <h2 className="display text-[clamp(24px,7.2vw,32px)] leading-[1.1] font-[620] mt-1.5 min-h-[3.3em] flex items-end">
          {card.subject}
        </h2>
        {card.author && <div className="text-[13px] text-[var(--honey-hi)] mt-1">Card by u/{card.author}</div>}
      </div>

      <div className="relative mt-1">
        <Gauge
          take={take}
          guess={touched.take || phase !== 'set' ? guess : null}
          boss={boss}
          interactive={phase === 'set'}
          prefer={stage}
          onChange={change}
          onRelease={release}
          labels={teaching || phase === 'revealed'}
          ghost={teaching && phase === 'set' ? stage : null}
          reveal={r ? { hist: r.crowd.hist, median: r.crowd.median, take: r.play.take, guess: r.play.guess, showMedian: true } : null}
          ariaLabel={`${card.subject}: a dial from ${card.left} to ${card.right}`}
          leftLabel={card.left}
          rightLabel={card.right}
        />
        {phase === 'set' && !touched.take && (
          <div className="absolute left-1/2 -translate-x-1/2 bottom-[22%] pointer-events-none">
            <svg width="48" height="12" viewBox="0 0 48 12" className="breathe" aria-hidden="true">
              <path d="M2 6h44M8 1 2 6l6 5M40 1l6 5-6 5" stroke="#f4a71c" strokeWidth="2" fill="none" strokeLinecap="round" />
            </svg>
          </div>
        )}
      </div>
      <Poles left={card.left} right={card.right} />
      {phase !== 'revealed' && (
        <p
          className={`text-center text-[16px] font-bold mt-3 ${stage === 'guess' ? 'text-[var(--pollen)]' : stage === 'take' ? 'text-[var(--honey-hi)]' : 'text-[var(--wax-dim)]'}`}
          aria-live="polite"
        >
          {error ? <span className="text-[var(--ember)]">{error}</span> : slow ? 'Listening to the hive…' : hint}
        </p>
      )}

      {/* keyboard / screen-reader controls */}
      <div className="sr-only">
        <label>
          Your stand on {card.subject}
          <input
            type="range"
            min={0}
            max={100}
            value={take}
            disabled={phase !== 'set'}
            aria-valuetext={`${take}, ${describeValue(take, card)}`}
            onChange={(e) => {
              setTake(Number(e.target.value));
              setTouched((t) => ({ ...t, take: true }));
            }}
          />
        </label>
        <label>
          Where you think the hive stands
          <input
            type="range"
            min={0}
            max={100}
            value={guess}
            disabled={phase !== 'set'}
            aria-valuetext={`${guess}, ${describeValue(guess, card)}`}
            onChange={(e) => {
              setGuess(Number(e.target.value));
              setTouched((t) => ({ ...t, take: true, guess: true }));
            }}
          />
        </label>
      </div>

      <div className="min-h-[124px] flex flex-col justify-end gap-3 mt-auto md:mt-5 pt-2">
        {phase !== 'revealed' && (
          <>
            <button
              type="button"
              className="btn btn-honey w-full"
              disabled={!touched.take || !touched.guess || phase === 'locking'}
              onClick={lock}
            >
              {phase === 'locking' ? 'Locking in…' : error ? 'Try again' : 'Lock in'}
            </button>
          </>
        )}
        {phase === 'revealed' && r && (
          <>
            <div className="text-center fade-up" style={{ ['--d' as string]: '1050ms' }} aria-live="polite">
              <div className="display text-[28px] leading-none font-[650]">
                <span className="text-[var(--pollen)]">{off} off</span>
                <span className="text-[var(--wax-dim)] mx-2 text-[22px]">→</span>
                <span className="text-[var(--honey)]">
                  <CountUp to={base} delay={1100} />
                  {boss && <span className="text-[20px]"> ×2</span>}
                </span>
                <span className="text-[16px] text-[var(--wax-dim)] ml-1">pts</span>
              </div>
              <div className="text-[15px] mt-2 text-[var(--wax)]">{tagLine(r)}</div>
              <div className="text-[13px] mt-1 text-[var(--wax-dim)]">
                Hive median: {describeValue(r.crowd.median, card)} · {r.crowd.n} {r.crowd.n === 1 ? 'take' : 'takes'}
                {r.crowd.n > 160 && ` · each bee ≈ ${Math.ceil(r.crowd.n / 160)} players`}
              </div>
            </div>
            <button type="button" className="btn btn-honey w-full fade-up" style={{ ['--d' as string]: '1200ms' }} onClick={next}>
              {index >= CARDS_PER_DAY - 1 ? 'See your result' : 'Next card'}
            </button>
          </>
        )}
      </div>
    </div>
  );
};
