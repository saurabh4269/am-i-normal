# Am I Normal?

> **Is your opinion normal? Reddit decides.**
>
> Where do you stand, and where does everyone else?

A daily Reddit game built on Devvit Web. Every day there are five cards. Each card is a small, arguable habit: *"Leaving a pan to 'soak' for three days"*, from **Nobody does it** at 0 to **Everyone does it** at 100. You peg two socks on a rail: the plain orange sock where **you** stand, and the striped sock where you think **the crowd's middle** is. Then every real take from that day's players hangs on the rail. You score on how well you read the room, not on being right.

- App: `wait-am-i-normal` · https://developers.reddit.com/apps/wait-am-i-normal
- Code: https://github.com/saurabh4269/am-i-normal
- Demo subreddit (public): https://www.reddit.com/r/AmINormalDaily/ (live version 0.0.24 on both subs; 0.0.25 is the same code with this README for the app listing) · today #8 (pinned): https://www.reddit.com/r/AmINormalDaily/comments/1yg2q9i/ · #7: https://www.reddit.com/r/AmINormalDaily/comments/1yg2dir/ · #6: https://www.reddit.com/r/AmINormalDaily/comments/1yg2cw6/ · the scheduler adds a new pinned post every day at 00:02 UTC
- Playtest subreddit: https://www.reddit.com/r/wait_am_i_normal_dev/ (posts #6, #7, #8 with real plays)
- Screenshots: `media/` (real, from reddit.com). `media/before-honey/` and the Laundry Line shots keep the retired designs for comparison.

## How to play

1. Open today's post and tap **Air it out**.
2. **Plain sock:** drag it to where you stand ("How common is it, in your view?").
3. **Striped sock:** the second rail slides in. Drag it to where you think r/<sub>'s middle will land.
4. **Peg both socks.** The crowd's socks hang at once, a plucked string per sock. The crowd middle counts up and lands as a dashed rule; your striped sock stays where you put it, so you see the gap. Score: `100 − |guess − middle|`.
5. Card 5 is double points. Max 600.

Then your result plays as four tap-through cards: your **verdict card**, your five reads, today's biggest split (with **Defend your take**), and tomorrow. A summary follows.

## The verdict card (collectible)

Every finished day gives you one of four cards, worked out from your own reads and takes:

| Card | When |
|---|---|
| **Telepath** | your crowd guesses were close and your own takes sat with the crowd |
| **Certified Weird** | your takes sat far from the crowd (whether or not you saw it coming) |
| **Secret Normie** | you guessed the crowd was elsewhere, but your takes were the middle |
| **Fence Sitter** | your takes averaged within 8 points of 50 |

The card flips in with a rubber-stamp thud. The edition number, score and date are drawn by the app, not baked into the art. **Your drawer** on the summary fans out every card you have earned across days, one per day, from your stored plays in Redis. A day's card appears only when its score is real: the day has settled, or someone else has played.

## Features

- **Two-sock rail:** a straight 0–100 rail with a tick every 10. Drag, tap, or use the keyboard (native range inputs, screen-reader values, 48 px hit rows, keyboard-only focus ring). One question per sock, and the second rail slides in only after you place the first sock.
- **Sonified reveal (sound you can read):** each crowd sock plucks a string pitched and panned by where it hangs, 120 ms apart in arrival order. A consensus rings like one chord and a split sounds like two clusters. Your sock rings a bell. Count ticks lead to a low thunk on the middle. Dragging gives cloth flutter, a detent every 10 (stronger at 50) and a clothespin snap. All synthesised in the browser, with no audio files. Silent until your first tap, then on, with a remembered mute.
- **Honest numbers:** every sock, median, score and card comes from real takes. Scores are *provisional* until the day settles at 00:00 UTC, then *final*. The first player sees "First mark. Your guess is saved. It's scored when the crowd arrives.", and their score and title wait for the crowd.
- **Reaction stickers:** OMG! for a guess within 3 of the middle, WEIRDO for a take 30+ from it, SO NORMAL for a take within 5.
- **Every day looks like a new day:** the page colour rotates through seven neo-brutal pairs (lemon, mint, lavender, sky, pink, lime, cream). The orange "you" sock never changes. Each day has an edition label ("Drawer No. 9 · Wed"). The feed card leads with that day's first card; after you play it shows your title and a mini rail. The summary shows *This week's drawers*, *Yesterday's drawer* and a tomorrow teaser.
- **Comments the allowed way:** the app pins one prompt comment per post. *Comment my score* posts a score-only reply under it, as the player, after a preview. *Defend your take* posts the player's own words as a top-level comment. Neither is automatic.
- **Card Lab:** players pitch tomorrow's card (subject plus one of 22 scales), vote and report. Mods approve in the app, and the top card runs the next day as "Pitched by u/name".
- **Daily engine:** a scheduler job settles every open day and posts today's cards just after 00:00 UTC (idempotent). A mod menu posts today's or any earlier day, or runs the daily close early ("settle finished days now"), and the install trigger posts the first one. Old posts keep playing their own day.
- **Practice:** before your scored run, **Practice card** (feed card) or *Practise first on an earlier card* (card 1) opens one warm-up card from the busiest earlier day of the past week, scored against that day's real crowd and marked *not counted*. If nobody played that day it says *No crowd yet*. After your run, replays are practice. **Guest play** when logged out.
- **Pending days:** finish a day nobody else has played and its card goes into Your drawer face down; it flips when a second player arrives.

## Content

45 days × 5 hand-written cards (`src/shared/cards.ts`) on 22 scales: food, manners, work, home, dating. No politics, religion, identity groups or real people. That is content through mid-January; after it the set cycles, and Card Lab keeps it fresh.

## Devvit features used

Devvit Web (React client, Hono server), inline `default` entry plus expanded `game` entry (`requestExpandedMode`), `postData` for the day, Redis (hashes, sorted sets, NX writes), scheduler (cron), menu items, forms, the `onAppInstall` trigger, `reddit.submitCustomPost`, and `reddit.submitComment` with `runAs: 'APP'` + `distinguish(true)` and `runAs: 'USER'` (`SUBMIT_COMMENT` permission). Also `reddit.getModerators`, `navigateTo`, `showToast`, `showShareSheet` and `showLoginPrompt`.

## Architecture

```
src/shared/cards.ts       45 days of cards, 22 scales
src/shared/game.ts        pure logic: days, histograms, median, scoring, verdicts, day palettes
src/server/core/hive.ts   Redis model: frozen daily cards, 101-bucket histograms per card, plays, boards, settlement, days + drawer
src/server/core/lab.ts    Card Lab
src/server/core/post.ts   daily post + pinned prompt comment
src/client/Line.tsx       the SVG rail, socks, crowd layout, reveal choreography, drag feel
src/client/Play.tsx       one card: step 1 / step 2 / reveal
src/client/Result.tsx     the four story cards and the summary
src/client/Cards.tsx      verdict card (flip), Your drawer (fan), stickers
src/client/senses*.ts     shared synthesised-sound engine + this game's preset
tools/mock-api.mjs        local UI harness (synthetic data, never shipped)
```

Each card's crowd is a Redis hash of 101 buckets, so a take is one `hIncrBy`, and the median and the rail come from the histogram at any player count. The server is the source of truth. It records each card once per player (`hSetNX`), scores against the live median, and keeps the first complete run on the board; replays are practice. The scheduler freezes each finished day's medians, and everyone is rescored on the final board.

## Timeline (2026-12-08, IST)

| When (IST) | What shipped |
|---|---|
| 08:29–20:15 | Fresh Devvit React template; first playable build (a honey dial) on a private playtest sub |
| 20:47–21:23 | Laundry Line redesign: clothesline UI, archive days, honest small-crowd copy |
| 21:30–21:55 | Sock Drawer art direction, sonified reveal, collectible verdict cards and Your drawer |
| 22:30 | Public demo sub r/AmINormalDaily, daily post pinned by the scheduler |
| 22:40–23:05 | Two rounds of fixes from cold playtests: feed card fits 320–1280 px, whole-band tap-to-place, "Next" before "Defend", contrast and overflow fixes (**0.0.19**) |
| 23:14 | Bug fix: a past day nobody played is no longer frozen with placeholder middles; the daily job repairs days frozen too early (**0.0.20**) |
| 23:21 | One-card warm-up before the official run, scored against an earlier day's real crowd, so today's crowd stays hidden (**0.0.21**) |
| 00:24 (Dec 9) | Warm-up on a card nobody has played yet: no middle line drawn, "No takes on this card yet", and the button reads "Start my real cards". Community banner, lemon key and pinned-post colours and an ink base colour saved on r/AmINormalDaily (**0.0.22**) |
| 00:36 (Dec 9) | Mod menu "settle finished days now" (runs the daily close early, for demoing a settled day). Installed on the playtest sub only (**0.0.23**) |
| 00:44 (Dec 9) | Last fix batch from the round-4 judge: a pending day shows a provisional "Leaning …" title computed only from your own five answers (no crowd data); the warm-up uses the earlier card with the most real takes and is hidden when no earlier card has any; archive posts say "still open, settles with today's drawer"; the played feed card shows "you · middle · takes" in full. Installed on both subs (**0.0.24**) |
| 01:00 (Dec 9) | Final end-to-end check on r/AmINormalDaily at 390 and 1280 px; evidence in `media/e2e/`. Build closed |
| 02:50 (Dec 9) | Docs-only upload so the app listing shows this README; no code change, not installed (**0.0.25**) |

## Built during the submission period

The project started from the Devvit React template on 2026-12-08 (first commit `3d49098`). Everything else was written during the hackathon: game logic, server, UI, three art directions (honey dial, Laundry Line, Sock Drawer), sound, cards and content. See `git log`.

## AI assistance

Built with Claude (Anthropic) as a coding agent: code, card writing, design iterations and docs were produced with AI assistance, then directed and reviewed by the team. The illustrations were made with image models: the sock puppets (`public/art/puppet-*.webp`), the collectible verdict cards and stickers (`card-*.webp`, `sticker-*.webp`). The rail, socks, layout and type are hand-built SVG and CSS. The card numbers, scores and dates on the art are drawn by the app. No AI runs inside the app, and every number in it comes from real players.

## Development

From a fresh clone (Node 24, see `.nvmrc`; a Reddit account with access to developers.reddit.com):

```
npm install
npx devvit login                      # once per machine
# devvit.json → "dev.subreddit" is the playtest sub; change it to a small sub you moderate
npm run dev                           # devvit playtest: builds, uploads a playtest version, installs it on that sub
```

Open the sub, then use the subreddit menu **Am I Normal?: post today's cards** (or wait for the daily job at 00:02 UTC) to create the first post.

Checks and a local UI harness (no Reddit needed; the mock server serves canned API responses):

```
npm run test:types && npm run lint && npm run test:unit
npm run build && node tools/mock-api.mjs 5181   # http://localhost:5181
```

Screenshot scripts (`tools/shots2.mjs`, `tools/reddit.mjs`) need Playwright, which is not a project dependency: `npm i -D playwright`, or point `PLAYWRIGHT_NODE_MODULES` at any node_modules folder that has it.

Release: `npm run deploy` (type-check, lint, `devvit upload`), then `npx devvit install <subreddit>`.

No API keys or `.env` are needed: the app uses only Devvit's built-in Redis, scheduler and Reddit API.

## License

BSD-3-Clause (code). Fonts: SIL Open Font License (see `public/fonts/`).
