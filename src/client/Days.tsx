import { navigateTo } from '@devvit/web/client';
import { useEffect, useState } from 'react';
import type {
  DaysResponse,
  LabResponse,
  YesterdayResponse,
} from '../shared/api';
import { dayNumber, paletteFor } from '../shared/game';
import { api } from './lib';
import { MiniLine, fmtMedian } from './Line';
import { loadDays } from './Cards';

const weekday = (day: string) =>
  new Date(`${day}T00:00:00Z`).toLocaleString('en-US', {
    weekday: 'short',
    timeZone: 'UTC',
  });
const takes = (n: number) =>
  n === 0 ? 'No takes yet' : `${n} ${n === 1 ? 'take' : 'takes'}`;

/** Yesterday's biggest split (or, below six takes, its busiest card) with its real middle. Hidden with no data. */
export const YesterdayStrip = ({
  onOpen,
  isToday,
}: {
  onOpen: () => void;
  isToday: boolean;
}) => {
  const [y, setY] = useState<YesterdayResponse | null>(null);
  useEffect(() => {
    api<YesterdayResponse>('/api/yesterday')
      .then(setY)
      .catch(() => setY(null));
  }, []);
  if (!y) return null;
  let index = y.civilWar?.index ?? -1;
  if (index < 0) {
    let best = 0;
    y.crowds.forEach((c, i) => {
      if (c.n > best) {
        best = c.n;
        index = i;
      }
    });
  }
  const card = y.cards[index];
  const crowd = y.crowds[index];
  if (!card || !crowd || crowd.n === 0) return null;
  return (
    <section className="pt-6">
      <div className="eyebrow">
        {isToday ? 'Yesterday’s drawer' : 'The day before'} · No. {y.number}
      </div>
      <button
        type="button"
        className="w-full text-left bg-transparent border-0 p-0 mt-2 cursor-pointer"
        onClick={onOpen}
      >
        <div className="text-[18px] font-[650] leading-snug">
          {card.subject}
        </div>
        <div className="framed overflow-hidden mt-2">
          <MiniLine
            hist={crowd.hist}
            median={crowd.median}
            n={crowd.n}
            colors={paletteFor(y.day).crowd}
          />
        </div>
        <div className="text-[15px] mt-2">
          {y.civilWar ? 'Its biggest split' : 'Its busiest card'} · middle{' '}
          <b>{fmtMedian(crowd.median)}</b> · {takes(crowd.n)}
          <span className="underline underline-offset-4 decoration-[1.5px] ml-2 font-[650]">
            See all five
          </span>
        </div>
      </button>
    </section>
  );
};

/** Names tomorrow's player-pitched card, only when a mod has actually approved one. */
export const TomorrowTeaser = ({ isToday }: { isToday: boolean }) => {
  const [lab, setLab] = useState<LabResponse | null>(null);
  useEffect(() => {
    if (!isToday) return;
    api<LabResponse>('/api/lab')
      .then(setLab)
      .catch(() => setLab(null));
  }, [isToday]);
  const next = lab?.approved[0];
  if (!isToday || !next) return null;
  return (
    <section className="pt-6">
      <div className="eyebrow">Tomorrow’s line</div>
      <p className="text-[18px] leading-snug mt-2 mb-0">
        Includes a card pitched by <b>u/{next.author}</b>: “{next.subject}”
      </p>
    </section>
  );
};

/** The last seven days as a row of little lines; each opens that day's post. */
export const PastLines = () => {
  const [d, setD] = useState<DaysResponse | null>(null);
  useEffect(() => {
    void loadDays().then(setD);
  }, []);
  if (!d || d.days.length < 2) return null;
  const days = d.days.slice().reverse();
  return (
    <section className="pt-6">
      <div className="flex items-baseline justify-between mb-2">
        <div className="eyebrow">This week’s drawers</div>
        <div className="mono text-[12px]" aria-hidden="true">
          {days.length} days · swipe →
        </div>
      </div>
      <ul
        className="flex gap-3 overflow-x-auto list-none"
        style={{
          scrollSnapType: 'x mandatory',
          overscrollBehaviorX: 'contain',
          margin: '0 -20px',
          padding: '0 20px 8px',
          scrollPaddingLeft: 20,
          maskImage: 'linear-gradient(to right, #000 82%, transparent)',
          WebkitMaskImage: 'linear-gradient(to right, #000 82%, transparent)',
        }}
      >
        {days.map((x) => {
          const body = (
            <>
              <div className="text-[13px] font-[650]">
                No. {dayNumber(x.day)} · {weekday(x.day)}
                {x.current ? ' · this post' : ''}
              </div>
              <div className="mt-1.5 framed overflow-hidden">
                <MiniLine
                  hist={x.crowd.hist}
                  median={x.crowd.median}
                  n={x.crowd.n}
                  colors={paletteFor(x.day).crowd}
                />
              </div>
              <div className="text-[13px] muted mt-1.5">
                {x.crowd.n > 0 ? `Middle ${fmtMedian(x.crowd.median)} · ` : ''}
                {takes(x.crowd.n)}
              </div>
              <div className="text-[14px] font-[600] leading-snug mt-1 line-clamp-2">
                {x.subject}
              </div>
            </>
          );
          return (
            <li
              key={x.day}
              className="shrink-0 w-[150px]"
              style={{ scrollSnapAlign: 'start' }}
            >
              {x.url && !x.current ? (
                <button
                  type="button"
                  className="text-left bg-transparent border-0 p-0 cursor-pointer w-full"
                  onClick={() => navigateTo(x.url!)}
                  aria-label={`Open line number ${x.number}: ${x.subject}`}
                >
                  {body}
                </button>
              ) : (
                <div className={x.current ? '' : 'opacity-70'}>{body}</div>
              )}
            </li>
          );
        })}
      </ul>
    </section>
  );
};
