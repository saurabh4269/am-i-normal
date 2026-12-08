# Am I Normal?

> Where do you stand, and where does everyone else?

A daily Reddit game built on Devvit Web (codename: Hivemind). Every day there are five cards. Each card is a small, arguable thing on a dial: *"Replying-all just to say thanks"* from **Totally fine** to **Should be banned**. You set two needles: where **you** stand, and where you think **the hive** (everyone who played today) stands. Lock in, and every real placement swarms onto the dial as a bee. You score on how well you read the room, not on being right.

- App: `wait-am-i-normal` · https://developers.reddit.com/apps/wait-am-i-normal
- Demo subreddit: https://www.reddit.com/r/wait_am_i_normal_dev/
- Today's demo post: https://www.reddit.com/r/wait_am_i_normal_dev/comments/1yfn6xa/
- An earlier day (#7): https://www.reddit.com/r/wait_am_i_normal_dev/comments/1yfnqo2/
- Screenshots: `media/` (real, from reddit.com)

## How to play

1. Open today's post and tap **Take your stand**.
2. Drag the honey needle to where you stand.
3. Drag the teal needle to where you think everyone else landed.
4. **Lock in.** The hive swarms in, the hive median drops as a hex, and you see how far off your read was: `100 − |your hive guess − hive median|` points.
5. Card 5 is the **boss card**: the most divisive of the day, double points. Max 600.

You get an archetype from how accurate your reads were and how far your own takes sat from the crowd: **Queen Bee**, **Telepath**, **Oracle of the Weird** (you know you're odd, and exactly how odd), **Secret Normie**, **Lone Wolf**.

## Features

- **Two-needle dial** with haptic detents, keyboard sliders and screen-reader values.
- **Beeswarm reveal**: every real take lands as a bee (grouped above 160 players, and labeled as such); your own bee is outlined.
- **Honest numbers**: per-card counts are real. Scores are *provisional* while the day is running and *final* after the end-of-day settlement. Below 5 players there is no percentile; the first player is told they're first.
- **One result card**: archetype, score, five mini dials (tap for the full swarm), percentile, streak, *today's civil war* (the card where the hive split hardest; it shows as locked, with a live count, until a card has 6 takes), top 3.
- **Comments the allowed way**: the app pins one prompt comment per daily post. *Comment my score* posts a score-only reply under it, as the player, after a preview. *Defend your take* posts a top-level comment as the player and requires their own words. Neither is automatic, required, or combined with another action.
- **Card Lab (player-written cards)**: pitch a card (subject + one of 22 dials, live preview), vote with 🐝, report. Moderators approve or remove in the app. The top approved card runs as card 4 of the next day, credited "Card by u/name".
- **Yesterday**: final settled leaderboard, your final score and rank, yesterday's civil war, all five final swarms, card credits.
- **Daily engine**: a scheduler job settles yesterday and posts today's cards just after 00:00 UTC (idempotent); a moderator menu posts today's or any earlier day; the install trigger posts the first one. Old posts keep playing their own day.
- **Practice runs** after your scored run; **guest play** when logged out (not saved, with a login prompt).
- **Feed card** that changes every day: today's first card, a static dial, and the real player count. It never shows today's crowd before you play (that would spoil your guess); after you play it shows your archetype, score and today's civil war. No scrolling, no drag surfaces inline.
- **Craft**: custom "honey and ink" art direction, self-hosted OFL fonts (Fraunces, Atkinson Hyperlegible), synthesised sound (off by default), `prefers-reduced-motion` support, AA contrast, tested at 288/360 px and desktop.

## Content

45 days × 5 hand-written cards (`src/shared/cards.ts`) on 22 dials, no politics, religion, identity groups or real people. After day 45 the set cycles, and Card Lab cards keep it fresh.

## Devvit features used

Devvit Web (React client, Hono server), inline `default` entry + expanded `game` entry (`requestExpandedMode`), `postData` for the puzzle day, Redis (hashes, sorted sets, NX writes), scheduler (cron), menu items, forms, `onAppInstall` trigger, `reddit.submitCustomPost`, `reddit.submitComment` with `runAs: 'APP'` + `distinguish(true)` and `runAs: 'USER'` (`SUBMIT_COMMENT` permission), `reddit.getModerators`, `showToast`, `showShareSheet`, `showLoginPrompt`.

## Architecture

```
src/shared/cards.ts     45 days of cards, 22 dials
src/shared/game.ts      pure logic: days, histograms, median, scoring, archetypes, moderation
src/shared/api.ts       request/response types
src/server/core/hive.ts Redis model: frozen daily cards, per-card 101-bucket histograms, plays, boards, settlement
src/server/core/lab.ts  Card Lab: pitch, vote, report, mod approve/remove
src/server/core/post.ts daily post + pinned prompt comment
src/server/routes/*     /api (init, lock, peek, yesterday, lab, comment), menu, forms, scheduler, triggers
src/client/Gauge.tsx    the SVG dial, needles, beeswarm layout and reveal choreography
src/client/*.tsx        Play, Result (+ comment sheets), Yesterday, Card Lab, feed card
tools/mock-api.mjs      local UI harness (synthetic data, never shipped)
tests/game.test.mjs     unit tests for the shared logic
```

Each card's crowd is a Redis hash of 101 buckets, so a take is one `hIncrBy` and the median and the swarm come from the histogram regardless of player count. The server is the source of truth: it records each card once per player (`hSetNX`), computes the score against the live median, and keeps the first complete run on the daily board; replays are practice. The scheduler freezes each finished day's medians and rescores everyone for the final board.

## Development

```
npm install
npm run dev          # devvit playtest
npm run test:unit    # shared logic tests
npm run build && node tools/mock-api.mjs 5181   # local UI harness at http://localhost:5181
```

## What is real

Everything a player sees in the app is real data from Redis on that subreddit: counts, swarms, medians, leaderboards, Card Lab cards. The mock harness in `tools/` uses synthetic crowds only for local UI testing and is not part of the app.

## AI assistance

Built with Claude (Anthropic) as a coding agent during the hackathon: design document, code, card writing and docs were produced with AI assistance and reviewed and directed by the team. No AI runs inside the app.

## License

BSD-3-Clause (code). Fonts: SIL Open Font License (see `public/fonts/`).
