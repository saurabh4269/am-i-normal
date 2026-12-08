import { context, redis } from '@devvit/web/server';
import type { LabCard, LabResponse } from '../../shared/api';
import { cleanSubject, containsBlocked } from '../../shared/game';
import { SPECTRA } from '../../shared/cards';
import { GameError, isModerator, todayKey } from './hive';

// Card Lab (player-written cards):
//   lab:seq            counter for ids
//   lab:c:{id}         hash  s (subject), sp (spectrum id), a (author name), aid (author id), t (ms)
//   lab:pending        zset  id -> votes (waiting for a moderator)
//   lab:queue          zset  id -> votes (approved; the top one runs as card 4 of the next new day)
//   lab:v:{id}         hash  uid -> 1 (one vote per user)
//   lab:r:{id}         hash  uid -> 1 (reports; 3 hide the card until a mod looks)
//   lab:hidden         zset  id -> reports
//   lab:pitched:{day}  hash  uid -> id (one pitch per user per day)

const REPORTS_TO_HIDE = 3;

const readCards = async (
  key: string,
  uid: string | undefined,
  status: LabCard['status']
): Promise<LabCard[]> => {
  const rows = await redis.zRange(key, 0, 39, { by: 'rank', reverse: true });
  const out: LabCard[] = [];
  for (const r of rows) {
    const c = await redis.hGetAll(`lab:c:${r.member}`);
    if (!c?.s) continue;
    const voted = uid ? await redis.hGet(`lab:v:${r.member}`, uid) : undefined;
    out.push({
      id: r.member,
      subject: c.s,
      spectrum: c.sp ?? 'fine',
      author: c.a ?? 'someone',
      votes: r.score,
      votedByMe: Boolean(voted),
      mine: Boolean(uid && c.aid === uid),
      status,
    });
  }
  return out;
};

export const getLab = async (): Promise<LabResponse> => {
  const uid = context.userId;
  const [pending, approved, isMod, pitched] = await Promise.all([
    readCards('lab:pending', uid, 'pending'),
    readCards('lab:queue', uid, 'approved'),
    isModerator(),
    uid
      ? redis.hGet(`lab:pitched:${todayKey()}`, uid)
      : Promise.resolve(undefined),
  ]);
  return {
    type: 'lab',
    pending,
    approved,
    isMod,
    pitchedToday: Boolean(pitched),
  };
};

export const pitchCard = async (
  rawSubject: unknown,
  rawSpectrum: unknown
): Promise<string> => {
  const { userId, username } = context;
  if (!userId || !username) throw new GameError('Log in to pitch a card.', 401);
  const subject = cleanSubject(rawSubject);
  if (!subject)
    throw new GameError(
      'Cards are 4 to 70 characters, with no links or usernames.'
    );
  if (containsBlocked(subject))
    throw new GameError('Keep it friendly: that card didn’t pass the filter.');
  if (
    typeof rawSpectrum !== 'string' ||
    !SPECTRA.some((s) => s.id === rawSpectrum)
  ) {
    throw new GameError('Pick a dial for your card.');
  }
  const day = todayKey();
  const claimed = await redis.hSetNX(`lab:pitched:${day}`, userId, 'pending');
  if (!claimed)
    throw new GameError(
      'One pitch a day. Come back tomorrow with another!',
      409
    );
  await redis.expire(`lab:pitched:${day}`, 3 * 86_400);
  const id = String(await redis.incrBy('lab:seq', 1));
  await redis.hSet(`lab:c:${id}`, {
    s: subject,
    sp: rawSpectrum,
    a: username,
    aid: userId,
    t: String(Date.now()),
  });
  await redis.hSet(`lab:pitched:${day}`, { [userId]: id });
  await redis.zAdd('lab:pending', { member: id, score: 0 });
  return id;
};

const whereIs = async (
  id: string
): Promise<'lab:pending' | 'lab:queue' | null> => {
  if ((await redis.zScore('lab:pending', id)) !== undefined)
    return 'lab:pending';
  if ((await redis.zScore('lab:queue', id)) !== undefined) return 'lab:queue';
  return null;
};

export const labAction = async (
  id: unknown,
  action: unknown
): Promise<void> => {
  const { userId } = context;
  if (!userId) throw new GameError('Log in first.', 401);
  if (typeof id !== 'string' || !/^\d{1,9}$/.test(id))
    throw new GameError('Unknown card.');
  const where = await whereIs(id);
  if (!where) throw new GameError('That card is no longer in the Lab.');

  if (action === 'vote') {
    if (await redis.hSetNX(`lab:v:${id}`, userId, '1'))
      await redis.zIncrBy(where, id, 1);
    return;
  }
  if (action === 'report') {
    if (await redis.hSetNX(`lab:r:${id}`, userId, '1')) {
      const reports = await redis.hLen(`lab:r:${id}`);
      if (reports >= REPORTS_TO_HIDE) {
        await redis.zRem(where, [id]);
        await redis.zAdd('lab:hidden', { member: id, score: reports });
      }
    }
    return;
  }
  if (action === 'approve' || action === 'remove') {
    if (!(await isModerator()))
      throw new GameError('Only moderators can do that.', 401);
    const score = (await redis.zScore(where, id)) ?? 0;
    await redis.zRem(where, [id]);
    if (action === 'approve')
      await redis.zAdd('lab:queue', { member: id, score });
    return;
  }
  throw new GameError('Unknown action.');
};
