import { Hono } from 'hono';
import type { TaskRequest, TaskResponse } from '@devvit/web/server';
import { createDailyPostIfMissing } from '../core/post';
import { settleOpenDays } from '../core/hive';

export const scheduler = new Hono();

// Fires just after 00:00 UTC: settle every finished edition (yesterday, and any earlier day posted late), then post today's cards.
scheduler.post('/daily-post', async (c) => {
  await c.req.json<TaskRequest>();
  try {
    const settled = await settleOpenDays();
    console.log(`settled: ${settled.join(', ') || 'none'}`);
  } catch (error) {
    console.error('settle failed', error);
  }
  try {
    const result = await createDailyPostIfMissing();
    console.log(
      `daily-post: ${result.created ? 'created' : 'already existed'} ${result.id}`
    );
    return c.json<TaskResponse>({ status: 'ok' }, 200);
  } catch (error) {
    console.error('daily-post failed', error);
    return c.json<TaskResponse>({ status: 'error' }, 500);
  }
});
