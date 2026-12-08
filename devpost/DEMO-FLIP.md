# Showing a real verdict-card flip (for the demo video)

A verdict card is real only once a day has settled, which freezes its final crowd middles. So the flip can be filmed on a settled day with real takes. The playtest sub has one. Nothing here touches r/AmINormalDaily.

**Where:** r/wait_am_i_normal_dev, running 0.0.23. The public sub stays on 0.0.22 until the next approved install.

1. Open https://www.reddit.com/r/wait_am_i_normal_dev/ as a moderator (u/saurabh42).
2. From the subreddit's mod menu, run **"Am I Normal?: settle finished days now"**.
   - It runs the same idempotent daily-close job the scheduler runs at 00:02 UTC, just early.
   - It only settles past days that have real takes. Days frozen before anyone finished them (the old "middles of 50" bug) are re-settled from their real takes.
   - The toast lists the days it settled, or says there was nothing to settle.
3. Open #7: https://www.reddit.com/r/wait_am_i_normal_dev/comments/1yfnqo2/
   - Tap **See my result**. The verdict card flips in with its final score, measured against that day's real crowd middles.
4. Without step 2, the same thing happens on its own after 00:02 UTC (05:32 IST).

**Honesty notes**
- The crowd is whoever really played that day on the playtest sub, and the caption in the video should say how many. If the only player is the one filming, the middles are their own takes, so say "a crowd of one" rather than imply more.
- On the public sub, the first real flip arrives after #8 settles at 00:02 UTC (it has one real player).

Code: `src/server/routes/menu.ts` (`/settle-now`) → `settleOpenDays()` in `src/server/core/hive.ts`.
