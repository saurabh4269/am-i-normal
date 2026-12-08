import { Hono } from 'hono';
import type { UiResponse } from '@devvit/web/shared';
import { context } from '@devvit/web/server';
import { isDayKey } from '../../shared/game';
import { createPost } from '../core/post';
import { settleOpenDays, todayKey } from '../core/hive';

export const menu = new Hono();

const go = (postId: string): UiResponse => ({
  navigateTo: `https://reddit.com/r/${context.subredditName}/comments/${postId}`,
});

// Moderator: post today's cards now (the scheduler also does this daily).
menu.post('/post-create', async (c) => {
  try {
    const post = await createPost();
    return c.json<UiResponse>(go(post.id), 200);
  } catch (error) {
    console.error('post-create failed', error);
    return c.json<UiResponse>({ showToast: 'Could not create the post' }, 400);
  }
});

// Moderator: run the daily close now (same idempotent job the scheduler runs at 00:02 UTC; only past days with real takes).
menu.post('/settle-now', async (c) => {
  try {
    const done = await settleOpenDays();
    return c.json<UiResponse>({
      showToast: done.length
        ? `Settled ${done.join(', ')}`
        : 'Nothing to settle: past days are settled or have no takes',
    });
  } catch (error) {
    console.error('settle-now failed', error);
    return c.json<UiResponse>({ showToast: 'Settle failed' });
  }
});

// Moderator: post an earlier day (for archives and catch-up).
menu.post('/post-day', (c) =>
  c.json<UiResponse>({
    showForm: {
      name: 'dayForm',
      form: {
        title: 'Post an Am I Normal? day',
        acceptLabel: 'Post',
        fields: [
          {
            type: 'string',
            name: 'day',
            label: 'Day (YYYY-MM-DD, today or earlier)',
            defaultValue: todayKey(),
          },
        ],
      },
    },
  })
);

export const forms = new Hono();

forms.post('/post-day', async (c) => {
  const { day } = await c.req.json<{ day?: string }>();
  if (!isDayKey(day) || day > todayKey() || day < '2026-12-01') {
    return c.json<UiResponse>({
      showToast: 'Use a date from 2026-12-01 to today',
    });
  }
  try {
    const post = await createPost(day);
    return c.json<UiResponse>(go(post.id));
  } catch (error) {
    console.error('post-day failed', error);
    return c.json<UiResponse>({ showToast: 'Could not create the post' });
  }
});
