import './index.css';

import { context, requestExpandedMode } from '@devvit/web/client';
import { StrictMode, useEffect, useState, type MouseEvent } from 'react';
import { createRoot } from 'react-dom/client';
import type { InitResponse } from '../shared/api';
import {
  baseCardsFor,
  dayKeyOf,
  editionLabel,
  isDayKey,
  paletteFor,
  leanFor,
} from '../shared/game';
import { api, clock } from './lib';
import { EmptyLine, MiniLine } from './Line';
import {
  Arrow,
  DayArt,
  Masthead,
  editionStatus,
  settlesAt,
  useDayPalette,
} from './ui';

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
    api<InitResponse>('/api/init')
      .then(setInfo)
      .catch(() => setInfo(null));
  }, []);

  // Bundled cards render instantly; the server's copy (which may hold a Card Lab card) replaces them.
  const cards = info?.cards ?? baseCardsFor(day);
  const card = cards[0]!;
  const mine = info?.mine ?? null;
  const done = mine?.complete ? mine : null;
  const players = info?.players ?? null;
  const isToday = info?.isToday ?? true;
  // the same hold-back as the result screen: no title or score until someone else has played
  const pending = Boolean(done && !done.final && (players ?? 0) <= 1);
  const lean = pending && done ? leanFor(done.plays) : null;

  // after you play: one picture of your day, your orange sock against the crowd on the biggest split (or the busiest card)
  const pic = (() => {
    if (!done || !info?.crowds) return null;
    let i = info.civilWar?.index ?? -1;
    if (i < 0)
      i = info.crowds.reduce(
        (b, c, k) => (c.n > (info.crowds![b]?.n ?? 0) ? k : b),
        0
      );
    const crowd = info.crowds[i];
    const p = done.plays[i];
    const c = cards[i];
    if (!crowd || !p || !c) return null;
    return {
      crowd,
      take: p.take,
      subject: c.subject,
      label: info.civilWar ? 'Biggest split' : `Card ${i + 1}`,
    };
  })();

  const play = (e: MouseEvent<HTMLButtonElement>) =>
    requestExpandedMode(e.nativeEvent, 'game');
  const practice = (e: MouseEvent<HTMLButtonElement>) => {
    try {
      localStorage.setItem('aminormal:intent', 'practice');
    } catch {
      // no storage: the game simply opens (practice is also offered on the first card and the result)
    }
    requestExpandedMode(e.nativeEvent, 'game');
  };

  const crowdLine =
    players === null
      ? '5 cards · about 2 minutes'
      : players === 0
        ? isToday
          ? `Be the first to air it out · settles ${settlesAt()}`
          : 'Be the first to air it out · still open'
        : `${players.toLocaleString('en-US')} ${players === 1 ? 'player' : 'players'} · ${info?.settled ? 'Settled' : editionStatus(false, isToday)}`;

  return (
    <main className="h-[100dvh] flex flex-col max-w-[440px] mx-auto overflow-hidden">
      <div className="px-5">
        <Masthead meta={editionLabel(day)} sound={false} />
      </div>
      <DayArt
        day={day}
        className={`flex-1 min-h-0 max-h-[190px] ${done ? '[@media(max-height:620px)]:hidden' : ''}`}
      />

      <div
        className={`px-5 pt-4 pb-4 flex flex-col ${done ? 'flex-1 justify-center' : ''}`}
      >
        {done ? (
          <>
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <div className="eyebrow">5 cards completed</div>
                <div className="display text-[clamp(30px,9vw,40px)] leading-[1] mt-2">
                  {pending ? 'First mark' : (done.archetype?.name ?? 'Done')}.
                </div>
              </div>
              <img
                className="framed w-[64px] h-[64px] object-cover shrink-0 hidden [@media(max-height:620px)]:block"
                src={`/art/puppet-${pending ? 'shrug' : 'smug'}.webp`}
                alt=""
                style={{ background: '#FFE548' }}
              />
            </div>
            <p className="text-[16px] mt-2 mb-0">
              {pending ? (
                lean ? (
                  <>
                    Leaning <b>{lean.archetype.name}</b> · provisional, from
                    your answers. Scored when the crowd arrives.
                  </>
                ) : (
                  'Score pending: scored when the crowd arrives'
                )
              ) : (
                <>
                  <b>{done.total} / 600</b> ·{' '}
                  {done.final ? 'Final' : 'Provisional'}
                </>
              )}
            </p>
            {pic && (
              <div className="mt-3">
                <div className="framed overflow-hidden">
                  <MiniLine
                    hist={pic.crowd.hist}
                    median={pic.crowd.median}
                    n={pic.crowd.n}
                    you={pic.take}
                    colors={paletteFor(day).crowd}
                  />
                </div>
                <p className="text-[14px] muted mt-1.5 mb-0 line-clamp-1">
                  {pic.label}: {pic.subject}
                </p>
                <p className="text-[14px] font-[700] mt-0.5 mb-0">
                  you {pic.take} · middle {Math.round(pic.crowd.median)}
                  {pic.crowd.n === 1 ? ' · 1 take' : ` · ${pic.crowd.n} takes`}
                </p>
              </div>
            )}
          </>
        ) : (
          <>
            <div className="eyebrow">
              {isToday ? 'Today’s first card' : 'This day’s first card'}
            </div>
            <h1 className="display text-[clamp(26px,7.6vw,36px)] leading-[1.04] m-0 mt-2 line-clamp-3">
              {card.subject}
            </h1>
            <p className="text-[16px] mt-2.5 mb-0">
              Peg your take. Guess the crowd’s middle.
            </p>
            <div className="-mx-5 mt-3">
              <EmptyLine left={card.left} right={card.right} />
            </div>
          </>
        )}
        <p className="text-[14px] muted mt-1.5 mb-0">{crowdLine}</p>
      </div>

      <div className={`px-5 pb-4 ${done ? '' : 'mt-auto'}`}>
        {done ? (
          <div className="grid grid-cols-[1fr_auto] gap-2">
            <button
              type="button"
              onClick={play}
              className="btn btn-primary whitespace-nowrap min-w-0 max-[360px]:text-[16px]"
            >
              <span>See my result</span>
              <Arrow />
            </button>
            <button
              type="button"
              onClick={practice}
              className="btn btn-quiet px-4 whitespace-nowrap max-[360px]:text-[15px] max-[360px]:px-3"
            >
              Practice card
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-[1fr_auto] gap-2">
            <button
              type="button"
              onClick={play}
              className="btn btn-primary whitespace-nowrap min-w-0 max-[360px]:text-[16px]"
            >
              <span>
                {mine && mine.plays.length > 0
                  ? 'Finish my cards'
                  : 'Air it out'}
              </span>
              <Arrow />
            </button>
            {info?.warmup && (
              <button
                type="button"
                onClick={practice}
                className="btn btn-quiet px-4 whitespace-nowrap max-[360px]:text-[15px] max-[360px]:px-3"
              >
                Practice card
              </button>
            )}
          </div>
        )}
      </div>
    </main>
  );
};

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <Splash />
  </StrictMode>
);
