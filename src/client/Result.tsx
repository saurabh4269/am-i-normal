import {
  context,
  navigateTo,
  showLoginPrompt,
  showShareSheet,
  showToast,
} from '@devvit/web/client';
import { useEffect, useState, type ReactNode } from 'react';
import { reducedMotion, stamp } from './fx';
import type {
  CardPlay,
  CivilWar,
  CommentResponse,
  Crowd,
  InitResponse,
  LeaderRow,
  PlayerStats,
  Standing,
} from '../shared/api';
import {
  BOSS_INDEX,
  CIVIL_WAR_MIN,
  archetypeFor,
  describeValue,
  leanFor,
  shareNear,
  unpackHist,
  type Card,
} from '../shared/game';
import { api } from './lib';
import { InlineShirt, Line } from './Line';
import { Arrow, editionStatus, settlesAt } from './ui';
import { CardBack, Drawer, LeanTag, VerdictCard } from './Cards';
import { PastLines, TomorrowTeaser, YesterdayStrip } from './Days';

export type ResultModel = {
  day: string;
  number: number;
  isToday: boolean;
  cards: Card[];
  plays: CardPlay[];
  crowds: Crowd[];
  total: number;
  archetype: { id?: string; name: string; line: string };
  final: boolean;
  /** 'scored' = your counted run; 'guest' = logged out; 'practice' = replay. */
  kind: 'scored' | 'guest' | 'practice';
  players: number;
  standing: Standing | null;
  split: CivilWar | null;
  top: LeaderRow[];
  stats: PlayerStats | null;
  sharedResult: boolean;
  defended: boolean;
  defendedUrl: string | null;
  username: string | null;
};

export const modelFromState = (s: InitResponse): ResultModel | null => {
  if (!s.mine?.complete || !s.crowds) return null;
  return {
    day: s.day,
    number: s.number,
    isToday: s.isToday,
    cards: s.cards,
    plays: s.mine.plays,
    crowds: s.crowds,
    total: s.mine.total,
    archetype: s.mine.archetype ?? { name: 'Telepath', line: '' },
    final: s.mine.final,
    kind: 'scored',
    players: s.standing?.players ?? s.players,
    standing: s.standing,
    split: s.civilWar,
    top: s.top,
    stats: s.stats,
    sharedResult: s.mine.sharedResult,
    defended: s.mine.defended,
    defendedUrl: s.mine.defendedUrl ?? null,
    username: s.username,
  };
};

export const modelFromLocal = (
  s: InitResponse,
  plays: CardPlay[],
  crowds: Crowd[],
  kind: 'guest' | 'practice'
): ResultModel => ({
  day: s.day,
  number: s.number,
  isToday: s.isToday,
  cards: s.cards,
  plays,
  crowds,
  total: plays.reduce((a, p) => a + p.score, 0),
  archetype: archetypeFor(
    plays,
    crowds.map((c) => c.median)
  ),
  final: false,
  kind,
  players: s.players,
  standing: null,
  split: s.civilWar,
  top: s.top,
  stats: s.stats,
  sharedResult: true,
  defended: true,
  defendedUrl: null,
  username: s.username,
});

/** The word the verdict crosses out. Everyone came to ask "Am I normal?"; the normie came expecting "weird". */
const struckFor = (id: string | undefined) =>
  id === 'secret-normie' || id === 'fence-sitter' ? 'Weird?' : 'Normal?';

const shareText = (m: ResultModel) =>
  `Am I Normal? #${m.number} · ${m.archetype.name} · ${m.total}/600${m.final ? '' : ' (provisional)'}. My five reads: ${m.plays.map((p) => p.score).join(', ')}.`;

const resultLine = (m: ResultModel) =>
  `Am I Normal? #${m.number} · ${m.archetype.name} · ${m.total}/600 ${m.final ? '' : '(provisional)'}\n\nMy five reads: ${m.plays.map((p) => p.score).join(' · ')}`;

const STORY = ['verdict', 'reads', 'split', 'tomorrow'] as const;

/** A full-screen story card: progress at the top, one idea in the middle, one primary action at the bottom. */
const Story = ({
  at,
  onSkip,
  children,
  cta,
  jolt = false,
}: {
  jolt?: boolean;
  at: number;
  onSkip: () => void;
  children: ReactNode;
  cta: ReactNode;
}) => (
  <div
    className={`flex flex-col min-h-[calc(100dvh-64px)] pt-3 pb-1 ${jolt ? 'jolt' : ''}`}
    key={at}
  >
    <div className="flex items-center gap-3">
      <div
        className="flex gap-1.5 flex-1"
        aria-label={`Card ${at + 1} of ${STORY.length}`}
      >
        {STORY.map((k, i) => (
          <span
            key={k}
            className="h-[4px] flex-1 rounded-full"
            style={{
              background: i <= at ? 'var(--ink)' : 'rgba(21,63,67,0.18)',
            }}
          />
        ))}
      </div>
      <button
        type="button"
        className="text-[13px] font-[650] underline underline-offset-4 bg-transparent border-0 p-1 cursor-pointer text-[var(--ink)]"
        onClick={onSkip}
      >
        Skip to summary
      </button>
    </div>
    <div className="flex flex-col flex-1 justify-center py-6 rise">
      {children}
    </div>
    <div className="flex flex-col gap-1">{cta}</div>
  </div>
);

const Primary = ({
  children,
  onClick,
}: {
  children: ReactNode;
  onClick: () => void;
}) => (
  <button type="button" className="btn btn-primary w-full" onClick={onClick}>
    <span>{children}</span>
    <Arrow />
  </button>
);

const TextLink = ({
  children,
  onClick,
}: {
  children: ReactNode;
  onClick: () => void;
}) => (
  <button type="button" className="link self-center" onClick={onClick}>
    {children}
  </button>
);

/** One read: a short rope, the crowd middle as a dashed tick, your striped guess where you put it. */
const ReadRow = ({ i, m }: { i: number; m: ResultModel }) => {
  const c = m.cards[i]!;
  const p = m.plays[i]!;
  const crowd = m.crowds[i]!;
  // practice scores against the real crowd (your own real take counts); a scored first take waits for a second player
  const pending = crowd.n === 0 || (crowd.n <= 1 && m.kind !== 'practice');
  const x = (v: number) => 14 + v * 2.72;
  return (
    <div className="flex items-center gap-3">
      <div className="flex-1 min-w-0">
        <div className="text-[14px] font-[650] leading-snug line-clamp-2">
          {i === BOSS_INDEX ? '★ ' : ''}
          {c.subject}
        </div>
        <svg
          viewBox="0 0 300 40"
          className="w-full block mt-0.5"
          aria-hidden="true"
        >
          <path
            d="M14 10 H286"
            fill="none"
            stroke="var(--rope)"
            strokeWidth={2}
          />
          {crowd.n > 0 && (
            <line
              x1={x(crowd.median)}
              x2={x(crowd.median)}
              y1={2}
              y2={38}
              stroke="var(--ink)"
              strokeWidth={1.6}
              strokeDasharray="3 3"
            />
          )}
          <g transform={`translate(${x(p.guess)} 10) scale(0.62)`}>
            <InlineShirt kind="guess" />
          </g>
        </svg>
      </div>
      <div
        className="num text-[24px] w-[64px] text-right"
        style={pending ? { color: 'var(--ink-2)' } : undefined}
      >
        {pending ? (
          <span className="mono text-[12px]">waiting</span>
        ) : (
          `+${p.score}`
        )}
      </div>
    </div>
  );
};

export const Result = ({
  m,
  fresh = true,
  onPractice,
  onYesterday,
  onLab,
  onCommented,
}: {
  m: ResultModel;
  fresh?: boolean;
  onPractice: () => void;
  onYesterday: () => void;
  onLab: () => void;
  onCommented: (kind: 'result' | 'defend', url?: string) => void;
}) => {
  const [at, setAt] = useState(fresh ? 0 : STORY.length);
  const [sheet, setSheet] = useState<'result' | 'defend' | null>(null);
  const scored = m.kind === 'scored';
  const pending = !m.final && m.players <= 1 && m.kind !== 'practice';
  // the result is always lemon (the Sock Drawer house colour); the day's colour returns when you leave
  useEffect(() => {
    document.documentElement.dataset.house = '1';
    return () => {
      delete document.documentElement.dataset.house;
    };
  }, []);
  // the verdict lands like a rubber stamp as the marker strikes "Weird?" (and the page jolts, if motion is allowed)
  const [jolt, setJolt] = useState(false);
  useEffect(() => {
    if (at !== 0 || pending) return;
    const t = window.setTimeout(() => {
      stamp();
      if (!reducedMotion()) setJolt(true);
    }, 860);
    const u = window.setTimeout(() => setJolt(false), 1080);
    return () => {
      window.clearTimeout(t);
      window.clearTimeout(u);
    };
  }, [at, pending]);

  const go = (n: number) => {
    setAt(n);
    window.scrollTo({ top: 0 });
  };
  const next = () => go(at + 1);
  const skip = () => go(STORY.length);

  const share = () => {
    showShareSheet({ title: 'Am I Normal?', text: shareText(m) }).catch(() =>
      showToast('Sharing isn’t available here')
    );
  };
  const openSheet = (kind: 'result' | 'defend') => {
    if (!m.username) {
      showLoginPrompt();
      return;
    }
    setSheet(kind);
  };

  // the card worth arguing about: the day's split, else where you stood furthest from the crowd
  const far = m.plays.reduce(
    (best, p, i) => {
      const c = m.crowds[i];
      // with no crowd yet, your boldest take is the one furthest from the fence (50)
      const d = Math.abs(p.take - (c && c.n > 1 ? c.median : 50));
      return d > best.d ? { i, d } : best;
    },
    { i: 0, d: -1 }
  );
  const focusIndex = m.split ? m.split.index : far.i;
  const focusCard = m.cards[focusIndex];
  const focusCrowd = m.crowds[focusIndex];
  const focusPlay = m.plays[focusIndex];

  const sheetEl = sheet && (
    <CommentSheet
      kind={sheet}
      m={m}
      onClose={() => setSheet(null)}
      onDone={(url) => {
        onCommented(sheet, url);
        setSheet(null);
      }}
    />
  );

  const puppet = pending
    ? 'shrug'
    : m.archetype.id === 'certified-weird'
      ? 'gasp'
      : 'smug';
  const lean = pending && m.kind === 'scored' ? leanFor(m.plays) : null;
  const verdictBlock = (size: 'story' | 'hub') => (
    <>
      {!pending && (
        <div className="relative inline-block self-start" aria-hidden="true">
          <span
            className={`display leading-none ${size === 'story' ? 'text-[clamp(28px,8vw,36px)]' : 'text-[28px]'}`}
            style={{ color: 'var(--ink-2)', opacity: 0.6 }}
          >
            {struckFor(m.archetype.id)}
          </span>
          <svg
            className="absolute left-[-4%] top-[36%] w-[108%] h-[0.5em] overflow-visible"
            viewBox="0 0 100 10"
            preserveAspectRatio="none"
          >
            <path
              className="marker"
              pathLength={1}
              d="M1 6 C 20 3, 45 7, 62 4.5 S 90 3.5, 99 5.5"
              fill="none"
              stroke="var(--marker)"
              strokeWidth={size === 'story' ? 6 : 4}
              strokeLinecap="round"
              vectorEffect="non-scaling-stroke"
            />
          </svg>
        </div>
      )}
      <h1
        className={`display leading-[0.92] tracking-[-0.045em] m-0 mt-1 ${size === 'story' ? 'text-[clamp(44px,13vw,60px)]' : 'text-[40px]'}`}
      >
        {pending ? 'First mark.' : `${m.archetype.name}.`}
      </h1>
      {pending && lean && (
        <LeanTag
          name={lean.archetype.name}
          why={lean.why}
          compact={size === 'hub'}
        />
      )}
    </>
  );

  // ----- the story -----
  if (at === 0) {
    return (
      <Story
        jolt={jolt}
        at={0}
        onSkip={skip}
        cta={<Primary onClick={next}>Next: your five reads</Primary>}
      >
        <div className="eyebrow mb-3">
          {m.kind === 'practice'
            ? 'Practice run · not counted'
            : m.kind === 'guest'
              ? 'Not saved · you’re logged out'
              : '5 cards completed'}
        </div>
        {pending && scored ? (
          <div
            className="self-center w-[min(40vw,150px)] mb-4 pop-in"
            style={{ filter: 'drop-shadow(4px 4px 0 var(--ink))' }}
            aria-hidden="true"
          >
            <CardBack number={m.number} />
          </div>
        ) : pending ? (
          <img
            className="framed self-center w-[min(62vw,240px)] aspect-square object-cover mb-4 pop-in"
            src={`/art/puppet-${puppet}.webp`}
            alt=""
            style={{ background: '#FFE548' }}
          />
        ) : null}
        {verdictBlock('story')}
        {!pending && (
          <div className="mt-4 flex flex-col">
            <VerdictCard
              id={m.archetype.id ?? 'telepath'}
              name={m.archetype.name}
              number={m.number}
              day={m.day}
              score={`${m.total} / 600`}
            />
          </div>
        )}
        {pending ? (
          <p className="text-[19px] leading-snug mt-5 mb-0">
            {scored
              ? `Card No. ${m.number} is in your drawer, face down. It flips to your real title and score when a second player arrives.`
              : 'Your title and score arrive with the crowd. Check back later.'}
          </p>
        ) : (
          <>
            <p className="text-[17px] leading-snug mt-4 mb-0">
              {m.archetype.line}
            </p>
          </>
        )}
        <div className="text-[14px] font-[600] mt-3">
          {m.kind === 'scored'
            ? editionStatus(m.final, m.isToday)
            : m.kind === 'practice'
              ? 'Practice: your real score is unchanged'
              : 'Log in to keep a score'}
        </div>
        {m.kind === 'guest' && (
          <button
            type="button"
            className="link self-start"
            onClick={() => showLoginPrompt()}
          >
            Log in to play for real
          </button>
        )}
      </Story>
    );
  }

  if (at === 1) {
    return (
      <Story
        at={1}
        onSkip={skip}
        cta={
          <Primary onClick={next}>
            {m.split
              ? m.isToday
                ? 'Next: today’s biggest split'
                : 'Next: the biggest split'
              : (focusCrowd?.n ?? 0) <= 1
                ? 'Next: your boldest take'
                : 'Next: your furthest take'}
          </Primary>
        }
      >
        <h2 className="display text-[34px] leading-none m-0">
          Your five reads
        </h2>
        <p className="text-[15px] muted mt-2 mb-4">
          Striped sock: your guess. Dashed line: the crowd’s middle
          {m.kind !== 'practice' &&
          m.plays.some((_, i) => (m.crowds[i]?.n ?? 0) <= 1)
            ? ' so far. A score waits for a second take.'
            : '.'}
        </p>
        <div className="flex flex-col gap-3">
          {m.plays.map((_, i) => (
            <ReadRow key={i} i={i} m={m} />
          ))}
        </div>
      </Story>
    );
  }

  if (at === 2 && focusCard && focusCrowd && focusPlay) {
    const cta =
      scored && !m.defended ? (
        <>
          <Primary onClick={next}>Next: tomorrow</Primary>
          <TextLink onClick={() => openSheet('defend')}>
            Defend your take in the comments
          </TextLink>
        </>
      ) : scored && m.defended ? (
        <>
          <Primary
            onClick={() =>
              navigateTo(
                m.defendedUrl ??
                  (context.postId
                    ? `https://www.reddit.com/comments/${context.postId.replace(/^t3_/, '')}/`
                    : 'https://www.reddit.com/')
              )
            }
          >
            {m.defendedUrl ? 'View my comment' : 'See the comments'}
          </Primary>
          <TextLink onClick={next}>Next: tomorrow</TextLink>
        </>
      ) : (
        <Primary onClick={next}>Next: tomorrow</Primary>
      );
    return (
      <>
        <Story at={2} onSkip={skip} cta={cta}>
          <div className="eyebrow">
            {m.split
              ? m.isToday
                ? 'Today’s biggest split'
                : 'This day’s biggest split'
              : (focusCrowd.n ?? 0) <= 1
                ? 'Your boldest take'
                : 'Where you stood furthest from the crowd'}
          </div>
          <h2 className="display text-[30px] leading-[1.04] m-0 mt-2">
            {focusCard.subject}
          </h2>
          {focusCard.author && (
            <div className="text-[14px] font-[650] mt-1.5">
              Pitched by u/{focusCard.author}
            </div>
          )}
          <div className="mt-4">
            <Line
              take={focusPlay.take}
              guess={focusPlay.guess}
              phase="revealed"
              animate={false}
              reveal={{
                hist: focusCrowd.hist,
                median: focusCrowd.median,
                n: focusCrowd.n,
                includesYou: true,
              }}
              left={focusCard.left}
              right={focusCard.right}
              subject={focusCard.subject}
            />
          </div>
          {!m.split && (
            <p className="text-[14px] muted mt-3 mb-0">
              The biggest split appears once a card has {CIVIL_WAR_MIN} takes.
            </p>
          )}
        </Story>
        {sheetEl}
      </>
    );
  }

  if (at <= 3) {
    const streak = m.stats?.streak ?? 0;
    return (
      <Story
        at={3}
        onSkip={skip}
        cta={
          <>
            <Primary onClick={onLab}>Pitch tomorrow’s card</Primary>
            <div className="flex justify-center gap-6">
              <TextLink onClick={onPractice}>Practice run</TextLink>
              <TextLink onClick={skip}>To the summary</TextLink>
            </div>
          </>
        }
      >
        <div className="eyebrow">Tomorrow</div>
        {scored && streak > 0 ? (
          <div className="display text-[clamp(56px,17vw,80px)] leading-[0.92] mt-2">
            {streak}-day streak
          </div>
        ) : (
          <div className="display text-[clamp(44px,13vw,60px)] leading-[0.95] mt-2">
            New line at 00:00 UTC.
          </div>
        )}
        <img
          className="framed w-full aspect-[780/400] object-cover mt-4"
          src="/art/puppet-sleep.webp"
          alt=""
          style={{ background: '#FFE548' }}
        />
        <p className="text-[18px] leading-snug mt-4 mb-0">
          Next line goes up {settlesAt()} your time. Five new cards.
        </p>
        <TomorrowTeaser isToday={m.isToday} />
      </Story>
    );
  }

  // ----- the summary hub -----
  return (
    <div className="flex flex-col pb-8">
      <section className="pt-5">
        <div className="flex items-end gap-4">
          <div className="flex-1 flex flex-col">{verdictBlock('hub')}</div>
          <img
            className="framed w-[96px] h-[96px] object-cover shrink-0"
            src={`/art/puppet-${puppet}.webp`}
            alt=""
            style={{ background: '#FFE548' }}
          />
        </div>
        <div className="flex items-baseline justify-between gap-3 mt-3">
          <div className="num text-[28px]">
            {pending ? 'Score pending' : `${m.total} / 600`}
          </div>
          <button
            type="button"
            className="text-[14px] font-[650] underline underline-offset-4 bg-transparent border-0 p-1 cursor-pointer text-[var(--ink)]"
            onClick={() => go(0)}
          >
            Replay my story
          </button>
        </div>
        <div className="text-[14px] font-[600] mt-1">
          {m.kind === 'scored'
            ? editionStatus(m.final, m.isToday)
            : 'Not counted'}
        </div>
        <div className="mt-4">
          <Primary onClick={share}>Share my result</Primary>
        </div>
      </section>

      <Drawer />
      <PastLines />
      <YesterdayStrip isToday={m.isToday} onOpen={onYesterday} />

      {m.top.length >= 3 && (
        <section className="pt-6">
          <div className="eyebrow mb-2">
            {m.final ? 'Final top 3' : 'Best reads so far'}
          </div>
          <ol className="m-0 p-0 list-none border-t-[1.5px] border-[var(--line)]">
            {m.top.map((row) => (
              <li
                key={row.rank}
                className="flex items-center justify-between py-2.5 text-[16px] border-b border-[rgba(21,63,67,0.25)]"
              >
                <span className="truncate">
                  <span className="num mr-3">{row.rank}</span>u/{row.username}
                </span>
                <span className="num">{row.score}</span>
              </li>
            ))}
          </ol>
        </section>
      )}

      <section className="pt-6 flex flex-col gap-3">
        {scored && !m.defended ? (
          <button
            type="button"
            className="btn btn-quiet w-full"
            onClick={() => openSheet('defend')}
          >
            <span>Defend your take in the comments</span>
            <Arrow />
          </button>
        ) : (
          <button
            type="button"
            className="btn btn-quiet w-full"
            onClick={onPractice}
          >
            <span>Practice run</span>
            <Arrow />
          </button>
        )}
        <details className="more">
          <summary className="mono text-[13px] cursor-pointer py-2">
            More
          </summary>
          <div className="flex flex-wrap gap-x-6 pt-1">
            {scored && !m.sharedResult && (
              <TextLink onClick={() => openSheet('result')}>
                Comment my score
              </TextLink>
            )}
            {scored && !m.defended && (
              <TextLink onClick={onPractice}>Practice run</TextLink>
            )}
            <TextLink onClick={onLab}>Pitch a card</TextLink>
            <TextLink onClick={onYesterday}>
              {m.isToday ? 'Yesterday’s drawer' : 'The day before'}
            </TextLink>
          </div>
        </details>
      </section>
      {sheetEl}
    </div>
  );
};

const CommentSheet = ({
  kind,
  m,
  onClose,
  onDone,
}: {
  kind: 'result' | 'defend';
  m: ResultModel;
  onClose: () => void;
  onDone: (url?: string) => void;
}) => {
  // default to the day's split if there is one; otherwise the card where you stood furthest from the middle
  const furthest = m.plays.reduce(
    (best, p, i) => {
      const d = Math.abs(p.take - (m.crowds[i]?.median ?? 50));
      return d > best.d ? { i, d } : best;
    },
    { i: 0, d: -1 }
  ).i;
  const startCard =
    m.split && m.plays[m.split.index] ? m.split.index : furthest;
  const prefillFor = (i: number) => {
    const c = m.cards[i]!;
    const p = m.plays[i]!;
    const crowd = m.crowds[i]!;
    const pct = Math.max(
      1,
      Math.round(shareNear(unpackHist(crowd.hist), p.take) * 100)
    );
    const me = `On “${c.subject}” I’m ${describeValue(p.take, c)}`;
    if (crowd.n <= 1)
      return `${me}, and so far nobody else has weighed in.\n\n`;
    if (crowd.n < 5)
      return `${me}, and the crowd (only ${crowd.n} takes so far) is ${describeValue(crowd.median, c)}.\n\n`;
    return `${me} (with ${pct}% of the crowd), and the crowd is ${describeValue(crowd.median, c)}.\n\n`;
  };
  const [card, setCard] = useState(startCard);
  const [text, setText] = useState(() => prefillFor(startCard));
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const own = text.length - prefillFor(card).length;
  const ok = kind === 'result' || (own >= 8 && text.trim().length >= 20);

  const post = () => {
    if (!ok || busy) return;
    setBusy(true);
    setErr(null);
    const body =
      kind === 'result'
        ? { kind, day: m.day }
        : { kind, day: m.day, index: card, text: text.trim() };
    api<CommentResponse>('/api/comment', body)
      .then((r) => {
        showToast(
          kind === 'result'
            ? 'Score posted under the pinned comment'
            : 'Your take is in the comments'
        );
        onDone(r.url);
      })
      .catch((e: Error) => {
        setBusy(false);
        setErr(e.message);
      });
  };

  return (
    <div className="sheet-backdrop" onClick={onClose}>
      <div
        className="sheet"
        role="dialog"
        aria-modal="true"
        aria-label={kind === 'result' ? 'Comment my score' : 'Defend your take'}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="display text-[26px] leading-tight">
          {kind === 'result' ? 'Comment my score' : 'Defend your take'}
        </div>
        {kind === 'defend' && (
          <p className="text-[17px] mt-1 mb-0">What made you pick that spot?</p>
        )}
        <p className="text-[14px] muted mt-2 mb-4">
          {kind === 'result'
            ? `Posts as u/${m.username}, as a reply under the pinned Am I Normal? comment. Nothing is posted until you tap Post comment.`
            : `Posts as u/${m.username}, as a top-level comment on this post. Add your own words.`}
        </p>
        {kind === 'result' ? (
          <pre
            className="m-0 whitespace-pre-wrap text-[15px] font-[inherit] p-3 rounded-[6px]"
            style={{ boxShadow: '0 0 0 1.5px var(--ink) inset' }}
          >
            {resultLine(m)}
          </pre>
        ) : (
          <>
            <div
              className="flex flex-wrap gap-1.5 mb-3"
              role="group"
              aria-label="Which card?"
            >
              {m.cards.map((c, i) => (
                <button
                  type="button"
                  key={i}
                  className="chip"
                  aria-pressed={card === i}
                  onClick={() => {
                    setCard(i);
                    setText(prefillFor(i));
                  }}
                >
                  {c.subject.length > 26
                    ? `${c.subject.slice(0, 25)}…`
                    : c.subject}
                </button>
              ))}
            </div>
            <textarea
              rows={5}
              value={text}
              maxLength={1500}
              onChange={(e) => setText(e.target.value)}
              aria-label="Your comment"
            />
            <div className="text-[13px] muted mt-1">
              {ok ? 'Ready to post.' : 'Add a sentence of your own to post.'}
            </div>
          </>
        )}
        {err && (
          <div className="text-[15px] font-[650] mt-2">Not posted. {err}</div>
        )}
        <div className="grid grid-cols-[auto_1fr] gap-2 mt-4">
          <button type="button" className="btn btn-quiet" onClick={onClose}>
            Cancel
          </button>
          <button
            type="button"
            className="btn btn-primary justify-center whitespace-nowrap"
            disabled={!ok || busy}
            onClick={post}
          >
            {busy ? 'Posting…' : 'Post comment'}
          </button>
        </div>
      </div>
    </div>
  );
};
