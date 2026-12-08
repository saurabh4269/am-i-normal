import { reddit, redis } from '@devvit/web/server';
const todayKey = () => new Date().toISOString().slice(0, 10);
export const createPost = async (dayKey: string = todayKey()) => {
  const post = await reddit.submitCustomPost({ title: `Hivemind ${dayKey}`, entry: 'default', postData: { dayKey } });
  await redis.set(`post:${dayKey}`, post.id);
  return post;
};
export const createDailyPostIfMissing = async () => {
  const day = todayKey();
  const existing = await redis.get(`post:${day}`);
  if (existing) return { id: existing, created: false };
  const post = await createPost(day);
  return { id: post.id, created: true };
};
