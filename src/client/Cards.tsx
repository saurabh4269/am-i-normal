import { useEffect, useState } from 'react';
import type { DaysResponse, DrawerCard } from '../shared/api';
import { api } from './lib';

/**
 * Collectible verdict cards (art: explore/flux-round6/am-i-normal, converted to public/art/card-<id>.webp).
 * The art bakes in a sample "No.0x" badge; we cover it and print the real edition number, score and date in code.
 */
const BADGE: Record<string, { x: number; y: number }> = {
  telepath: { x: 18, y: 12 },
  'secret-normie': { x: 14, y: 9.2 },
  'certified-weird': { x: 19.5, y: 13.6 },
  'fence-sitter': { x: 18.6, y: 12.6 },
};
const cardSrc = (id: string) => `/art/card-${BADGE[id] ? id : 'telepath'}.webp`;

const shortDate = (day: string) =>
  new Date(`${day}T00:00:00Z`)
    .toLocaleString('en-US', {
      month: 'short',
      day: 'numeric',
      timeZone: 'UTC',
    })
    .toUpperCase();

const Face = ({
  id,
  number,
  small = false,
}: {
  id: string;
  number: number;
  small?: boolean;
}) => {
  const b = BADGE[id] ?? BADGE.telepath!;
  return (
    <div
      className="relative w-full aspect-[3/4]"
      style={{ containerType: 'inline-size' }}
    >
      <img
        className="block w-full h-full"
        src={cardSrc(id)}
        alt=""
        draggable={false}
      />
      <div
        className="absolute flex items-center justify-center rounded-full mono"
        style={{
          left: `${b.x}%`,
          top: `${b.y}%`,
          width: '17%',
          aspectRatio: '1',
          transform: 'translate(-50%, -50%)',
          background: '#fffae9',
          border: `${small ? 2 : 3}px solid var(--ink)`,
          fontSize: small ? '5.5cqw' : '5.6cqw',
          lineHeight: 1,
          color: 'var(--ink)',
        }}
      >
        No.{number}
      </div>
    </div>
  );
};

/** Provisional title while the card is face down: from the player's own answers only (see leanFor). */
export const LeanTag = ({
  name,
  why,
  compact = false,
}: {
  name: string;
  why?: string;
  compact?: boolean;
}) => (
  <div className="framed px-3 py-2 mt-3" style={{ background: '#fffae9' }}>
    <div className="mono text-[12px] tracking-[0.06em]">
      LEANING · PROVISIONAL
    </div>
    <div
      className={`display leading-[1] mt-1 ${compact ? 'text-[22px]' : 'text-[28px]'}`}
    >
      {name}
    </div>
    {!compact && (
      <p className="text-[14px] leading-snug mt-1 mb-0">
        {why ? `${why} ` : ''}From your own five answers. The real card comes
        with the crowd.
      </p>
    )}
  </div>
);

/** A finished day whose card waits for the crowd: the lavender card back, face down, with the real edition number. */
export const CardBack = ({
  number,
  small = false,
}: {
  number: number;
  small?: boolean;
}) => (
  <div
    className="relative w-full aspect-[3/4] framed flex flex-col items-center justify-center gap-1"
    style={{
      containerType: 'inline-size',
      background:
        'repeating-linear-gradient(-45deg, var(--lav) 0 14px, #b391f0 14px 28px)',
    }}
  >
    <span
      className="mono rounded-full flex items-center justify-center"
      style={{
        width: '42%',
        aspectRatio: '1',
        background: '#fffae9',
        border: `${small ? 2 : 3}px solid var(--ink)`,
        fontSize: '16cqw',
        lineHeight: 1,
      }}
    >
      ?
    </span>
    <span
      className="mono"
      style={{
        fontSize: small ? '11cqw' : '9cqw',
        background: '#fffae9',
        padding: '1px 6px',
        border: '2px solid var(--ink)',
      }}
    >
      No.{number}
    </span>
  </div>
);

/** The day's verdict card, flipped in. Score and date ride on a tag under the card. */
export const VerdictCard = ({
  id,
  name,
  number,
  day,
  score,
  flip = true,
}: {
  id: string;
  name: string;
  number: number;
  day: string;
  score: string;
  flip?: boolean;
}) => (
  <figure
    className="m-0 self-center w-[min(50vw,205px)]"
    aria-label={`${name} card, No. ${number}, ${shortDate(day)}, ${score}`}
  >
    <div className="flip-wrap">
      <div className={`flip-inner ${flip ? 'flipping' : ''}`}>
        <div className="flip-face">
          <Face id={id} number={number} />
        </div>
        <div className="flip-face flip-back framed" aria-hidden="true" />
      </div>
    </div>
    <figcaption className="tag-score mono">
      {score} · {shortDate(day)}
    </figcaption>
  </figure>
);

// ---------- your drawer: every card you've earned, fanned like a hand ----------

let cache: Promise<DaysResponse | null> | null = null;
/** /api/days, fetched once per page for both the drawer and the week strip. */
export const loadDays = () =>
  (cache ??= api<DaysResponse>('/api/days').catch(() => null));

export const Drawer = () => {
  const [cards, setCards] = useState<DrawerCard[] | null>(null);
  const [open, setOpen] = useState<number | null>(null);
  useEffect(() => {
    void loadDays().then((d) => setCards(d?.drawer ?? []));
  }, []);
  if (!cards) return null;
  const n = cards.length;
  const shown = cards.slice(-7);
  const pick = open === null ? null : shown[open];
  return (
    <section className="pt-6">
      <div className="flex items-baseline justify-between">
        <div className="eyebrow">Your drawer</div>
        <div className="mono text-[13px]">
          {n} {n === 1 ? 'card' : 'cards'}
          {cards.some((c) => c.pending)
            ? ` · ${cards.filter((c) => c.pending).length} face down`
            : ''}
        </div>
      </div>
      {n === 0 ? (
        <p className="text-[15px] mt-2 mb-0">
          Your first card lands here once a day settles or the crowd arrives.
          One card a day.
        </p>
      ) : (
        <>
          <div className="fan mt-3" role="list">
            {shown.map((c, i) => {
              const mid = (shown.length - 1) / 2;
              const rot =
                shown.length === 1
                  ? -3
                  : (i - mid) * Math.min(10, 36 / shown.length);
              const dx = (i - mid) * Math.min(52, 190 / shown.length);
              return (
                <button
                  key={c.day}
                  type="button"
                  role="listitem"
                  className="fan-card"
                  aria-label={
                    c.pending
                      ? `No. ${c.number}, face down until the crowd arrives`
                      : `${c.name}, No. ${c.number}, ${c.total} of 600${c.final ? '' : ', provisional'}`
                  }
                  aria-pressed={open === i}
                  style={{
                    transform: `translateX(${dx}px) rotate(${rot}deg) translateY(${open === i ? -18 : Math.abs(i - mid) * 4}px)`,
                    zIndex: open === i ? 20 : i,
                  }}
                  onClick={() => setOpen(open === i ? null : i)}
                >
                  {c.pending ? (
                    <CardBack number={c.number} small />
                  ) : (
                    <Face id={c.id} number={c.number} small />
                  )}
                </button>
              );
            })}
          </div>
          <p className="text-[14px] text-center mt-1 mb-0 min-h-[20px]">
            {pick?.pending ? (
              <>
                <b>No. {pick.number}</b> · face down
                {pick.lean ? <> · leaning {pick.lean} (provisional)</> : null}.
                It flips when a second player arrives.
              </>
            ) : pick ? (
              <>
                <b>{pick.name}</b> · No. {pick.number} · {pick.total} / 600
                {pick.final ? '' : ' (provisional)'}
              </>
            ) : (
              'Tap a card. A new one every day you play.'
            )}
          </p>
        </>
      )}
    </section>
  );
};

/** One reaction sticker on a reveal (art cut from the round-6 sticker sheet). */
export type StickerKind = 'omg' | 'normal' | 'weirdo';
export const Sticker = ({
  kind,
  className = '',
}: {
  kind: StickerKind;
  className?: string;
}) => (
  <img
    className={`sticker ${className}`}
    src={`/art/sticker-${kind}.webp`}
    alt={kind === 'omg' ? 'OMG!' : kind === 'normal' ? 'So normal' : 'Weirdo'}
  />
);
