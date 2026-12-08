import { context } from '@devvit/web/client';
import { useCallback, useEffect, useRef, useState } from 'react';
import type {
  CardPlay,
  Crowd,
  InitResponse,
  LockResponse,
  PeekResponse,
} from '../shared/api';
import {
  BOSS_INDEX,
  CARDS_PER_DAY,
  cardScore,
  histMedian,
  histTotal,
  packHist,
  unpackHist,
  type Card,
} from '../shared/game';
import {
  chime,
  clunk,
  countTick,
  crowdDrop,
  haptic,
  medianThunk,
  revealWind,
} from './fx';
import { api } from './lib';
import { Line, fmtMedian } from './Line';
import { Sticker, type StickerKind } from './Cards';
import { Arrow, CountUp } from './ui';

export type Mode = 'scored' | 'guest' | 'practice';

export type LocalRun = { plays: CardPlay[]; crowds: Crowd[] };

type Revealed = { crowd: Crowd; play: CardPlay };

/**
 * Adds the player's own take to a crowd they only peeked at (guest / practice).
 * In practice, a player who already locked this card is in the crowd already,
 * so their real take is swapped out for the practice one instead of counted twice.
 */
const withSelf = (crowd: Crowd, take: number, replaces?: number): Crowd => {
  const h = unpackHist(crowd.hist);
  if (replaces != null && (h[replaces] ?? 0) > 0)
    h[replaces] = (h[replaces] ?? 0) - 1;
  h[take] = (h[take] ?? 0) + 1;
  return { hist: packHist(h), n: histTotal(h), median: histMedian(h) };
};

export const Play = ({
  state,
  mode,
  startIndex,
  onState,
  onLocalDone,
  onPips,
  warmup = false,
  warmupIndex = 0,
  onWarmup,
}: {
  /** one practice card from an earlier day (its crowd is real; today's crowd stays hidden) */
  warmup?: boolean;
  warmupIndex?: number;
  /** offered on the first card of a real run: practise on an earlier day's card first */
  onWarmup?: (() => void) | undefined;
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
  const [touched, setTouched] = useState({ take: false, guess: false });
  const [phase, setPhase] = useState<'set' | 'locking' | 'revealed'>('set');
  const [revealed, setRevealed] = useState<Revealed | null>(null);
  const [pendingState, setPendingState] = useState<InitResponse | null>(null);
  const [error, setError] = useState<string | null>(null);
  // warm-up on a day nobody has played: there is no crowd to read (we never invent one)
  const [warmEmpty, setWarmEmpty] = useState(false);
  const local = useRef<LocalRun>({ plays: [], crowds: [] });
  const lockBtn = useRef<HTMLButtonElement>(null);
  const nextBtn = useRef<HTMLButtonElement>(null);

  const card: Card = state.cards[index]!;
  const boss = index === BOSS_INDEX;
  const last = warmup || index >= CARDS_PER_DAY - 1;

  useEffect(() => {
    onPips(index + (phase === 'revealed' ? 1 : 0), index);
  }, [index, phase, onPips]);

  useEffect(() => {
    if (error) lockBtn.current?.focus();
  }, [error]);

  const setT = (v: number) => {
    if (phase !== 'set') return;
    setTake(v);
    setTouched((t) => ({ ...t, take: true }));
  };
  const setG = (v: number) => {
    if (phase !== 'set') return;
    setGuess(v);
    setTouched((t) => ({ ...t, guess: true }));
  };
  const ready = touched.take && touched.guess;
  // a one-time placement hint for a first-ever card (remembered once you place a sock)
  const [hint] = useState(() => {
    try {
      return localStorage.getItem('aminormal:placed') !== '1';
    } catch {
      return true;
    }
  });
  useEffect(() => {
    if (!touched.take) return;
    try {
      localStorage.setItem('aminormal:placed', '1');
    } catch {
      // no storage: the hint just shows again next time
    }
  }, [touched.take]);

  const finishReveal = (r: Revealed) => {
    setRevealed(r);
    setPhase('revealed');
    revealWind();
    if (!Number.isInteger(r.crowd.median) && r.crowd.n > 1)
      window.setTimeout(medianThunk, 1080);
    const close = Math.abs(r.play.guess - r.crowd.median) <= 10;
    window.setTimeout(() => {
      if (close) chime();
      nextBtn.current?.focus({ preventScroll: true });
    }, 560);
  };

  const lock = () => {
    if (phase !== 'set' || !ready) return;
    setPhase('locking');
    setError(null);
    clunk();
    haptic(8);
    const fail = (e: Error) => {
      // keep both socks exactly where they were
      setPhase('set');
      setError(e.message);
    };
    if (mode === 'scored') {
      api<LockResponse>('/api/lock', { day: state.day, index, take, guess })
        .then((res) => {
          setPendingState(res.state);
          finishReveal({ crowd: res.reveal.crowd, play: res.reveal.play });
        })
        .catch(fail);
    } else {
      (warmup
        ? api<PeekResponse>('/api/warmup/peek', {
            day: state.day,
            index: warmupIndex,
          })
        : api<PeekResponse>('/api/peek', { day: state.day, index })
      )
        .then((res) => {
          if (warmup) setWarmEmpty(res.crowd.n === 0);
          // practice: score against today's real crowd as it stands (your real take is already in it);
          // guest: you are not in the crowd, so your take joins it for this reveal only
          const crowd =
            (mode === 'practice' || warmup) && res.crowd.n > 0
              ? res.crowd
              : withSelf(res.crowd, take);
          const play = {
            take,
            guess,
            score: cardScore(guess, crowd.median, index),
          };
          local.current.plays[index] = play;
          local.current.crowds[index] = crowd;
          finishReveal({ crowd, play });
        })
        .catch(fail);
    }
  };

  const next = () => {
    if (phase !== 'revealed') return;
    if (last) {
      if (mode === 'scored' && pendingState) onState(pendingState);
      else onLocalDone(local.current);
      return;
    }
    if (mode === 'scored') setPendingState(null);
    setIndex(index + 1);
    setTake(50);
    setGuess(50);
    setTouched({ take: false, guess: false });
    setRevealed(null);
    setPhase('set');
    window.scrollTo({ top: 0 });
  };

  // the sonified reveal: every crowd sock plucks a string pitched and panned by where it lands; yours rings a bell
  const onDrop = useCallback(
    (pos: number, _at: number, kind: 'crowd' | 'you' | 'middle') => {
      if (kind !== 'middle') crowdDrop(pos * 100, kind === 'you');
    },
    []
  );

  const r = revealed;
  // one reaction sticker per reveal: a bullseye guess, a take far from everyone, or a take right with them
  const sticker: StickerKind | null =
    !r || r.crowd.n <= 1
      ? null
      : Math.abs(r.play.guess - r.crowd.median) <= 3
        ? 'omg'
        : Math.abs(r.play.take - r.crowd.median) >= 30
          ? 'weirdo'
          : Math.abs(r.play.take - r.crowd.median) <= 5
            ? 'normal'
            : null;
  const off = r ? Math.abs(r.play.guess - r.crowd.median) : 0;
  const offText =
    off === 0
      ? 'Right on the middle!'
      : `${Number.isInteger(off) ? off : off.toFixed(1)} away`;
  const first = r
    ? warmup
      ? warmEmpty
      : r.crowd.n <= 1 &&
        !(mode === 'practice' && r.crowd.n === 1 && state.mine?.complete)
    : false;
  const eyebrow = warmup
    ? `Warm-up · card from No. ${state.number}`
    : boss
      ? 'Double points · card 5 of 5'
      : `Card ${index + 1} of 5`;
  const tag = warmup
    ? ' · not counted'
    : mode === 'practice'
      ? ' · practice'
      : mode === 'guest'
        ? ' · not saved'
        : '';
  const sub = (context as { subredditName?: string } | undefined)
    ?.subredditName;

  return (
    <div className="flex flex-col flex-1" key={index}>
      <div className="pt-4 pb-4">
        <div
          className="eyebrow"
          style={
            boss
              ? {
                  background: 'var(--ink)',
                  color: '#ffe548',
                  padding: '3px 8px',
                  display: 'inline-block',
                  alignSelf: 'flex-start',
                }
              : undefined
          }
        >
          {eyebrow}
          {tag}
        </div>
        <h2 className="display text-[clamp(30px,8.6vw,38px)] leading-[1.04] m-0 mt-2">
          {card.subject}
        </h2>
        {card.author && (
          <div className="text-[14px] font-[600] mt-1.5">
            Pitched by u/{card.author}
          </div>
        )}
      </div>

      <div className="relative">
        <Line
          take={take}
          guess={guess}
          phase={phase}
          touched={touched}
          onTake={setT}
          onGuess={setG}
          step={touched.take ? 2 : 1}
          crowdLabel={sub ? `r/${sub}’s` : 'the crowd’s'}
          onDrop={onDrop}
          reveal={
            r
              ? {
                  hist: r.crowd.hist,
                  median: r.crowd.median,
                  n: r.crowd.n,
                  includesYou: mode !== 'practice',
                  first,
                  empty: warmup && first,
                }
              : null
          }
          left={card.left}
          right={card.right}
          subject={card.subject}
        />
        {sticker && (
          <div
            className="absolute right-[-6px] top-[-18px] pointer-events-none"
            style={{ ['--d' as string]: '1000ms' }}
          >
            <Sticker kind={sticker} />
          </div>
        )}
      </div>

      {phase !== 'revealed' || !r ? (
        <div className="flex flex-col flex-1">
          {hint && !touched.take && (
            <p
              className="hint mono text-[13px] mt-3 mb-0 text-center"
              aria-hidden="true"
            >
              Tap the rail or drag the sock
            </p>
          )}
          {onWarmup && !warmup && index === 0 && !touched.take && (
            <button
              type="button"
              className="link self-center mt-3"
              onClick={onWarmup}
            >
              Practice first on an earlier card
            </button>
          )}
          {error && (
            <p className="text-[15px] font-[650] mt-4 mb-0" role="alert">
              Not saved. {error}
            </p>
          )}
          <div className="mt-auto pt-5 pb-1">
            <button
              ref={lockBtn}
              type="button"
              className="btn btn-primary w-full"
              disabled={!ready || phase === 'locking'}
              onClick={lock}
            >
              <span>
                {phase === 'locking'
                  ? 'Pegging…'
                  : error
                    ? 'Try again'
                    : ready
                      ? 'Peg both socks'
                      : touched.take
                        ? 'Now tap the striped rail'
                        : 'Tap the rail to place your sock'}
              </span>
              <Arrow />
            </button>
          </div>
        </div>
      ) : first ? (
        <div className="flex flex-col flex-1 pt-5" aria-live="polite">
          <div
            className="display text-[44px] leading-[0.95] fade-late"
            style={{ ['--d' as string]: '420ms' }}
          >
            {warmup ? 'No crowd yet.' : 'First mark.'}
          </div>
          <p
            className="text-[17px] leading-snug mt-2 mb-0 fade-late"
            style={{ ['--d' as string]: '520ms' }}
          >
            {warmup
              ? 'Nobody has played that card yet, so there’s nothing to read. Your real cards are where your take counts.'
              : 'Your guess is saved. It’s scored when the crowd arrives.'}
          </p>
          <div
            className="mt-auto pt-5 pb-1 fade-late"
            style={{ ['--d' as string]: '600ms' }}
          >
            <button
              ref={nextBtn}
              type="button"
              className="btn btn-primary w-full"
              onClick={next}
            >
              <span>
                {warmup
                  ? 'Start my real cards'
                  : last
                    ? 'See my result'
                    : 'Next card'}
              </span>
              <Arrow />
            </button>
          </div>
        </div>
      ) : (
        <div className="flex flex-col flex-1 pt-4">
          <div className="flex items-end gap-5" aria-live="polite">
            <div className="fade-late" style={{ ['--d' as string]: '520ms' }}>
              <div className="eyebrow">Crowd middle</div>
              <div
                className="num text-[84px] leading-[0.88] tracking-[-0.04em]"
                aria-label={`Crowd middle ${fmtMedian(r.crowd.median)}`}
              >
                {Number.isInteger(r.crowd.median) ? (
                  <CountUp
                    to={r.crowd.median}
                    ms={520}
                    delay={560}
                    onStep={countTick}
                    onDone={medianThunk}
                  />
                ) : (
                  fmtMedian(r.crowd.median)
                )}
              </div>
            </div>
            <div
              className="text-[19px] leading-snug pb-1 fade-late"
              style={{ ['--d' as string]: '900ms' }}
            >
              <div>You guessed {r.play.guess}.</div>
              <div className="font-[700]">
                {offText} · <span className="tag-plus">+{r.play.score}</span>
                {boss && (
                  <span className="font-[600] text-[15px]"> (double)</span>
                )}
              </div>
            </div>
          </div>
          <div
            className="mt-auto pt-5 pb-1 fade-late"
            style={{ ['--d' as string]: '1000ms' }}
          >
            <button
              ref={nextBtn}
              type="button"
              className="btn btn-primary w-full"
              onClick={next}
            >
              <span>
                {warmup
                  ? 'Start my real cards'
                  : last
                    ? 'See my result'
                    : 'Next card'}
              </span>
              <Arrow />
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
