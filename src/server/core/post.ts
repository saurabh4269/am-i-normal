import { reddit, redis } from '@devvit/web/server';
type T1 = `t1_${string}`;
type T3 = `t3_${string}`;
import { dayNumber, prettyDay } from '../../shared/game';
import { getCards, rememberPost, todayKey } from './hive';

const PROMPT =
  '👕 **Defend your takes here.** Which card split you from the crowd? Score-only replies go under this comment; tell us *why* at the top level.';

/** One pinned app comment per post: the parent for score-only replies. */
export const ensurePinnedPrompt = async (postId: string): Promise<string> => {
  const existing = await redis.get(`pin:${postId}`);
  if (existing) return existing;
  const comment = await reddit.submitComment({
    id: postId as T3,
    text: PROMPT,
    runAs: 'APP',
  });
  try {
    await comment.distinguish(true);
  } catch (error) {
    console.error('distinguish failed (app may not be a moderator yet)', error);
  }
  await redis.set(`pin:${postId}`, comment.id);
  console.log(`pinned prompt ${comment.id} on ${postId}`);
  return comment.id;
};

export const pinnedIdFor = async (postId: string): Promise<T1 | T3> =>
  (await ensurePinnedPrompt(postId)) as T1;

/** Creates the post for a day (today by default). The day travels in postData. */
export const createPost = async (day: string = todayKey()) => {
  const cards = await getCards(day);
  const first = cards[0]?.subject ?? 'today';
  const title = `Am I Normal? #${dayNumber(day)} · ${prettyDay(day)}: where do you stand on “${first}”?`;
  const post = await reddit.submitCustomPost({
    title: title.slice(0, 290),
    entry: 'default',
    postData: { dayKey: day },
  });
  if (day === todayKey()) await redis.set(`post:${day}`, post.id);
  await rememberPost(day, post.id);
  console.log(`post created ${post.id} day=${day}`);
  if (day === todayKey()) {
    // the newest day is pinned in slot 1 (replacing yesterday's pin); earlier-day posts are never pinned
    try {
      await post.sticky(1);
    } catch (error) {
      console.error('sticky failed (app may not be a moderator yet)', error);
    }
  }
  try {
    await ensurePinnedPrompt(post.id);
  } catch (error) {
    console.error('pinned prompt failed', error);
  }
  return post;
};

/** Scheduler + install trigger: one post per day, even if the job fires twice. */
export const createDailyPostIfMissing = async () => {
  const day = todayKey();
  const claimed = await redis.set(`post:${day}`, 'pending', { nx: true });
  console.log(`daily post nx claim=${JSON.stringify(claimed)}`);
  if (!claimed)
    return { id: (await redis.get(`post:${day}`)) ?? '', created: false };
  try {
    const post = await createPost(day);
    return { id: post.id, created: true };
  } catch (error) {
    await redis.del(`post:${day}`);
    throw error;
  }
};
