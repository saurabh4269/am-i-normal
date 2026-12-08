import { showLoginPrompt, showToast } from '@devvit/web/client';
import { useEffect, useState } from 'react';
import type { LabCard, LabResponse, YesterdayResponse } from '../shared/api';
import { SPECTRA } from '../shared/cards';
import { BOSS_INDEX, cleanSubject, containsBlocked, prettyDay, spectrumById } from '../shared/game';
import { Gauge, MiniGauge } from './Gauge';
import { api } from './lib';
import { Poles, Spinner } from './ui';

// ---------- Yesterday ----------

export const Yesterday = () => {
  const [y, setY] = useState<YesterdayResponse | null>(null);
  const [err, setErr] = useState<string | null>(null);
  useEffect(() => {
    api<YesterdayResponse>('/api/yesterday')
      .then(setY)
      .catch((e: Error) => setErr(e.message));
  }, []);
  if (err) return <p className="text-center text-[var(--ember)] py-10">{err}</p>;
  if (!y) return <Spinner text="Fetching yesterday’s hive…" />;

  return (
    <div className="flex flex-col gap-4 pb-6">
      <section className="fade-up">
        <div className="label">Yesterday · #{y.number} · {prettyDay(y.day)}</div>
        <h2 className="display text-[28px] leading-tight font-[650] mt-1">
          {y.players === 0 ? 'A quiet day in the hive' : y.settled ? 'The hive has settled' : 'Still settling'}
        </h2>
        <p className="text-[14px] text-[var(--wax-dim)] mt-1">
          {y.players === 0
            ? 'Nobody played these cards here. Here’s how they looked.'
            : `${y.players} ${y.players === 1 ? 'player' : 'players'} · ${y.settled ? 'final medians, final scores' : 'scores settle at 00:00 UTC'}`}
        </p>
      </section>

      {y.mine && (
        <section className="panel p-4 flex items-center justify-between fade-up">
          <div>
            <div className="label">Your final score</div>
            <div className="display text-[34px] font-[700] text-[var(--honey)] leading-none mt-1">
              {y.mine.total}
              <span className="text-[16px] text-[var(--wax-dim)]"> / 600</span>
            </div>
          </div>
          {y.mine.rank && (
            <div className="text-right">
              <div className="display text-[30px] font-[650] leading-none">#{y.mine.rank}</div>
              <div className="label mt-1">of {y.players}</div>
            </div>
          )}
        </section>
      )}

      {y.top.length > 0 && (
        <section>
          <div className="label mb-2">{y.settled ? 'Final leaderboard' : 'Leaderboard so far'}</div>
          <ol className="panel divide-y divide-[var(--comb)] m-0 p-0 list-none">
            {y.top.map((row) => (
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

      {y.civilWar && y.cards[y.civilWar.index] && (
        <section className="panel p-4" style={{ boxShadow: '0 0 0 1px rgba(226,96,58,0.45) inset' }}>
          <div className="label" style={{ color: 'var(--ember)' }}>
            Yesterday’s civil war
          </div>
          <div className="display text-[20px] font-[620] mt-1">{y.civilWar.subject}</div>
          <Gauge take={null} guess={null} boss reveal={{ ...y.civilWar.crowd, take: null, guess: null, showMedian: true }} />
          <Poles left={y.cards[y.civilWar.index]?.left ?? ''} right={y.cards[y.civilWar.index]?.right ?? ''} />
        </section>
      )}

      <section className="flex flex-col gap-2">
        <div className="label">All five cards</div>
        {y.cards.map((c, i) => (
          <div key={i} className="panel p-3 flex items-center gap-3">
            <div className="w-[92px] shrink-0">
              <MiniGauge
                hist={y.crowds[i]?.hist}
                median={y.crowds[i]?.median ?? 50}
                guess={y.mine?.plays[i]?.guess ?? null}
                take={null}
                boss={i === BOSS_INDEX}
              />
            </div>
            <div className="min-w-0">
              <div className="text-[15px] font-bold leading-snug">{c.subject}</div>
              <div className="text-[12px] text-[var(--wax-dim)] mt-0.5">
                {c.left} ↔ {c.right} · {y.crowds[i]?.n ?? 0} takes
              </div>
              {c.author && <div className="text-[12px] text-[var(--honey-hi)] mt-0.5">Card by u/{c.author}</div>}
            </div>
          </div>
        ))}
      </section>
    </div>
  );
};

// ---------- Card Lab ----------

export const Lab = ({ username }: { username: string | null }) => {
  const [lab, setLab] = useState<LabResponse | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [subject, setSubject] = useState('');
  const [spectrum, setSpectrum] = useState(SPECTRA[0]!.id);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    api<LabResponse>('/api/lab')
      .then(setLab)
      .catch((e: Error) => setErr(e.message));
  }, []);

  const sp = spectrumById(spectrum);
  const clean = cleanSubject(subject);
  const blocked = clean ? containsBlocked(clean) : false;
  const canPitch = Boolean(clean) && !blocked && !busy && !lab?.pitchedToday;

  const pitch = () => {
    if (!username) {
      showLoginPrompt();
      return;
    }
    if (!canPitch) return;
    setBusy(true);
    setErr(null);
    api<LabResponse>('/api/lab/pitch', { subject, spectrum })
      .then((l) => {
        setLab(l);
        setSubject('');
        setBusy(false);
        showToast('Your card is in the Lab');
      })
      .catch((e: Error) => {
        setBusy(false);
        setErr(e.message);
      });
  };

  const act = (id: string, action: 'vote' | 'report' | 'approve' | 'remove') => {
    if (!username) {
      showLoginPrompt();
      return;
    }
    api<LabResponse>('/api/lab/action', { id, action })
      .then((l) => {
        setLab(l);
        if (action === 'report') showToast('Thanks. Mods will take a look.');
      })
      .catch((e: Error) => showToast(e.message));
  };

  return (
    <div className="flex flex-col gap-4 pb-6">
      <section className="fade-up">
        <div className="label">Card Lab</div>
        <h2 className="display text-[28px] leading-tight font-[650] mt-1">Pitch tomorrow’s card</h2>
        <p className="text-[14px] text-[var(--wax-dim)] mt-1">
          Write something the hive will argue about. Players vote with 🐝, mods pick the winners, and chosen cards run with your name on them.
        </p>
      </section>

      <section className="panel p-4 flex flex-col gap-3">
        <div className="display text-[21px] leading-snug font-[620] min-h-[1.4em] text-center">
          {subject.trim() || <span className="text-[var(--wax-dim)]">Your card appears here</span>}
        </div>
        <div className="max-w-[300px] w-full mx-auto">
          <Gauge take={50} guess={null} />
          <Poles left={sp.left} right={sp.right} />
        </div>
        <label className="flex flex-col gap-1">
          <span className="label">Your card</span>
          <input
            type="text"
            value={subject}
            maxLength={70}
            placeholder="e.g. Clapping when the plane lands"
            onChange={(e) => setSubject(e.target.value)}
          />
          <span className="text-[12px] text-[var(--wax-dim)] flex justify-between">
            <span>{blocked ? 'Keep it friendly: that one won’t pass the filter.' : 'No politics, no real people, no links.'}</span>
            <span>{subject.length}/70</span>
          </span>
        </label>
        <div>
          <div className="label mb-1.5">Pick its dial</div>
          <div className="flex flex-wrap gap-1.5">
            {SPECTRA.map((s) => (
              <button type="button" key={s.id} className="chip" aria-pressed={spectrum === s.id} onClick={() => setSpectrum(s.id)}>
                {s.left} ↔ {s.right}
              </button>
            ))}
          </div>
        </div>
        {err && <div className="text-[14px] text-[var(--ember)]">{err}</div>}
        <button type="button" className="btn btn-honey w-full" disabled={Boolean(username) && !canPitch} onClick={pitch}>
          {!username ? 'Log in to pitch a card' : lab?.pitchedToday ? 'One pitch a day: see you tomorrow' : busy ? 'Sending…' : 'Send to the Lab'}
        </button>
      </section>

      {!lab && !err && <Spinner text="Opening the Lab…" />}
      {lab && (
        <>
          <LabList title="Up next (approved)" cards={lab.approved} isMod={lab.isMod} onAct={act} empty="Nothing approved yet." />
          <LabList
            title="In the Lab · vote for the best"
            cards={lab.pending}
            isMod={lab.isMod}
            onAct={act}
            empty="The Lab is empty. Be the first to pitch a card!"
          />
        </>
      )}
    </div>
  );
};

const LabList = ({
  title,
  cards,
  isMod,
  onAct,
  empty,
}: {
  title: string;
  cards: LabCard[];
  isMod: boolean;
  onAct: (id: string, a: 'vote' | 'report' | 'approve' | 'remove') => void;
  empty: string;
}) => (
  <section>
    <div className="label mb-2">{title}</div>
    {cards.length === 0 ? (
      <p className="text-[14px] text-[var(--wax-dim)] m-0">{empty}</p>
    ) : (
      <ul className="flex flex-col gap-2 m-0 p-0 list-none">
        {cards.map((c) => {
          const s = spectrumById(c.spectrum);
          return (
            <li key={c.id} className="panel p-3">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <div className="text-[16px] font-bold leading-snug break-words">{c.subject}</div>
                  <div className="text-[12px] text-[var(--wax-dim)] mt-0.5">
                    {s.left} ↔ {s.right} · u/{c.author}
                    {c.mine && ' · yours'}
                  </div>
                </div>
                <button
                  type="button"
                  className="chip shrink-0"
                  aria-pressed={c.votedByMe}
                  disabled={c.votedByMe}
                  aria-label={`Vote for this card, ${c.votes} votes`}
                  onClick={() => onAct(c.id, 'vote')}
                >
                  🐝 {c.votes}
                </button>
              </div>
              <div className="flex gap-3 mt-1.5">
                {!c.mine && (
                  <button type="button" className="link text-[13px] !text-[var(--wax-dim)]" onClick={() => onAct(c.id, 'report')}>
                    Report
                  </button>
                )}
                {isMod && c.status === 'pending' && (
                  <button type="button" className="link text-[13px]" onClick={() => onAct(c.id, 'approve')}>
                    Approve
                  </button>
                )}
                {isMod && (
                  <button type="button" className="link text-[13px] !text-[var(--ember)]" onClick={() => onAct(c.id, 'remove')}>
                    Remove
                  </button>
                )}
              </div>
            </li>
          );
        })}
      </ul>
    )}
  </section>
);
