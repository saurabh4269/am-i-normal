import { context, reddit, redis } from '@devvit/web/server';
import type {
  CardPlay,
  CivilWar,
  Crowd,
  InitResponse,
  LeaderRow,
  MyDay,
  PlayerStats,
  Reveal,
  Standing,
  YesterdayResponse,
  DaysResponse,
  DrawerCard,
  DaySummary,
} from '../../shared/api';
import {
  CARDS_PER_DAY,
  EPOCH_DAY,
  addDays,
  archetypeFor,
  leanFor,
  baseCardsFor,
  cardScore,
  dayKeyOf,
  dayNumber,
  emptyHist,
  histMedian,
  histSpread,
  histTotal,
  CIVIL_WAR_MIN,
  packHist,
  shareNear,
  toCard,
  type Card,
  type Hist,
} from '../../shared/game';

// Redis layout (per installation = per subreddit). userIds are t2_ ids.
//   cards:{day}        string  JSON Card[] frozen the first time a day is read
//   h:{day}:{i}        hash    bucket "0".."100" -> count of takes on card i
//   p:{day}:{uid}      hash    c0..c4 -> JSON {t,g,s}; sr / df flags (shared result, defended)
//   lb:{day}           zset    uid -> provisional total (complete runs only)
//   fin:{day}          zset    uid -> final total after settlement
//   fmed:{day}         string  JSON number[] final medians (presence = settled)
//   names              hash    uid -> username
//   u:{uid}            hash    streak, best, days, last
//   mod:{uid}          string  "1"/"0" cached moderator check (10 min)
//   post:{day}         string  post id of the daily post
//   pin:{postId}       string  id of the pinned prompt comment

export const todayKey = (): string => dayKeyOf(Date.now());

type StoredPlay = { t: number; g: number; s: number };

// ---------- cards ----------

const popApprovedLabCard = async (): Promise<{
  id: string;
  card: Card;
} | null> => {
  const top = await redis.zRange('lab:queue', 0, 0, {
    by: 'rank',
    reverse: true,
  });
  const id = top[0]?.member;
  if (!id) return null;
  // zRem returns 1 only for the caller that actually removed it: no double use.
  if (!(await redis.zRem('lab:queue', [id]))) return null;
  const c = await redis.hGetAll(`lab:c:${id}`);
  if (!c?.s || !c.sp) return null;
  await redis.hSet(`lab:c:${id}`, { ran: todayKey() });
  return { id, card: toCard(c.s, c.sp, c.a) };
};

/** Cards for a day. Today's set may include one approved Card Lab card (slot 4). */
export const getCards = async (day: string): Promise<Card[]> => {
  const frozen = await redis.get(`cards:${day}`);
  if (frozen) {
    try {
      return JSON.parse(frozen) as Card[];
    } catch {
      // fall through and rebuild
    }
  }
  const cards = baseCardsFor(day);
  let lab: { id: string; card: Card } | null = null;
  if (day === todayKey()) {
    lab = await popApprovedLabCard();
    if (lab) cards[3] = lab.card;
  }
  const ok = await redis.set(`cards:${day}`, JSON.stringify(cards), {
    nx: true,
  });
  if (!ok) {
    // someone else froze the day first; give the lab card back and use theirs
    if (lab)
      await redis
        .zAdd('lab:queue', { member: lab.id, score: 0 })
        .catch(() => 0);
    const again = await redis.get(`cards:${day}`);
    if (again) return JSON.parse(again) as Card[];
  }
  return cards;
};

// ---------- crowds ----------

export const readHist = async (day: string, i: number): Promise<Hist> => {
  const raw = await redis.hGetAll(`h:${day}:${i}`);
  const h = emptyHist();
  for (const [k, v] of Object.entries(raw ?? {})) {
    const b = Number(k);
    if (Number.isInteger(b) && b >= 0 && b <= 100) h[b] = Number(v) || 0;
  }
  return h;
};

export const crowdOf = (h: Hist): Crowd => ({
  hist: packHist(h),
  n: histTotal(h),
  median: histMedian(h),
});

const readAllHists = (day: string): Promise<Hist[]> =>
  Promise.all(
    Array.from({ length: CARDS_PER_DAY }, (_, i) => readHist(day, i))
  );

// ---------- players ----------

const readPlays = async (
  day: string,
  uid: string
): Promise<{ plays: StoredPlay[]; flags: Record<string, string> }> => {
  const raw = (await redis.hGetAll(`p:${day}:${uid}`)) ?? {};
  const plays: StoredPlay[] = [];
  for (let i = 0; i < CARDS_PER_DAY; i++) {
    const v = raw[`c${i}`];
    if (!v) break;
    try {
      plays.push(JSON.parse(v) as StoredPlay);
    } catch {
      break;
    }
  }
  return { plays, flags: raw };
};

const finalMedians = async (day: string): Promise<number[] | null> => {
  const raw = await redis.get(`fmed:${day}`);
  if (!raw) return null;
  try {
    return JSON.parse(raw) as number[];
  } catch {
    return null;
  }
};

export const getStats = async (uid: string): Promise<PlayerStats | null> => {
  const h = await redis.hGetAll(`u:${uid}`);
  if (!h || !h.days) return null;
  // A streak is only alive if the last counted day was today or yesterday.
  const last = h.last ?? '';
  const alive = last === todayKey() || last === addDays(todayKey(), -1);
  return {
    streak: alive ? Number(h.streak ?? 0) : 0,
    best: Number(h.best ?? 0),
    days: Number(h.days ?? 0),
  };
};

const bumpStats = async (
  uid: string,
  day: string,
  countsForStreak: boolean
) => {
  const key = `u:${uid}`;
  const h = (await redis.hGetAll(key)) ?? {};
  const days = Number(h.days ?? 0) + 1;
  let streak = Number(h.streak ?? 0);
  let best = Number(h.best ?? 0);
  const update: Record<string, string> = { days: String(days) };
  if (countsForStreak && h.last !== day) {
    streak = h.last === addDays(day, -1) ? streak + 1 : 1;
    best = Math.max(best, streak);
    update.streak = String(streak);
    update.best = String(best);
    update.last = day;
  }
  await redis.hSet(key, update);
};

export const isModerator = async (): Promise<boolean> => {
  const { userId, username, subredditName } = context;
  if (!userId || !username) return false;
  const cached = await redis.get(`mod:${userId}`);
  if (cached) return cached === '1';
  let mod = false;
  try {
    const list = await reddit.getModerators({ subredditName, username }).all();
    mod = list.some((u) => u.username.toLowerCase() === username.toLowerCase());
  } catch (error) {
    console.error('getModerators failed', error);
  }
  await redis.set(`mod:${userId}`, mod ? '1' : '0', {
    expiration: new Date(Date.now() + 600_000),
  });
  return mod;
};

// ---------- boards ----------

const topOf = async (key: string, limit: number): Promise<LeaderRow[]> => {
  const rows = await redis.zRange(key, 0, limit - 1, {
    by: 'rank',
    reverse: true,
  });
  if (rows.length === 0) return [];
  const names = await redis.hMGet(
    'names',
    rows.map((r) => r.member)
  );
  return rows.map((r, i) => ({
    rank: i + 1,
    username: names[i] ?? 'someone',
    score: r.score,
  }));
};

const standingIn = async (key: string, uid: string): Promise<Standing> => {
  const players = await redis.zCard(key);
  const asc = await redis.zRank(key, uid);
  if (asc === undefined) return { players, percentile: null, rank: null };
  const rank = players - asc;
  const percentile =
    players >= 5 ? Math.round((asc / (players - 1)) * 100) : null;
  return { players, percentile, rank };
};

const civilWarOf = (cards: Card[], hists: Hist[]): CivilWar | null => {
  let best: CivilWar | null = null;
  hists.forEach((h, index) => {
    if (histTotal(h) < CIVIL_WAR_MIN) return;
    const spread = histSpread(h);
    if (!best || spread > best.spread) {
      best = {
        index,
        subject: cards[index]?.subject ?? '',
        crowd: crowdOf(h),
        spread: Math.round(spread),
      };
    }
  });
  return best;
};

// ---------- settlement ----------

/** Freezes a finished day's medians and computes everyone's final score. Idempotent. */
export const settleDay = async (day: string): Promise<boolean> => {
  if (day >= todayKey()) return false;
  if (await redis.exists(`fmed:${day}`)) return true;
  const hists = await readAllHists(day);
  // nobody has played this day yet (e.g. an archive post): don't freeze placeholder middles of 50.
  // It stays open and settles at the first daily close after someone plays it.
  if (hists.every((h) => histTotal(h) === 0)) return false;
  const medians = hists.map(histMedian);
  const members = await redis.zRange(`lb:${day}`, 0, -1, { by: 'rank' });
  for (const m of members) {
    const { plays } = await readPlays(day, m.member);
    if (plays.length < CARDS_PER_DAY) continue;
    const total = plays.reduce(
      (a, p, i) => a + cardScore(p.g, medians[i] ?? 50, i),
      0
    );
    await redis.zAdd(`fin:${day}`, { member: m.member, score: total });
  }
  await redis.set(`fmed:${day}`, JSON.stringify(medians));
  return true;
};

/** Every edition settles at the first daily close after it ran: yesterday, plus any earlier day that was posted late. */
export const settleOpenDays = async (): Promise<string[]> => {
  const today = todayKey();
  const posts = (await redis.hGetAll('posts')) ?? {};
  const days = new Set<string>([addDays(today, -1), ...Object.keys(posts)]);
  const done: string[] = [];
  for (const d of [...days].sort()) {
    if (d >= today) continue;
    // repair: a day frozen before anyone finished it (old builds froze empty days at 50) re-settles once someone has
    if (
      (await redis.exists(`fmed:${d}`)) &&
      (await redis.zCard(`fin:${d}`)) === 0 &&
      (await redis.zCard(`lb:${d}`)) > 0
    ) {
      await redis.del(`fmed:${d}`);
    }
    if (await redis.exists(`fmed:${d}`)) continue;
    if (await settleDay(d)) done.push(d);
  }
  return done;
};

// ---------- the main read model ----------

const myDayOf = (
  plays: StoredPlay[],
  flags: Record<string, string>,
  finalMeds: number[] | null,
  liveMeds: number[]
): MyDay => {
  const complete = plays.length === CARDS_PER_DAY;
  const final = complete && finalMeds !== null;
  const cardPlays: CardPlay[] = plays.map((p, i) => ({
    take: p.t,
    guess: p.g,
    // provisional scores follow the live crowd (the first player's guess is only really scored once others arrive)
    score: final
      ? cardScore(p.g, finalMeds![i] ?? 50, i)
      : liveMeds.length
        ? cardScore(p.g, liveMeds[i] ?? 50, i)
        : p.s,
  }));
  const medsForType = finalMeds ?? liveMeds;
  return {
    plays: cardPlays,
    complete,
    total: cardPlays.reduce((a, p) => a + p.score, 0),
    archetype: complete
      ? archetypeFor(
          plays.map((p) => ({ take: p.t, guess: p.g })),
          medsForType
        )
      : null,
    final,
    sharedResult: flags.sr === '1',
    defended: flags.df === '1',
    defendedUrl: flags.dfu ?? null,
  };
};

export const buildState = async (day: string): Promise<InitResponse> => {
  const { userId, username } = context;
  const isToday = day === todayKey();
  const [cards, hist0, finalMeds] = await Promise.all([
    getCards(day),
    readHist(day, 0),
    finalMedians(day),
  ]);
  const players = histTotal(hist0);

  let mine: MyDay | null = null;
  let crowds: Crowd[] | null = null;
  let standing: Standing | null = null;
  let civilWar: CivilWar | null = null;
  let stats: PlayerStats | null = null;
  let isMod = false;

  const boardKey = finalMeds ? `fin:${day}` : `lb:${day}`;

  if (userId) {
    const [{ plays, flags }, st, mod] = await Promise.all([
      readPlays(day, userId),
      getStats(userId),
      isModerator(),
    ]);
    stats = st;
    isMod = mod;
    if (plays.length > 0) {
      let liveMeds: number[] = [];
      if (plays.length === CARDS_PER_DAY) {
        const hists = await readAllHists(day);
        crowds = hists.map(crowdOf);
        liveMeds = crowds.map((c) => c.median);
        civilWar = civilWarOf(cards, hists);
        standing = await standingIn(boardKey, userId);
      }
      mine = myDayOf(plays, flags, finalMeds, liveMeds);
      if (mine.complete && !finalMeds) {
        // keep the provisional board in step with the live rescore
        const was = await redis.zScore(`lb:${day}`, userId);
        if (was !== undefined && was !== null && was !== mine.total)
          await redis.zAdd(`lb:${day}`, { member: userId, score: mine.total });
      }
    }
  }

  const top = await topOf(boardKey, 3);

  return {
    type: 'init',
    day,
    number: dayNumber(day),
    isToday,
    cards,
    username: username ?? null,
    isMod,
    newbie: !stats || stats.days < 2,
    players,
    previewCrowd: players >= 5 ? crowdOf(hist0) : null,
    mine,
    crowds,
    standing,
    civilWar,
    top,
    stats,
    settled: finalMeds !== null,
    warmup: (await warmupPick(day)) !== null,
  };
};

// ---------- writes ----------

export class GameError extends Error {
  constructor(
    message: string,
    readonly status: 400 | 401 | 409 = 400
  ) {
    super(message);
  }
}

/** Locks one card for the current user (first play only) and returns the reveal. */
export const lockCard = async (
  day: string,
  index: number,
  take: number,
  guess: number
): Promise<Reveal> => {
  const { userId, username } = context;
  if (!userId || !username)
    throw new GameError('Log in to hang your take.', 401);
  const { plays } = await readPlays(day, userId);
  if (plays.length >= CARDS_PER_DAY)
    throw new GameError(
      'You already played this day. Practice runs are not scored.',
      409
    );
  if (index !== plays.length)
    throw new GameError('Cards are played in order.', 409);

  const key = `p:${day}:${userId}`;
  const claimed = await redis.hSetNX(
    key,
    `c${index}`,
    JSON.stringify({ t: take, g: guess, s: 0 })
  );
  if (!claimed) throw new GameError('That card is already locked in.', 409);

  await redis.hIncrBy(`h:${day}:${index}`, String(take), 1);
  const h = await readHist(day, index);
  const crowd = crowdOf(h);
  const score = cardScore(guess, crowd.median, index);
  await redis.hSet(key, {
    [`c${index}`]: JSON.stringify({
      t: take,
      g: guess,
      s: score,
    } satisfies StoredPlay),
  });

  if (index === CARDS_PER_DAY - 1) {
    const total = plays.reduce((a, p) => a + p.s, 0) + score;
    await redis.hSet('names', { [userId]: username });
    await redis.zAdd(`lb:${day}`, { member: userId, score: total });
    await bumpStats(userId, day, day === todayKey());
  }

  return {
    index,
    crowd,
    play: { take, guess, score },
    near: shareNear(h, take),
  };
};

export const peekCrowd = async (day: string, index: number): Promise<Crowd> => {
  const { userId } = context;
  if (userId) {
    // Logged-in players only see a crowd after locking that card (or finishing the day).
    const { plays } = await readPlays(day, userId);
    if (plays.length <= index && plays.length < CARDS_PER_DAY) {
      throw new GameError('Lock in your take first.', 409);
    }
  }
  return crowdOf(await readHist(day, index));
};

export const setFlag = async (
  day: string,
  flag: 'sr' | 'df'
): Promise<boolean> => {
  const { userId } = context;
  if (!userId) return false;
  return Boolean(await redis.hSetNX(`p:${day}:${userId}`, flag, '1'));
};

/** Remember where the player's own defended take lives, so the result can link to it. */
export const rememberDefended = async (day: string, url: string) => {
  const { userId } = context;
  if (userId && url.startsWith('https://'))
    await redis.hSet(`p:${day}:${userId}`, { dfu: url });
};

export const clearFlag = async (day: string, flag: 'sr' | 'df') => {
  const { userId } = context;
  if (userId) await redis.hDel(`p:${day}:${userId}`, [flag]);
};

export const readOwnPlays = async (day: string) => {
  const { userId } = context;
  if (!userId) return null;
  return (await readPlays(day, userId)).plays;
};

// ---------- yesterday ----------

export const buildYesterday = async (
  day: string
): Promise<YesterdayResponse> => {
  const prev = addDays(day, -1);
  await settleDay(prev);
  const [cards, hists, finalMeds] = await Promise.all([
    getCards(prev),
    readAllHists(prev),
    finalMedians(prev),
  ]);
  const boardKey = finalMeds ? `fin:${prev}` : `lb:${prev}`;
  const { userId } = context;
  let mine: YesterdayResponse['mine'] = null;
  if (userId) {
    const { plays } = await readPlays(prev, userId);
    if (plays.length === CARDS_PER_DAY) {
      const meds = finalMeds ?? hists.map(histMedian);
      const scored = plays.map((p, i) => ({
        take: p.t,
        guess: p.g,
        score: cardScore(p.g, meds[i] ?? 50, i),
      }));
      const st = await standingIn(boardKey, userId);
      mine = {
        total: scored.reduce((a, p) => a + p.score, 0),
        rank: st.rank,
        plays: scored,
      };
    }
  }
  return {
    type: 'yesterday',
    day: prev,
    number: dayNumber(prev),
    cards,
    crowds: hists.map(crowdOf),
    top: await topOf(boardKey, 5),
    mine,
    players: histTotal(hists[0] ?? emptyHist()),
    civilWar: civilWarOf(cards, hists),
    settled: finalMeds !== null,
  };
};

// ---------- past lines ----------

/** Remembers which post plays which day, so past days can link to their own post. */
export const rememberPost = async (day: string, postId: string | undefined) => {
  if (!postId) return;
  const known = await redis.hGet('posts', day);
  if (!known) await redis.hSet('posts', { [day]: postId });
};

/** The last seven days up to this post's day: card 1 and its real crowd. Reads only; never freezes a day. */
export const buildDays = async (day: string): Promise<DaysResponse> => {
  const sub = context.subredditName;
  const posts = (await redis.hGetAll('posts')) ?? {};
  const today = todayKey();
  const days: DaySummary[] = [];
  // the newest week of posted days up to today (so an old post can reach newer ones); days with no post are skipped
  for (let k = 13; k >= 0; k--) {
    const d = addDays(today, -k);
    if (d < EPOCH_DAY) continue;
    if (!posts[d] && d !== day) continue;
    const frozen = await redis.get(`cards:${d}`);
    let cards: Card[] = baseCardsFor(d);
    if (frozen) {
      try {
        cards = JSON.parse(frozen) as Card[];
      } catch {
        // keep the base cards
      }
    }
    const c = cards[0]!;
    const pid = posts[d];
    days.push({
      day: d,
      number: dayNumber(d),
      subject: c.subject,
      left: c.left,
      right: c.right,
      crowd: crowdOf(await readHist(d, 0)),
      url:
        pid && sub
          ? `https://www.reddit.com/r/${sub}/comments/${pid.replace(/^t3_/, '')}/`
          : null,
      current: d === day,
    });
  }
  // your drawer: a verdict card for every day you finished, from your own stored plays (p:<day>:<uid>)
  const drawer: DrawerCard[] = [];
  const uid = context.userId;
  if (uid) {
    for (const d of days) {
      const { plays, flags } = await readPlays(d.day, uid);
      if (plays.length < CARDS_PER_DAY) continue;
      const fm = await finalMedians(d.day);
      const hists = await readAllHists(d.day);
      const players = histTotal(hists[0]!);
      if (!fm && players <= 1) {
        // held back until the crowd arrives, as on the result screen: the card goes in face down
        const lean = leanFor(plays.map((p) => ({ take: p.t, guess: p.g })));
        drawer.push({
          day: d.day,
          number: d.number,
          id: 'pending',
          name: 'Face down',
          total: 0,
          final: false,
          pending: true,
          ...(lean ? { lean: lean.archetype.name } : {}),
        });
        continue;
      }
      const mine = myDayOf(
        plays,
        flags,
        fm,
        hists.map((h) => crowdOf(h).median)
      );
      if (!mine.archetype) continue;
      drawer.push({
        day: d.day,
        number: d.number,
        id: mine.archetype.id,
        name: mine.archetype.name,
        total: mine.total,
        final: mine.final,
      });
    }
  }
  return { type: 'days', days: days.slice(-7), drawer };
};

// ---------- warm-up: one practice card from an earlier day, so today's crowd is never shown before your real take ----------
/** The warm-up card: of the last 7 posted days before this post's day, the card with the most real takes. Null when none has any. */
export const warmupPick = async (
  today: string
): Promise<{ day: string; index: number; n: number } | null> => {
  const posts = (await redis.hGetAll('posts')) ?? {};
  const past = Object.keys(posts).filter(
    (d) => d < today && d >= addDays(today, -7)
  );
  let best: { day: string; index: number; n: number } | null = null;
  for (const d of past.sort()) {
    const hists = await readAllHists(d);
    hists.forEach((h, index) => {
      const n = histTotal(h);
      if (n > 0 && (!best || n > best.n)) best = { day: d, index, n };
    });
  }
  return best;
};
