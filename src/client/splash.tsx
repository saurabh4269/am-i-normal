import './index.css';

import { context, requestExpandedMode } from '@devvit/web/client';
import { StrictMode, useEffect, useState, type MouseEvent } from 'react';
import { createRoot } from 'react-dom/client';
import type { InitResponse } from '../shared/api';
import { baseCardsFor, dayKeyOf, dayNumber, isDayKey, prettyDay } from '../shared/game';
import { Gauge } from './Gauge';
import { api, clock } from './lib';
import { Badge, Poles } from './ui';

const postDay = (): string => {
  const data = context?.postData as { dayKey?: unknown } | undefined;
  return isDayKey(data?.dayKey) ? data.dayKey : dayKeyOf(clock());
};

export const Splash = () => {
  const day = postDay();
  const [info, setInfo] = useState<InitResponse | null>(null);

  useEffect(() => {
    api<InitResponse>('/api/init').then(setInfo).catch(() => setInfo(null));
  }, []);

  // Bundled cards render instantly; the server's copy (which may hold a Card Lab card) replaces them.
  const cards = info?.cards ?? baseCardsFor(day);
  const card = cards[0]!;
  const played = info?.mine?.complete ? info.mine : null;
  const war = played && info?.civilWar ? info.civilWar : null;
  const shown = war ? cards[war.index] ?? card : card;
  // Before you play, never show today's crowd: it would spoil your guess.
  const crowd = war ? war.crowd : null;
  const players = info?.players ?? null;
  const when = info && !info.isToday ? 'on this day' : 'today';

  const play = (e: MouseEvent<HTMLButtonElement>) => requestExpandedMode(e.nativeEvent, 'game');

  return (
    <main className="h-screen flex flex-col justify-between px-4 py-3 max-w-[520px] mx-auto overflow-hidden">
      <div className="flex items-baseline justify-between gap-2">
        <div className="display text-[22px] leading-none font-[680]">
          Am I <span className="text-[var(--honey)]">Normal?</span>
        </div>
        <div className="label truncate">
          #{dayNumber(day)} · {prettyDay(day)}
        </div>
      </div>

      {played ? (
        <div className="fade-up">
          <Badge size="sm" name={played.archetype?.name ?? 'Bee'} />
          <div className="text-[14px] text-[var(--wax-dim)] mt-1">
            <b className="text-[var(--honey)]">{played.total}/600</b> · {played.final ? 'final' : 'provisional'}
            {war && <> · {info?.isToday === false ? 'the' : 'today’s'} civil war:</>}
          </div>
        </div>
      ) : (
        <div className="label text-[var(--wax-dim)]">Where do you stand, and where does everyone else?</div>
      )}

      <h1 className="display text-[clamp(22px,6.6vw,30px)] leading-[1.12] font-[620] m-0">{shown.subject}</h1>

      <div className="w-full max-w-[min(100%,calc((100vh-250px)*1.85))] mx-auto">
        <Gauge
          take={played ? null : 50}
          guess={null}
          wobble={!played}
          reveal={crowd ? { hist: crowd.hist, median: crowd.median, take: null, guess: null, showMedian: false } : null}
          ariaLabel={`${shown.subject}: from ${shown.left} to ${shown.right}`}
        />
        <Poles left={shown.left} right={shown.right} />
      </div>

      <div className="flex flex-col gap-2">
        {!played && players !== null && players > 0 && <BeeRow n={players} />}
        <div className="text-center text-[13px] text-[var(--wax-dim)]">
          {players === null
            ? '5 cards · about 2 minutes'
            : players === 0
              ? `Be the first bee ${when} · 5 cards · about 2 minutes`
              : `${players.toLocaleString('en-US')} ${players === 1 ? 'player' : 'players'} ${when} · 5 cards · about 2 minutes`}
        </div>
        <button type="button" onClick={play} className="btn btn-honey w-full">
          {played ? 'See the hive' : info?.mine ? 'Finish your cards' : 'Take your stand'}
        </button>
      </div>
    </main>
  );
};

/** One dot per player (up to 40): the hive you're about to read. */
const BeeRow = ({ n }: { n: number }) => {
  const shown = Math.min(n, 40);
  return (
    <div className="flex justify-center flex-wrap gap-[4px] max-w-[300px] mx-auto" aria-hidden="true">
      {Array.from({ length: shown }, (_, i) => (
        <span
          key={i}
          className="pop-in inline-block w-[7px] h-[7px] rounded-full"
          style={{ background: ['#f4a71c', '#ffc552', '#d98a0e'][i % 3], ['--d' as string]: `${300 + i * 18}ms` }}
        />
      ))}
      {n > shown && <span className="text-[11px] text-[var(--wax-dim)] leading-[7px] ml-1">+{n - shown}</span>}
    </div>
  );
};

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <Splash />
  </StrictMode>
);
