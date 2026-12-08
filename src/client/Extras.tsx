import { showLoginPrompt, showToast } from '@devvit/web/client';
import { useEffect, useState } from 'react';
import type { LabCard, LabResponse, YesterdayResponse } from '../shared/api';
import { SPECTRA } from '../shared/cards';
import {
  BOSS_INDEX,
  cleanSubject,
  containsBlocked,
  prettyDay,
  spectrumById,
} from '../shared/game';
import { api } from './lib';
import { Line, ShirtIcon, fmtMedian } from './Line';
import { Arrow, Loading } from './ui';

const Problem = ({ text, onRetry }: { text: string; onRetry: () => void }) => (
  <div className="flex flex-col gap-3 py-12" role="alert">
    <h2 className="display text-[26px] leading-tight m-0">That didn’t load.</h2>
    <p className="text-[16px] muted m-0">{text}</p>
    <button type="button" className="btn btn-primary" onClick={onRetry}>
      <span>Try again</span>
      <Arrow />
    </button>
  </div>
);

// ---------- Yesterday ----------

export const Yesterday = () => {
  const [y, setY] = useState<YesterdayResponse | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [open, setOpen] = useState<number | null>(null);
  const fetchIt = () => {
    api<YesterdayResponse>('/api/yesterday')
      .then(setY)
      .catch((e: Error) => setErr(e.message));
  };
  useEffect(fetchIt, []);
  if (err)
    return (
      <Problem
        text={err}
        onRetry={() => {
          setErr(null);
          fetchIt();
        }}
      />
    );
  if (!y) return <Loading text="Fetching yesterday’s line…" />;

  const split = y.civilWar ? y.cards[y.civilWar.index] : undefined;

  return (
    <div className="flex flex-col pb-8">
      <section className="pt-5">
        <div className="eyebrow">
          Yesterday · #{y.number} · {prettyDay(y.day)}
        </div>
        <h2 className="display text-[34px] leading-[1.02] m-0 mt-2">
          {y.players === 0
            ? 'Nobody hung a take.'
            : y.settled
              ? 'The line has settled.'
              : 'Still settling.'}
        </h2>
        <p className="text-[16px] muted mt-2 mb-0">
          {y.players === 0
            ? 'These cards ran here with no players. Here’s what they asked.'
            : `${y.players} ${y.players === 1 ? 'player' : 'players'} · ${y.settled ? 'final middles, final scores' : 'scores settle at 00:00 UTC'}`}
        </p>
      </section>

      {y.mine && (
        <section className="flex items-end justify-between pt-5">
          <div>
            <div className="eyebrow">Your final score</div>
            <div className="num text-[44px] leading-none mt-1">
              {y.mine.total} / 600
            </div>
          </div>
          {y.mine.rank && (
            <div className="text-right">
              <div className="num text-[32px] leading-none">#{y.mine.rank}</div>
              <div className="text-[14px] muted mt-1">of {y.players}</div>
            </div>
          )}
        </section>
      )}

      {split && y.civilWar && (
        <section className="pt-6">
          <div className="eyebrow">Yesterday’s biggest split</div>
          <h3 className="display text-[26px] leading-[1.05] m-0 mt-2 mb-3">
            {split.subject}
          </h3>
          <div className="-mx-5">
            <Line
              take={null}
              guess={null}
              phase="revealed"
              animate={false}
              title={`${y.civilWar.crowd.n} takes`}
              reveal={{
                hist: y.civilWar.crowd.hist,
                median: y.civilWar.crowd.median,
                n: y.civilWar.crowd.n,
                includesYou: false,
              }}
              left={split.left}
              right={split.right}
              subject={split.subject}
            />
          </div>
        </section>
      )}

      {y.top.length > 0 && (
        <section className="pt-6">
          <div className="eyebrow mb-2">
            {y.settled ? 'Final leaderboard' : 'Leaderboard so far'}
          </div>
          <ol className="m-0 p-0 list-none border-t-[1.5px] border-[var(--line)]">
            {y.top.map((row) => (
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

      <section className="pt-6">
        <div className="eyebrow mb-1">All five cards</div>
        <ul className="m-0 p-0 list-none border-t-[1.5px] border-[var(--line)]">
          {y.cards.map((c, i) => {
            const crowd = y.crowds[i];
            const mine = y.mine?.plays[i];
            return (
              <li key={i} className="border-b border-[rgba(21,63,67,0.25)]">
                <button
                  type="button"
                  className="w-full flex items-center gap-3 py-3 bg-transparent border-0 text-left cursor-pointer"
                  aria-expanded={open === i}
                  onClick={() => setOpen(open === i ? null : i)}
                >
                  <ShirtIcon
                    kind={i === BOSS_INDEX ? 'boss' : 'crowd'}
                    shade={1}
                    size={30}
                  />
                  <span className="min-w-0 flex-1">
                    <span className="block text-[16px] font-[650] leading-snug">
                      {c.subject}
                    </span>
                    <span className="block text-[14px] muted mt-0.5">
                      {crowd && crowd.n > 0
                        ? `Middle ${fmtMedian(crowd.median)} · ${crowd.n} ${crowd.n === 1 ? 'take' : 'takes'}`
                        : 'No takes'}
                      {mine
                        ? ` · you guessed ${mine.guess}, +${mine.score}`
                        : ''}
                      {c.author ? ` · card by u/${c.author}` : ''}
                    </span>
                  </span>
                </button>
                {open === i && crowd && crowd.n > 0 && (
                  <div className="-mx-5 mb-3 fade-in">
                    <Line
                      take={null}
                      guess={mine?.guess ?? null}
                      phase="revealed"
                      animate={false}
                      title={`${crowd.n} ${crowd.n === 1 ? 'take' : 'takes'}`}
                      reveal={{
                        hist: crowd.hist,
                        median: crowd.median,
                        n: crowd.n,
                        includesYou: false,
                      }}
                      left={c.left}
                      right={c.right}
                      subject={c.subject}
                    />
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      </section>
    </div>
  );
};

// ---------- Card Lab ----------

export const Lab = ({ username }: { username: string | null }) => {
  const [lab, setLab] = useState<LabResponse | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [loadErr, setLoadErr] = useState<string | null>(null);
  const [subject, setSubject] = useState('');
  const [spectrum, setSpectrum] = useState(SPECTRA[0]!.id);
  const [busy, setBusy] = useState(false);

  const fetchLab = () => {
    api<LabResponse>('/api/lab')
      .then(setLab)
      .catch((e: Error) => setLoadErr(e.message));
  };
  useEffect(fetchLab, []);
  const load = () => {
    setLoadErr(null);
    fetchLab();
  };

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

  const act = (
    id: string,
    action: 'vote' | 'report' | 'approve' | 'remove'
  ) => {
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
    <div className="flex flex-col pb-8">
      <section className="pt-5">
        <div className="eyebrow">Card Lab</div>
        <h2 className="display text-[34px] leading-[1.02] m-0 mt-2">
          Pitch tomorrow’s card
        </h2>
        <p className="text-[16px] mt-2 mb-0">
          Write something people will argue about. Players vote, mods pick the
          winners, and chosen cards run with your name on them.
        </p>
      </section>

      <section className="pt-5 flex flex-col gap-4">
        <div className="-mx-5 sky px-5 pt-4 pb-3">
          <div className="eyebrow muted">Preview</div>
          <div className="display text-[26px] leading-[1.05] mt-1 min-h-[1.1em]">
            {subject.trim() || (
              <span className="muted">Your card appears here</span>
            )}
          </div>
          <div className="flex justify-between text-[15px] font-[600] mt-3">
            <span>{sp.left}</span>
            <span>{sp.right}</span>
          </div>
        </div>
        <label className="flex flex-col gap-1.5">
          <span className="text-[15px] font-[650]">Your card</span>
          <input
            type="text"
            value={subject}
            maxLength={70}
            placeholder="e.g. Clapping when the plane lands"
            onChange={(e) => setSubject(e.target.value)}
          />
          <span className="text-[13px] muted flex justify-between">
            <span>
              {blocked
                ? 'Keep it friendly: that one won’t pass the filter.'
                : 'No politics, no real people, no links.'}
            </span>
            <span>{subject.length}/70</span>
          </span>
        </label>
        <div>
          <div className="text-[15px] font-[650] mb-2">Its two ends</div>
          <div className="flex flex-wrap gap-1.5">
            {SPECTRA.map((s) => (
              <button
                type="button"
                key={s.id}
                className="chip"
                aria-pressed={spectrum === s.id}
                onClick={() => setSpectrum(s.id)}
              >
                {s.left} ↔ {s.right}
              </button>
            ))}
          </div>
        </div>
        {err && <div className="text-[15px] font-[650]">Not sent. {err}</div>}
        <button
          type="button"
          className="btn btn-primary w-full"
          disabled={Boolean(username) && !canPitch}
          onClick={pitch}
        >
          <span>
            {!username
              ? 'Log in to pitch a card'
              : lab?.pitchedToday
                ? 'One pitch a day. See you tomorrow.'
                : busy
                  ? 'Sending…'
                  : 'Send to the Lab'}
          </span>
          <Arrow />
        </button>
      </section>

      {loadErr && <Problem text={loadErr} onRetry={load} />}
      {!lab && !loadErr && <Loading text="Opening the Lab…" />}
      {lab && (
        <>
          <LabList
            title="Up next (approved)"
            cards={lab.approved}
            isMod={lab.isMod}
            onAct={act}
            empty="Nothing approved yet."
          />
          <LabList
            title="In the Lab · vote for the best"
            cards={lab.pending}
            isMod={lab.isMod}
            onAct={act}
            empty="The Lab is empty. Pitch the first card."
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
  <section className="pt-6">
    <div className="eyebrow mb-2">{title}</div>
    {cards.length === 0 ? (
      <p className="text-[15px] muted m-0">{empty}</p>
    ) : (
      <ul className="m-0 p-0 list-none border-t-[1.5px] border-[var(--line)]">
        {cards.map((c) => {
          const s = spectrumById(c.spectrum);
          return (
            <li
              key={c.id}
              className="py-3 border-b border-[rgba(21,63,67,0.25)]"
            >
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <div className="text-[16px] font-[650] leading-snug break-words">
                    {c.subject}
                  </div>
                  <div className="text-[13px] muted mt-0.5">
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
                  ▲ {c.votes}
                </button>
              </div>
              <div className="flex gap-4">
                {!c.mine && (
                  <button
                    type="button"
                    className="link text-[14px] muted"
                    onClick={() => onAct(c.id, 'report')}
                  >
                    Report
                  </button>
                )}
                {isMod && c.status === 'pending' && (
                  <button
                    type="button"
                    className="link text-[14px]"
                    onClick={() => onAct(c.id, 'approve')}
                  >
                    Approve
                  </button>
                )}
                {isMod && (
                  <button
                    type="button"
                    className="link text-[14px]"
                    onClick={() => onAct(c.id, 'remove')}
                  >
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
