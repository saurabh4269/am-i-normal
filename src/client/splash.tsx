import './index.css';

import { context, requestExpandedMode } from '@devvit/web/client';
import { StrictMode, useEffect, useState, type MouseEvent } from 'react';
import { createRoot } from 'react-dom/client';
import type { InitResponse } from '../shared/api';
import { baseCardsFor, dayKeyOf, editionLabel, isDayKey, paletteFor } from '../shared/game';
import { api, clock } from './lib';
import { EmptyLine, MiniLine } from './Line';
import { Arrow, DayArt, Masthead, useDayPalette } from './ui';

const postDay = (): string => {
  const data = context?.postData as { dayKey?: unknown } | undefined;
  return isDayKey(data?.dayKey) ? data.dayKey : dayKeyOf(clock());
};

/**
 * The feed card. Thematic art only: it never shows today's placements, because seeing the
 * crowd before you play would give your guess away.
 */
export const Splash = () => {
  const day = postDay();
  const [info, setInfo] = useState<InitResponse | null>(null);
  useDayPalette(day);

  useEffect(() => {
    api<InitResponse>('/api/init').then(setInfo).catch(() => setInfo(null));
  }, []);

  // Bundled cards render instantly; the server's copy (which may hold a Card Lab card) replaces them.
  const cards = info?.cards ?? baseCardsFor(day);
  const card = cards[0]!;
  const mine = info?.mine ?? null;
  const done = mine?.complete ? mine : null;
  const players = info?.players ?? null;
  const isToday = info?.isToday ?? true;

  // after you play: one picture of your day, your orange shirt against the crowd on the biggest split (or the busiest card)
  const pic = (() => {
    if (!done || !info?.crowds) return null;
    let i = info.civilWar?.index ?? -1;
    if (i < 0) i = info.crowds.reduce((b, c, k) => (c.n > (info.crowds![b]?.n ?? 0) ? k : b), 0);
    const crowd = info.crowds[i];
    const p = done.plays[i];
    const c = cards[i];
    if (!crowd || !p || !c) return null;
    return { crowd, take: p.take, subject: c.subject, label: info.civilWar ? 'Biggest split' : `Card ${i + 1}` };
  })();

  const play = (e: MouseEvent<HTMLButtonElement>) => requestExpandedMode(e.nativeEvent, 'game');

  const crowdLine =
    players === null
      ? '5 cards · about 2 minutes'
      : players === 0
        ? 'Be the first to hang a take.'
        : `${players.toLocaleString('en-US')} ${players === 1 ? 'person has' : 'people have'} played ${isToday ? 'today' : 'this day'} · 5 cards`;

  return (
    <main className="h-[100dvh] flex flex-col max-w-[560px] mx-auto overflow-hidden">
      <div className="px-5">
        <Masthead meta={editionLabel(day)} sound={false} />
      </div>
      <DayArt day={day} className="flex-1 min-h-[56px] max-h-[100px]" />

      <div className="px-5 pt-4 pb-4 flex flex-col">
        {done ? (
          <>
            <div className="eyebrow">Your result · 5 / 5</div>
            <div className="display text-[clamp(30px,9vw,40px)] leading-[1] mt-2">{done.archetype?.name ?? 'Done'}.</div>
            <p className="text-[16px] mt-2 mb-0">
              <b>{done.total} / 600</b> · {done.final ? 'Final' : 'Provisional'}
            </p>
            {pic && (
              <div className="mt-3">
                <div className="-mx-5">
                  <MiniLine hist={pic.crowd.hist} median={pic.crowd.median} n={pic.crowd.n} you={pic.take} colors={paletteFor(day).crowd} />
                </div>
                <p className="text-[14px] muted mt-1.5 mb-0 line-clamp-1">
                  {pic.label}: {pic.subject} · you {pic.take}, middle {Math.round(pic.crowd.median)}
                </p>
              </div>
            )}
          </>
        ) : (
          <>
            <div className="eyebrow">{isToday ? 'Today’s first card' : 'This day’s first card'}</div>
            <h1 className="display text-[clamp(26px,7.6vw,36px)] leading-[1.04] m-0 mt-2 line-clamp-3">{card.subject}</h1>
            <p className="text-[16px] mt-2.5 mb-0">Hang your take. Guess the crowd’s middle.</p>
            <div className="-mx-5 mt-3">
              <EmptyLine left={card.left} right={card.right} />
            </div>
          </>
        )}
        <p className="text-[14px] muted mt-1.5 mb-0">{crowdLine}</p>
      </div>

      <div className="px-5 pb-4 mt-auto">
        <button type="button" onClick={play} className="btn btn-primary w-full">
          <span>{done ? 'See my result' : mine && mine.plays.length > 0 ? 'Finish my cards' : 'Hang my take'}</span>
          <Arrow />
        </button>
      </div>
    </main>
  );
};

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <Splash />
  </StrictMode>
);
