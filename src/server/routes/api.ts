import { Hono, type Context as HonoContext } from 'hono';
import { context, reddit } from '@devvit/web/server';
import type {
  CommentRequest,
  CommentResponse,
  ErrorResponse,
  LabActionRequest,
  LockRequest,
  LockResponse,
  PeekRequest,
  PeekResponse,
  PitchRequest,
  WarmupResponse,
} from '../../shared/api';
import {
  CARDS_PER_DAY,
  accuracyEmoji,
  clampValue,
  dayNumber,
  isDayKey,
} from '../../shared/game';
import {
  GameError,
  buildState,
  buildDays,
  rememberDefended,
  buildYesterday,
  rememberPost,
  clearFlag,
  getCards,
  lockCard,
  peekCrowd,
  readOwnPlays,
  readHist,
  setFlag,
  todayKey,
  warmupPick,
  crowdOf,
} from '../core/hive';
import { getLab, labAction, pitchCard } from '../core/lab';
import { pinnedIdFor } from '../core/post';
import { histMedian } from '../../shared/game';

export const api = new Hono();

const fail = (message: string): ErrorResponse => ({ status: 'error', message });

/** The day this post plays. Posts without postData fall back to today. */
const postDay = (): string => {
  const data = context.postData as { dayKey?: unknown } | undefined;
  return isDayKey(data?.dayKey) ? data.dayKey : todayKey();
};

const handle = (c: HonoContext, error: unknown) => {
  if (error instanceof GameError)
    return c.json(fail(error.message), error.status);
  console.error('api error', error);
  return c.json(
    fail('Too many people at the line. Try again in a moment.'),
    500
  );
};

api.get('/init', async (c) => {
  try {
    const s = await buildState(postDay());
    await rememberPost(s.day, context.postId).catch(() => undefined);
    console.log(
      `init day=${s.day} user=${s.username ?? '-'} players=${s.players} mine=${s.mine?.plays.length ?? 0} mod=${s.isMod}`
    );
    return c.json(s);
  } catch (error) {
    return handle(c, error);
  }
});

api.post('/lock', async (c) => {
  try {
    const body = await c.req.json<LockRequest>();
    const day = postDay();
    if (body.day !== day)
      throw new GameError('This post is for a different day.');
    const index = Number(body.index);
    const take = clampValue(body.take);
    const guess = clampValue(body.guess);
    if (
      !Number.isInteger(index) ||
      index < 0 ||
      index >= CARDS_PER_DAY ||
      take === null ||
      guess === null
    ) {
      throw new GameError('That take didn’t make sense. Try again.');
    }
    const reveal = await lockCard(day, index, take, guess);
    console.log(
      `lock day=${day} card=${index} take=${take} guess=${guess} n=${reveal.crowd.n} median=${reveal.crowd.median} score=${reveal.play.score}`
    );
    return c.json<LockResponse>({
      type: 'lock',
      reveal,
      state: await buildState(day),
    });
  } catch (error) {
    return handle(c, error);
  }
});

api.post('/peek', async (c) => {
  try {
    const body = await c.req.json<PeekRequest>();
    const day = postDay();
    const index = Number(body.index);
    if (
      body.day !== day ||
      !Number.isInteger(index) ||
      index < 0 ||
      index >= CARDS_PER_DAY
    ) {
      throw new GameError('Unknown card.');
    }
    return c.json<PeekResponse>({
      type: 'peek',
      crowd: await peekCrowd(day, index),
    });
  } catch (error) {
    return handle(c, error);
  }
});

api.get('/warmup', async (c) => {
  try {
    const pick = await warmupPick(postDay());
    if (!pick) throw new GameError('No earlier card has takes yet.');
    const cards = await getCards(pick.day);
    return c.json<WarmupResponse>({
      type: 'warmup',
      day: pick.day,
      number: dayNumber(pick.day),
      index: pick.index,
      card: cards[pick.index]!,
    });
  } catch (error) {
    return handle(c, error);
  }
});

// the warm-up's crowd: only for an earlier day than this post's, never today's (no spoilers before your real take)
api.post('/warmup/peek', async (c) => {
  try {
    const body = await c.req.json<{ day: string; index?: number }>();
    const index = body.index ?? 0;
    if (
      !isDayKey(body.day) ||
      body.day >= postDay() ||
      !Number.isInteger(index) ||
      index < 0 ||
      index > 4
    )
      throw new GameError('Unknown card.');
    return c.json<PeekResponse>({
      type: 'peek',
      crowd: crowdOf(await readHist(body.day, index)),
    });
  } catch (error) {
    return handle(c, error);
  }
});

api.get('/yesterday', async (c) => {
  try {
    return c.json(await buildYesterday(postDay()));
  } catch (error) {
    return handle(c, error);
  }
});

api.get('/days', async (c) => {
  try {
    return c.json(await buildDays(postDay()));
  } catch (error) {
    return handle(c, error);
  }
});

api.get('/lab', async (c) => {
  try {
    return c.json(await getLab());
  } catch (error) {
    return handle(c, error);
  }
});

api.post('/lab/pitch', async (c) => {
  try {
    const body = await c.req.json<PitchRequest>();
    await pitchCard(body.subject, body.spectrum);
    return c.json(await getLab());
  } catch (error) {
    return handle(c, error);
  }
});

api.post('/lab/action', async (c) => {
  try {
    const body = await c.req.json<LabActionRequest>();
    await labAction(body.id, body.action);
    return c.json(await getLab());
  } catch (error) {
    return handle(c, error);
  }
});

// Comments are posted as the player, only after they confirm a preview in the UI.
// Score-only -> reply to the pinned prompt. With their own words -> top level.
// See reddit/docs/docs/guides/best-practices/game-score-comments.md
api.post('/comment', async (c) => {
  try {
    const { postId, userId } = context;
    if (!postId || !userId) throw new GameError('Log in to comment.', 401);
    const body = await c.req.json<CommentRequest>();
    const day = postDay();
    if (body.day !== day)
      throw new GameError('This post is for a different day.');
    const plays = (await readOwnPlays(day)) ?? [];
    if (plays.length < CARDS_PER_DAY)
      throw new GameError('Finish all five cards first.');

    if (body.kind === 'result') {
      if (!(await setFlag(day, 'sr')))
        throw new GameError('You already posted today’s result.', 409);
      const hists = await Promise.all(plays.map((_, i) => readHist(day, i)));
      const meds = hists.map(histMedian);
      const total = plays.reduce((a, p) => a + p.s, 0);
      const row = plays
        .map((p, i) => accuracyEmoji(p.g, meds[i] ?? 50))
        .join('');
      const text = `Am I Normal? #${dayNumber(day)} · ${total}/600\n\n${row}`;
      try {
        const parent = await pinnedIdFor(postId);
        const comment = await reddit.submitComment({
          id: parent,
          text,
          runAs: 'USER',
        });
        console.log(`comment result ${comment.id} parent=${parent}`);
        return c.json<CommentResponse>({
          type: 'comment',
          commentId: comment.id,
        });
      } catch (error) {
        await clearFlag(day, 'sr');
        throw error;
      }
    }

    if (body.kind === 'defend') {
      const text = typeof body.text === 'string' ? body.text.trim() : '';
      if (text.length < 20 || text.length > 2000)
        throw new GameError(
          'Add a sentence or two of your own (20+ characters).'
        );
      const cards = await getCards(day);
      const card = cards[Number(body.index)];
      if (!card) throw new GameError('Pick one of today’s cards.');
      if (!(await setFlag(day, 'df')))
        throw new GameError('You already defended a take today.', 409);
      try {
        const comment = await reddit.submitComment({
          id: postId,
          text,
          runAs: 'USER',
        });
        console.log(`comment defend ${comment.id}`);
        await rememberDefended(day, comment.url).catch(() => undefined);
        return c.json<CommentResponse>({
          type: 'comment',
          commentId: comment.id,
          url: comment.url,
        });
      } catch (error) {
        await clearFlag(day, 'df');
        throw error;
      }
    }
    throw new GameError('Unknown comment type.');
  } catch (error) {
    return handle(c, error);
  }
});
