# Am I Normal?

> Where do you stand, and where does everyone else?

A daily Reddit game built on Devvit Web. Every day there are five cards. Each card is a small, arguable thing on a clothesline: *"Replying-all just to say thanks"*, from **Totally fine** at one pole to **Should be banned** at the other. You peg out two shirts: the orange **you** shirt where you stand, and the striped **guess** shirt where you think the crowd's middle is (everyone who played that day). Lock in, and every real take hangs on the line as a shirt. You score on how well you read the room, not on being right.

- App: `wait-am-i-normal` · https://developers.reddit.com/apps/wait-am-i-normal
- Demo subreddit: https://www.reddit.com/r/wait_am_i_normal_dev/
- Daily posts: #8 https://www.reddit.com/r/wait_am_i_normal_dev/comments/1yfn6xa/ · #7 https://www.reddit.com/r/wait_am_i_normal_dev/comments/1yfnqo2/ · #6 https://www.reddit.com/r/wait_am_i_normal_dev/comments/1yfzu78/ (each old post keeps playing its own day)
- Screenshots: `media/` (real, from reddit.com). `media/before-honey/` keeps the retired first design for comparison.

## How to play

1. Open today's post and tap **Hang my take**.
2. Slide the orange shirt to where you stand.
3. Slide the striped shirt to where you think the crowd's middle is.
4. **Lock in both pegs.** Everyone's shirts arrive on the line, the crowd middle drops as a dashed rule, and you see how far off your read was: `100 − |your guess − crowd middle|` points.
5. Card 5 is the **boss card**: the most divisive of the day, double points. Max 600.

You get an archetype from how accurate your reads were and how far your own takes sat from the crowd: **Crowd Whisperer**, **Telepath**, **Oracle of the Weird** (you know you're odd, and exactly how odd), **Secret Normie**, **Lone Wolf**.

## Features

- **Two-shirt clothesline**: drag or tap either line; keyboard sliders and screen-reader values; the focus ring appears only for keyboard use.
- **Laundry reveal**: every real take hangs as a shirt, stacking under its spot on the line (above 120 takes the shirts show the distribution, and say so). Your orange shirt stays on the line with a "you" peg; your striped guess slides to the middle so you can see the gap.
- **Honest numbers**: per-card counts are real. Scores are *provisional* while the day is running and *final* after the end-of-day settlement. Below 5 players there is no percentile; the first player is told they're first.
- **One result card**: a struck-through "Normal?" and your title in huge type, score, five shirts (tap one to see that card's line), percentile, streak, *today's biggest split* (the card where the crowd pulled hardest in both directions; it waits, with a live count, until a card has 6 takes) with **Defend your take** right under it, top 3.
- **Every day looks like a new day**: an edition label ("Line No. 9 · Wed"), the feed card leads with that day's first card, and the crowd shirts take one of seven day palettes (your orange shirt never changes). The result shows *Yesterday's line* (its biggest split and real middle; hidden with no data), a tomorrow teaser only when a player-pitched card was really approved, and *Past lines*: the last week as a row of little lines that open each day's post.
- **Comments the allowed way**: the app pins one prompt comment per daily post. *Comment my score* posts a score-only reply under it, as the player, after a preview. *Defend your take* posts a top-level comment as the player and requires their own words. Neither is automatic, required, or combined with another action.
- **Card Lab (player-written cards)**: pitch a card (subject + one of 22 scales, live preview), vote, report. Moderators approve or remove in the app. The top approved card runs as card 4 of the next day, credited "Card by u/name".
- **Yesterday**: final settled leaderboard, your final score and rank, yesterday's biggest split, all five final lines, card credits.
- **Daily engine**: a scheduler job settles yesterday and posts today's cards just after 00:00 UTC (idempotent); a moderator menu posts today's or any earlier day; the install trigger posts the first one. Old posts keep playing their own day.
- **Practice runs** after your scored run; **guest play** when logged out (not saved, with a login prompt).
- **Feed card** that changes every day: the edition label, that day's first card in big type, and the real player count. It never shows today's crowd before you play (that would spoil your guess); after you play it shows your title and score. No scrolling, no drag surfaces inline.
- **Craft**: "Laundry Line" art direction (butter paper, mint sky, ink type, one orange accent), self-hosted OFL fonts (Bricolage Grotesque, DM Sans), choreographed reveal (shirts arrive in waves, then the middle, then the numbers) that collapses to one frame under `prefers-reduced-motion`, synthesised sound (off by default), AA contrast, tested at 390 px and desktop.

## Content

45 days × 5 hand-written cards (`src/shared/cards.ts`) on 22 scales, no politics, religion, identity groups or real people. After day 45 the set cycles, and Card Lab cards keep it fresh.

## Devvit features used

Devvit Web (React client, Hono server), inline `default` entry + expanded `game` entry (`requestExpandedMode`), `postData` for the puzzle day, Redis (hashes, sorted sets, NX writes), scheduler (cron), menu items, forms, `onAppInstall` trigger, `reddit.submitCustomPost`, `reddit.submitComment` with `runAs: 'APP'` + `distinguish(true)` and `runAs: 'USER'` (`SUBMIT_COMMENT` permission), `reddit.getModerators`, `showToast`, `showShareSheet`, `showLoginPrompt`.

## Architecture

```
src/shared/cards.ts     45 days of cards, 22 scales
src/shared/game.ts      pure logic: days, histograms, median, scoring, archetypes, moderation
src/shared/api.ts       request/response types
src/server/core/hive.ts Redis model: frozen daily cards, per-card 101-bucket histograms, plays, boards, settlement, day index
src/server/core/lab.ts  Card Lab: pitch, vote, report, mod approve/remove
src/server/core/post.ts daily post + pinned prompt comment
src/server/routes/*     /api (init, lock, peek, yesterday, days, lab, comment), menu, forms, scheduler, triggers
src/client/Line.tsx     the SVG clothesline, shirts, crowd layout and reveal choreography
src/client/Days.tsx     yesterday's line, tomorrow teaser, past lines
src/client/*.tsx        Play, Result (+ comment sheets), Yesterday, Card Lab, feed card
tools/mock-api.mjs      local UI harness (synthetic data, never shipped)
tests/game.test.mjs     unit tests for the shared logic
```

Each card's crowd is a Redis hash of 101 buckets, so a take is one `hIncrBy` and the median and the line come from the histogram regardless of player count. The server is the source of truth: it records each card once per player (`hSetNX`), computes the score against the live median, and keeps the first complete run on the daily board; replays are practice. The scheduler freezes each finished day's medians and rescores everyone for the final board.

## Development

```
npm install
npm run dev          # devvit playtest
npm run test:unit    # shared logic tests
npm run build && node tools/mock-api.mjs 5181   # local UI harness at http://localhost:5181
```

## What is real

Everything a player sees in the app is real data from Redis on that subreddit: counts, shirts, medians, leaderboards, Card Lab cards. The mock harness in `tools/` uses synthetic crowds only for local UI testing and is not part of the app.

## AI assistance

Built with Claude (Anthropic) as a coding agent during the hackathon: design document, code, card writing and docs were produced with AI assistance and reviewed and directed by the team. The theme illustration (`public/art/laundry.webp`, the feed card and result header) was generated with an image model; the UI itself (clothesline, shirts, type, layout) is hand-built SVG and CSS. No AI runs inside the app.

## License

BSD-3-Clause (code). Fonts: SIL Open Font License (see `public/fonts/`).
