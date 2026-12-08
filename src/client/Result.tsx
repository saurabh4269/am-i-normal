import { context, navigateTo, showLoginPrompt, showShareSheet, showToast } from '@devvit/web/client';
import { useState } from 'react';
import type { CardPlay, CivilWar, CommentResponse, Crowd, InitResponse, LeaderRow, PlayerStats, Standing } from '../shared/api';
import { BOSS_INDEX, CIVIL_WAR_MIN, archetypeFor, describeValue, shareNear, unpackHist, type Card } from '../shared/game';
import { api } from './lib';
import { Line, ShirtIcon, fmtMedian } from './Line';
import { Arrow, CountUp } from './ui';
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

export const modelFromLocal = (s: InitResponse, plays: CardPlay[], crowds: Crowd[], kind: 'guest' | 'practice'): ResultModel => ({
  day: s.day,
  number: s.number,
  isToday: s.isToday,
  cards: s.cards,
  plays,
  crowds,
  total: plays.reduce((a, p) => a + p.score, 0),
  archetype: archetypeFor(plays, crowds.map((c) => c.median)),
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
const struckFor = (id: string | undefined) => (id === 'normie' ? 'Weird?' : 'Normal?');

const shareText = (m: ResultModel) =>
  `Am I Normal? #${m.number} · ${m.archetype.name} · ${m.total}/600${m.final ? '' : ' (provisional)'}. My five reads: ${m.plays.map((p) => p.score).join(', ')}.`;

const resultLine = (m: ResultModel) =>
  `Am I Normal? #${m.number} · ${m.archetype.name} · ${m.total}/600 ${m.final ? '' : '(provisional)'}\n\nMy five reads: ${m.plays.map((p) => p.score).join(' · ')}`;

export const Result = ({
  m,
  onPractice,
  onYesterday,
  onLab,
  onCommented,
}: {
  m: ResultModel;
  onPractice: () => void;
  onYesterday: () => void;
  onLab: () => void;
  onCommented: (kind: 'result' | 'defend', url?: string) => void;
}) => {
  const [open, setOpen] = useState<number | null>(null);
  const [sheet, setSheet] = useState<'result' | 'defend' | null>(null);
  const scored = m.kind === 'scored';
  const when = m.isToday ? 'today' : 'on this day';

  const share = () => {
    showShareSheet({ title: 'Am I Normal?', text: shareText(m) }).catch(() => showToast('Sharing isn’t available here'));
  };
  const openSheet = (kind: 'result' | 'defend') => {
    if (!m.username) {
      showLoginPrompt();
      return;
    }
    setSheet(kind);
  };

  const most = m.crowds.length ? Math.max(...m.crowds.map((c) => c.n)) : 0;
  const splitCard = m.split ? m.cards[m.split.index] : undefined;

  // the card where your own take sat furthest from the crowd: the one worth defending
  const far = m.plays.reduce(
    (best, p, i) => {
      const d = Math.abs(p.take - (m.crowds[i]?.median ?? p.take));
      return d > best.d ? { i, d } : best;
    },
    { i: -1, d: -1 }
  );
  const farCard = far.i >= 0 && far.d >= 15 && (m.crowds[far.i]?.n ?? 0) > 1 ? m.cards[far.i] : undefined;

  return (
    <div className="flex flex-col pb-8">
      {/* verdict: the word you feared, struck through, then what you are */}
      <section className="pt-5">
        <div className="eyebrow">
          {m.kind === 'practice' ? 'Practice run · not counted' : m.kind === 'guest' ? 'Not saved · you’re logged out' : '5 cards complete'}
        </div>
        <div className="mt-2 relative inline-block self-start" aria-hidden="true">
          <span className="display text-[clamp(34px,10vw,44px)] leading-none" style={{ color: '#7d918c' }}>{struckFor(m.archetype.id)}</span>
          <svg className="absolute left-[-4%] top-[36%] w-[108%] h-[0.5em] overflow-visible" viewBox="0 0 100 10" preserveAspectRatio="none">
            <path className="marker" pathLength={1} d="M1 6 C 20 3, 45 7, 62 4.5 S 90 3.5, 99 5.5" fill="none" stroke="var(--marker)" strokeWidth="6" strokeLinecap="round" vectorEffect="non-scaling-stroke" />
          </svg>
        </div>
        <h1 className="display text-[clamp(48px,14vw,64px)] leading-[0.92] tracking-[-0.045em] m-0 mt-1 rise" style={{ ['--d' as string]: '120ms' }}>
          {m.archetype.name}.
        </h1>
        <div className="flex items-baseline justify-between gap-4 mt-4">
          <div className="num text-[36px] leading-none">
            <CountUp to={m.total} ms={700} delay={200} />
            <span> / 600</span>
          </div>
          {scored && m.stats && m.stats.streak > 1 && <div className="text-[15px] font-[650]">{m.stats.streak}-day streak</div>}
        </div>
        <div className="text-[14px] font-[600] mt-1.5">{m.final ? 'Final · the day is settled' : m.isToday ? 'Provisional · final at the daily close (00:00 UTC)' : 'Provisional · late plays still move this day’s middle'}</div>
        {m.kind === 'guest' && (
          <button type="button" className="btn btn-primary w-full mt-4" onClick={() => showLoginPrompt()}>
            <span>Log in to hang your takes for real</span>
            <Arrow />
          </button>
        )}
      </section>

      <hr className="hair mt-5" />

      {/* the day's biggest split, and the conversation it should start */}
      <section className="pt-4">
        <div className="eyebrow">{m.isToday ? 'Today’s biggest split' : 'This day’s biggest split'}</div>
        {m.split && splitCard ? (
          <>
            <h2 className="display text-[26px] leading-[1.05] m-0 mt-1.5">{splitCard.subject}</h2>
            <p className="text-[14px] muted mt-1.5 mb-0">
              The crowd pulled hardest in both directions here · {m.split.crowd.n} takes, middle {fmtMedian(m.split.crowd.median)}.
            </p>
          </>
        ) : (
          <p className="text-[16px] leading-snug mt-1.5 mb-0">
            Appears once a card has six takes <span className="muted">· {most} of {CIVIL_WAR_MIN} so far</span>
          </p>
        )}
        {scored && !m.defended && (
          <>
            <button type="button" className="btn btn-primary w-full mt-3" onClick={() => openSheet('defend')}>
              <span>Defend your take</span>
              <Arrow />
            </button>
            {farCard && (
              <p className="text-[14px] muted mt-1.5 mb-0">
                You stood {Math.round(far.d)} from the middle on “{farCard.subject}”.
              </p>
            )}
          </>
        )}
        {scored && m.defended && (
          <button
            type="button"
            className="btn btn-primary w-full mt-3"
            onClick={() => navigateTo(m.defendedUrl ?? (context.postId ? `https://www.reddit.com/comments/${context.postId.replace(/^t3_/, '')}/` : 'https://www.reddit.com/'))}
          >
            <span>{m.defendedUrl ? 'View my comment' : 'Your take is in the comments'}</span>
            <Arrow />
          </button>
        )}
        <div className="flex items-center gap-5 mt-1">
          <button type="button" className="link" onClick={onLab}>
            Pitch tomorrow’s card
          </button>
          <button type="button" className="link" onClick={onPractice}>
            Practice run
          </button>
        </div>
      </section>

      <hr className="hair mt-4" />

      {/* what the title means, how sure it is, and the five reads behind it */}
      <section className="pt-4">
        <p className="text-[17px] leading-snug m-0">{m.archetype.line}</p>
        {scored && (
          <p className="text-[14px] muted leading-snug mt-2 mb-0">
            {m.standing?.percentile != null
              ? `You read the crowd better than ${m.standing.percentile}% of ${m.players} players ${when}.`
              : m.final
                ? `${m.players <= 1 ? 'You’re the only player on this day' : `Only ${m.players} players on this day`}, so the crowd is tiny and your title is a first read.`
                : `${m.players <= 1 ? (m.isToday ? 'You’re the first player today' : 'You’re the first to play this day') : `Only ${m.players} players so far`}, so the crowd is still tiny and your title is a first read. Come back later to see how the middle moved.`}
          </p>
        )}
      </section>

      <section className="mt-5" aria-label="Your five reads">
        <div className="grid grid-cols-5 gap-1">
          {m.plays.map((p, i) => (
            <button
              type="button"
              key={i}
              className="shirt-btn flex flex-col items-center"
              aria-pressed={open === i}
              aria-label={i === BOSS_INDEX ? `Card five, double points, ${p.score} points` : `Card ${i + 1}, ${m.cards[i]?.subject}, ${p.score} points`}
              onClick={() => setOpen(open === i ? null : i)}
            >
              <ShirtIcon kind={i === BOSS_INDEX ? 'boss' : 'crowd'} shade={1} size={40} />
              <span className="num text-[20px] mt-1">{p.score}</span>
            </button>
          ))}
        </div>
        <div className="text-[13px] muted text-center mt-1">Tap a shirt to see that card’s line</div>
        {open !== null && m.cards[open] && m.crowds[open] && m.plays[open] && (
          <div className="mt-3 fade-in">
            <div className="text-[17px] font-[650] leading-snug mb-2">{m.cards[open].subject}</div>
            <div className="-mx-5">
              <Line
                take={m.plays[open].take}
                guess={m.plays[open].guess}
                phase="revealed"
                animate={false}
                reveal={{ hist: m.crowds[open].hist, median: m.crowds[open].median, n: m.crowds[open].n, includesYou: true }}
                left={m.cards[open].left}
                right={m.cards[open].right}
                subject={m.cards[open].subject}
              />
            </div>
            <div className="text-[15px] mt-2">
              Middle <b>{fmtMedian(m.crowds[open].median)}</b> · you guessed {m.plays[open].guess} · +{m.plays[open].score} · {m.crowds[open].n}{' '}
              {m.crowds[open].n === 1 ? 'take' : 'takes'}
            </div>
          </div>
        )}
      </section>

      <TomorrowTeaser isToday={m.isToday} />
      <YesterdayStrip isToday={m.isToday} onOpen={onYesterday} />

      {m.top.length > 0 && (
        <section className="pt-6">
          <div className="eyebrow mb-2">{m.final ? 'Final top 3' : 'Best reads so far'}</div>
          <ol className="m-0 p-0 list-none border-t-[1.5px] border-[var(--line)]">
            {m.top.map((row) => (
              <li key={row.rank} className="flex items-center justify-between py-2.5 text-[16px] border-b border-[rgba(21,63,67,0.25)]">
                <span className="truncate">
                  <span className="num mr-3">{row.rank}</span>u/{row.username}
                </span>
                <span className="num">{row.score}</span>
              </li>
            ))}
          </ol>
        </section>
      )}

      <section className="grid grid-cols-2 gap-2 pt-6">
        {scored && !m.sharedResult && (
          <button type="button" className="btn btn-quiet" onClick={() => openSheet('result')}>
            Comment my score
          </button>
        )}
        <button type="button" className="btn btn-quiet" onClick={share}>
          Share result
        </button>
        <button type="button" className="btn btn-quiet" onClick={onYesterday}>
          {m.isToday ? 'Yesterday’s line' : 'The day before'}
        </button>
      </section>

      <PastLines />

      {sheet && (
        <CommentSheet
          kind={sheet}
          m={m}
          onClose={() => setSheet(null)}
          onDone={(url) => {
            onCommented(sheet, url);
            setSheet(null);
          }}
        />
      )}
    </div>
  );
};

const CommentSheet = ({ kind, m, onClose, onDone }: { kind: 'result' | 'defend'; m: ResultModel; onClose: () => void; onDone: (url?: string) => void }) => {
  // default to the day's split if there is one; otherwise the card where you stood furthest from the middle
  const furthest = m.plays.reduce((best, p, i) => {
    const d = Math.abs(p.take - (m.crowds[i]?.median ?? 50));
    return d > best.d ? { i, d } : best;
  }, { i: 0, d: -1 }).i;
  const startCard = m.split && m.plays[m.split.index] ? m.split.index : furthest;
  const prefillFor = (i: number) => {
    const c = m.cards[i]!;
    const p = m.plays[i]!;
    const crowd = m.crowds[i]!;
    const pct = Math.max(1, Math.round(shareNear(unpackHist(crowd.hist), p.take) * 100));
    const me = `On “${c.subject}” I’m ${describeValue(p.take, c)}`;
    if (crowd.n <= 1) return `${me}, and so far nobody else has weighed in.\n\n`;
    if (crowd.n < 5) return `${me}, and the crowd (only ${crowd.n} takes so far) is ${describeValue(crowd.median, c)}.\n\n`;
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
    const body = kind === 'result' ? { kind, day: m.day } : { kind, day: m.day, index: card, text: text.trim() };
    api<CommentResponse>('/api/comment', body)
      .then((r) => {
        showToast(kind === 'result' ? 'Score posted under the pinned comment' : 'Your take is in the comments');
        onDone(r.url);
      })
      .catch((e: Error) => {
        setBusy(false);
        setErr(e.message);
      });
  };

  return (
    <div className="sheet-backdrop" onClick={onClose}>
      <div className="sheet" role="dialog" aria-modal="true" aria-label={kind === 'result' ? 'Comment my score' : 'Defend your take'} onClick={(e) => e.stopPropagation()}>
        <div className="display text-[26px] leading-tight">{kind === 'result' ? 'Comment my score' : 'Defend your take'}</div>
        {kind === 'defend' && <p className="text-[17px] mt-1 mb-0">What made you pick that spot?</p>}
        <p className="text-[14px] muted mt-2 mb-4">
          {kind === 'result'
            ? `Posts as u/${m.username}, as a reply under the pinned Am I Normal? comment. Nothing is posted until you tap Post comment.`
            : `Posts as u/${m.username}, as a top-level comment on this post. Add your own words.`}
        </p>
        {kind === 'result' ? (
          <pre className="m-0 whitespace-pre-wrap text-[15px] font-[inherit] p-3 rounded-[6px]" style={{ boxShadow: '0 0 0 1.5px var(--ink) inset' }}>
            {resultLine(m)}
          </pre>
        ) : (
          <>
            <div className="flex flex-wrap gap-1.5 mb-3" role="group" aria-label="Which card?">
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
                  {c.subject.length > 26 ? `${c.subject.slice(0, 25)}…` : c.subject}
                </button>
              ))}
            </div>
            <textarea rows={5} value={text} maxLength={1500} onChange={(e) => setText(e.target.value)} aria-label="Your comment" />
            <div className="text-[13px] muted mt-1">{ok ? 'Ready to post.' : 'Add a sentence of your own to post.'}</div>
          </>
        )}
        {err && <div className="text-[15px] font-[650] mt-2">Not posted. {err}</div>}
        <div className="grid grid-cols-2 gap-2 mt-4">
          <button type="button" className="btn btn-quiet" onClick={onClose}>
            Cancel
          </button>
          <button type="button" className="btn btn-primary justify-center" disabled={!ok || busy} onClick={post}>
            {busy ? 'Posting…' : 'Post comment'}
          </button>
        </div>
      </div>
    </div>
  );
};
