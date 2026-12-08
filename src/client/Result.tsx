import { showLoginPrompt, showShareSheet, showToast } from '@devvit/web/client';
import { useState } from 'react';
import type { CardPlay, CivilWar, CommentResponse, Crowd, InitResponse, LeaderRow, PlayerStats, Standing } from '../shared/api';
import { BOSS_INDEX, CIVIL_WAR_MIN, accuracyEmoji, archetypeFor, describeValue, shareNear, unpackHist, type Card } from '../shared/game';
import { Gauge, MiniGauge } from './Gauge';
import { api } from './lib';
import { Badge, CountUp, Poles } from './ui';

export type ResultModel = {
  day: string;
  number: number;
  cards: Card[];
  plays: CardPlay[];
  crowds: Crowd[];
  total: number;
  archetype: { name: string; line: string };
  final: boolean;
  /** 'scored' = your counted run; 'guest' = logged out; 'practice' = replay. */
  kind: 'scored' | 'guest' | 'practice';
  players: number;
  standing: Standing | null;
  civilWar: CivilWar | null;
  top: LeaderRow[];
  stats: PlayerStats | null;
  sharedResult: boolean;
  defended: boolean;
  username: string | null;
};

export const modelFromState = (s: InitResponse): ResultModel | null => {
  if (!s.mine?.complete || !s.crowds) return null;
  return {
    day: s.day,
    number: s.number,
    cards: s.cards,
    plays: s.mine.plays,
    crowds: s.crowds,
    total: s.mine.total,
    archetype: s.mine.archetype ?? { name: 'Bee', line: '' },
    final: s.mine.final,
    kind: 'scored',
    players: s.standing?.players ?? s.players,
    standing: s.standing,
    civilWar: s.civilWar,
    top: s.top,
    stats: s.stats,
    sharedResult: s.mine.sharedResult,
    defended: s.mine.defended,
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
  cards: s.cards,
  plays,
  crowds,
  total: plays.reduce((a, p) => a + p.score, 0),
  archetype: archetypeFor(plays, crowds.map((c) => c.median)),
  final: false,
  kind,
  players: s.players,
  standing: null,
  civilWar: s.civilWar,
  top: s.top,
  stats: s.stats,
  sharedResult: true,
  defended: true,
  username: s.username,
});

const resultLine = (m: ResultModel) =>
  `Am I Normal? #${m.number} · ${m.total}/600\n\n${m.plays.map((p, i) => accuracyEmoji(p.guess, m.crowds[i]?.median ?? 50)).join('')}`;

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
  onCommented: (kind: 'result' | 'defend') => void;
}) => {
  const [open, setOpen] = useState<number | null>(null);
  const [sheet, setSheet] = useState<'result' | 'defend' | null>(null);
  const scored = m.kind === 'scored';

  const share = () => {
    showShareSheet({
      title: 'Am I Normal?',
      text: `I got ${m.total}/600 on Am I Normal? #${m.number}: ${m.archetype.name}. Where do you stand?`,
    }).catch(() => showToast('Sharing isn’t available here'));
  };

  const openSheet = (kind: 'result' | 'defend') => {
    if (!m.username) {
      showLoginPrompt();
      return;
    }
    setSheet(kind);
  };

  return (
    <div className="flex flex-col gap-4 pb-6">
      <section className="panel p-4 fade-up">
        {m.kind !== 'scored' && (
          <div className="label mb-3 text-[var(--pollen)]">
            {m.kind === 'practice' ? 'Practice run · not scored' : 'Guest run · not saved'}
          </div>
        )}
        <Badge name={m.archetype.name} line={m.archetype.line} />
        <div className="flex items-end justify-between mt-4">
          <div>
            <div className="display text-[48px] leading-none font-[700] text-[var(--honey)]">
              <CountUp to={m.total} ms={900} />
              <span className="text-[20px] text-[var(--wax-dim)] font-[500]"> / 600</span>
            </div>
            <div className="text-[13px] text-[var(--wax-dim)] mt-1.5">
              {m.final ? 'Final score · the day is settled' : `Provisional · ${m.players} ${m.players === 1 ? 'player' : 'players'} so far, settles at 00:00 UTC`}
            </div>
          </div>
          {m.stats && m.stats.streak > 0 && scored && (
            <div className="text-right">
              <div className="display text-[26px] leading-none font-[650]">{m.stats.streak}</div>
              <div className="label mt-1">day streak</div>
            </div>
          )}
        </div>
        {scored && (
          <div className="mt-3 text-[15px]">
            {m.standing?.percentile != null ? (
              <>
                You read the room better than <b className="text-[var(--honey-hi)]">{m.standing.percentile}%</b> of today’s hive.
              </>
            ) : (
              <>
                {m.final
                  ? `${m.players <= 1 ? 'You’re the only player on this day' : `Only ${m.players} players on this day`}, so the hive is tiny and your badge is a first read.`
                  : `${m.players <= 1 ? 'You’re the first player today' : `Only ${m.players} players so far`}, so the hive is still tiny and your badge is a first read. Come back later to see how the hive moved.`}
              </>
            )}
          </div>
        )}
        {m.kind === 'guest' && (
          <button type="button" className="btn btn-honey w-full mt-4" onClick={() => showLoginPrompt()}>
            Log in to add your takes to the hive
          </button>
        )}
      </section>

      {/* five mini dials */}
      <section className="fade-up" style={{ ['--d' as string]: '120ms' }}>
        <div className="label mb-2">Your five reads · tap one</div>
        <div className="grid grid-cols-5 gap-1.5">
          {m.plays.map((p, i) => (
            <button
              type="button"
              key={i}
              onClick={() => setOpen(open === i ? null : i)}
              aria-pressed={open === i}
              aria-label={`Card ${i + 1}: ${m.cards[i]?.subject}. ${p.score} points`}
              className="panel p-1 pt-1.5 cursor-pointer border-0"
              style={open === i ? { boxShadow: '0 0 0 2px var(--honey) inset' } : undefined}
            >
              <MiniGauge hist={m.crowds[i]?.hist} median={m.crowds[i]?.median ?? 50} guess={p.guess} take={null} boss={i === BOSS_INDEX} />
              <div className="text-[13px] font-bold mt-0.5" style={{ color: i === BOSS_INDEX ? 'var(--ember)' : 'var(--wax)' }}>
                {p.score}
              </div>
            </button>
          ))}
        </div>
        {open !== null && m.cards[open] && m.crowds[open] && (
          <div className="panel p-3 mt-2 fade-up">
            <div className="display text-[19px] leading-snug font-[600]">{m.cards[open].subject}</div>
            <Gauge
              take={m.plays[open]!.take}
              guess={m.plays[open]!.guess}
              boss={open === BOSS_INDEX}
              labels
              reveal={{ hist: m.crowds[open].hist, median: m.crowds[open].median, take: m.plays[open]!.take, guess: m.plays[open]!.guess, showMedian: true }}
            />
            <Poles left={m.cards[open].left} right={m.cards[open].right} />
            <div className="text-[13px] text-[var(--wax-dim)] mt-2">
              You: {describeValue(m.plays[open]!.take, m.cards[open])}. Hive: {describeValue(m.crowds[open].median, m.cards[open])} ·{' '}
              {m.crowds[open].n} takes
            </div>
          </div>
        )}
      </section>

      {/* civil war */}
      {m.civilWar && m.cards[m.civilWar.index] && (
        <section className="panel p-4 fade-up" style={{ ['--d' as string]: '200ms', boxShadow: '0 0 0 1px rgba(226,96,58,0.45) inset' }}>
          <div className="label" style={{ color: 'var(--ember)' }}>
            {m.final ? 'This day’s civil war' : 'Today’s civil war'}
          </div>
          <div className="display text-[20px] leading-snug font-[620] mt-1">{m.civilWar.subject}</div>
          <Gauge take={null} guess={null} boss reveal={{ hist: m.civilWar.crowd.hist, median: m.civilWar.crowd.median, take: null, guess: null, showMedian: false }} />
          <Poles left={m.cards[m.civilWar.index]?.left ?? ''} right={m.cards[m.civilWar.index]?.right ?? ''} />
          <div className="text-[13px] text-[var(--wax-dim)] mt-2">The hive split hardest here · {m.civilWar.crowd.n} takes</div>
        </section>
      )}
      {!m.civilWar && m.crowds.length > 0 && (
        <section className="panel p-4 fade-up" style={{ ['--d' as string]: '200ms', borderStyle: 'dashed' }}>
          <div className="label" style={{ color: 'var(--ember)' }}>
            {m.final ? 'This day’s civil war' : 'Today’s civil war'} · locked
          </div>
          <p className="text-[14px] leading-snug mt-1 m-0">
            Once {CIVIL_WAR_MIN} bees have weighed in, the card that splits the hive hardest shows up here.
          </p>
          <div className="text-[13px] text-[var(--wax-dim)] mt-2">
            {Math.max(...m.crowds.map((c) => c.n))} of {CIVIL_WAR_MIN} takes so far
          </div>
        </section>
      )}

      {/* top 3 */}
      {m.top.length > 0 && (
        <section className="fade-up" style={{ ['--d' as string]: '260ms' }}>
          <div className="label mb-2">{m.final ? 'Final top 3' : 'Top of the hive so far'}</div>
          <ol className="panel divide-y divide-[var(--comb)] m-0 p-0 list-none">
            {m.top.map((row) => (
              <li key={row.rank} className="flex items-center justify-between px-4 py-2.5 text-[15px]">
                <span className="truncate">
                  <span className="display font-[650] text-[var(--honey)] mr-2">{row.rank}</span>u/{row.username}
                </span>
                <span className="font-bold">{row.score}</span>
              </li>
            ))}
          </ol>
        </section>
      )}

      {/* next steps */}
      <section className="flex flex-col gap-2 fade-up" style={{ ['--d' as string]: '320ms' }}>
        {scored && !m.defended && (
          <button type="button" className="btn btn-honey w-full" onClick={() => openSheet('defend')}>
            Defend your take in the comments
          </button>
        )}
        <div className="grid grid-cols-2 gap-2">
          {scored && !m.sharedResult && (
            <button type="button" className="btn btn-ghost btn-sm" onClick={() => openSheet('result')}>
              Comment my score
            </button>
          )}
          <button type="button" className="btn btn-ghost btn-sm" onClick={onLab}>
            Pitch tomorrow’s card
          </button>
          <button type="button" className="btn btn-ghost btn-sm" onClick={share}>
            Share
          </button>
          <button type="button" className="btn btn-ghost btn-sm" onClick={onPractice}>
            Practice run
          </button>
        </div>
        <button type="button" className="link self-center mt-1" onClick={onYesterday}>
          Yesterday’s hive →
        </button>
      </section>

      {sheet && (
        <CommentSheet
          kind={sheet}
          m={m}
          onClose={() => setSheet(null)}
          onDone={() => {
            onCommented(sheet);
            setSheet(null);
          }}
        />
      )}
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
  onDone: () => void;
}) => {
  // default to the card where you were furthest from the hive: the best one to defend
  const furthest = m.plays.reduce((best, p, i) => {
    const d = Math.abs(p.take - (m.crowds[i]?.median ?? 50));
    return d > best.d ? { i, d } : best;
  }, { i: 0, d: -1 }).i;
  const [card, setCard] = useState(furthest);
  const prefillFor = (i: number) => {
    const c = m.cards[i]!;
    const p = m.plays[i]!;
    const crowd = m.crowds[i]!;
    const pct = Math.max(1, Math.round(shareNear(unpackHist(crowd.hist), p.take) * 100));
    const me = `On “${c.subject}” I’m ${describeValue(p.take, c)}`;
    if (crowd.n <= 1) return `${me}, and so far I’m the only bee who has weighed in.\n\n`;
    if (crowd.n < 5) return `${me}, and the hive (only ${crowd.n} takes so far) is ${describeValue(crowd.median, c)}.\n\n`;
    return `${me} (with ${pct}% of the hive), and the hive is ${describeValue(crowd.median, c)}.\n\n`;
  };
  const [text, setText] = useState(() => prefillFor(furthest));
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
      .then(() => {
        showToast(kind === 'result' ? 'Score posted under the pinned comment' : 'Your take is in the comments');
        onDone();
      })
      .catch((e: Error) => {
        setBusy(false);
        setErr(e.message);
      });
  };

  return (
    <div className="sheet-backdrop" onClick={onClose}>
      <div className="sheet" role="dialog" aria-modal="true" aria-label="Comment preview" onClick={(e) => e.stopPropagation()}>
        <div className="display text-[22px] font-[650]">{kind === 'result' ? 'Comment my score' : 'Defend your take'}</div>
        <p className="text-[14px] text-[var(--wax-dim)] mt-1 mb-3">
          {kind === 'result'
            ? `Posts as u/${m.username}, as a reply under the pinned Am I Normal? comment. Nothing is posted until you tap Post.`
            : `Posts as u/${m.username}, as a top-level comment. Add your own words: why are you right?`}
        </p>
        {kind === 'result' ? (
          <pre className="panel p-3 m-0 whitespace-pre-wrap text-[15px] font-[inherit]">{resultLine(m)}</pre>
        ) : (
          <>
            <div className="flex flex-wrap gap-1.5 mb-3">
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
            <div className="text-[12px] text-[var(--wax-dim)] mt-1">{ok ? 'Looks good.' : 'Add a sentence of your own to post.'}</div>
          </>
        )}
        {err && <div className="text-[14px] text-[var(--ember)] mt-2">{err}</div>}
        <div className="grid grid-cols-2 gap-2 mt-4">
          <button type="button" className="btn btn-ghost" onClick={onClose}>
            Cancel
          </button>
          <button type="button" className="btn btn-honey" disabled={!ok || busy} onClick={post}>
            {busy ? 'Posting…' : 'Post'}
          </button>
        </div>
      </div>
    </div>
  );
};
