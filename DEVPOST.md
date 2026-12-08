# Am I Normal?

**Tagline:** Where do you stand, and where does everyone else? A daily game where you score by reading the room.

## Links

- App listing: https://developers.reddit.com/apps/wait-am-i-normal
- Subreddit: https://www.reddit.com/r/wait_am_i_normal_dev/
- Demo post (today, #8): https://www.reddit.com/r/wait_am_i_normal_dev/comments/1yfn6xa/
- Earlier day (#7, Dec 7, posted from the mod menu): https://www.reddit.com/r/wait_am_i_normal_dev/comments/1yfnqo2/
- Code: not public yet (a public repo needs the owner's OK)

Honest note on numbers: as of the demo, each post has real plays from one tester account (u/saurabh42). The game says so on screen ("You're the first player today, so the hive is still tiny…"). The swarm, medians and archetypes come only from real takes; nothing is seeded.

## Screenshots (real, from Reddit)

`media/` holds the screenshots, all taken on reddit.com in Safari: the desktop post (`0-`), the 390px phone feed card (`1-`), a card in play (`2-`, `8-`), the boss-card reveal (`3-`), results (`4-`, `9-`), the comment consent sheet (`5-`), the Card Lab after a pitch (`6-`), and the Defend-your-take sheet (`7-`).

## Inspiration

Every comment section has the same hidden question underneath it: *am I the weird one here?* We wanted a game where the answer is the content, where the other players aren't opponents but the thing you're trying to read. Wavelength-style dials are fun at a table, but they need a clue-giver; on Reddit the crowd can be the target itself.

## What it does

Every day there are five cards, each a small, arguable thing on a dial: *"Leaving a pan to 'soak' for three days"* from **Nobody does it** to **Everyone does it**. For each card you set two needles:

1. a honey needle: where **you** stand;
2. a teal needle: where you think **everyone else** (the hive) will land.

Lock in and every real take from today's players drops onto the dial as a bee and settles into a swarm. The hive median lands as a hex, a line traces from your guess to it, and you score `100 − the gap`. The fifth card is a **boss card**: the day's most divisive, worth double. Max 600.

At the end you get one result card: an archetype (**Queen Bee**, **Telepath**, **Oracle of the Weird**: "you know you're odd, and exactly how odd", **Secret Normie**, **Lone Wolf**), your score, five mini dials, your percentile, your streak, **today's civil war** (the card where the hive split hardest; locked, with a live count, until a card has 6 takes) and the top 3. The next step is the conversation: **Defend your take** posts your own words as a top-level comment; **Comment my score** posts a score-only reply under the app's pinned comment. Neither is automatic.

**Card Lab:** players pitch tomorrow's cards (subject + one of 22 dials, previewed live on the gauge), vote with 🐝 and report. Mods approve in the app, and the top approved card runs the next day as "Card by u/name".

**Yesterday:** the settled final leaderboard, your final rank, yesterday's civil war and every final swarm.

## How we built it

- **Devvit Web**: React 19 client (inline feed card + expanded game), Hono server, Redis, scheduler, menu items + forms, `onAppInstall`, user actions.
- **Crowds as histograms:** each card's takes are a Redis hash of 101 buckets, so a take is one `hIncrBy` and the median, spread and swarm come from the histogram whatever the player count. Each card is recorded once per player with `hSetNX`; the server scores against the live median, and a scheduled job settles each finished day against its final medians.
- **The dial** is a hand-built SVG gauge: brass rim, tick marks, a weighted needle with spring overshoot, haptic detents every 5 points, keyboard sliders for accessibility. The beeswarm layout packs real takes along the arc without overlap and drops them in from the middle of the crowd outwards.
- **Art direction "honey and ink":** warm near-black panels, honey and teal needles (distinguishable for red/green colour blindness), Fraunces and Atkinson Hyperlegible self-hosted, synthesised WebAudio sound (off by default), reduced-motion support.
- **Content:** 45 days × 5 hand-written cards across food, etiquette, work, dating flags, home debates and more; no politics, religion, identity groups or real people.

## Challenges

- **Cold start without faking it.** A crowd game is empty on day one. Every number is real; scores are labeled provisional until the day settles; the first player is told they're first; percentiles only appear from 5 players.
- **Not spoiling your own guess.** The feed card should show live community stats, but showing today's crowd before you play gives the answer away. It shows the player count instead, and the civil war swarm only after you've played.
- **Comments the allowed way.** One pinned app prompt per post, score-only replies under it, own-words comments at top level, all posted as the player after a preview.

## What we learned

The dial is the whole game: once the needle felt heavy and the bees felt alive, the rules didn't need explaining. Two contextual lines ("Where do you stand?" / "Now: where will everyone else land?") replaced the tutorial.

## What's next

Weekly "Hive IQ" ranking, opt-in archetype flair, Devvit Journeys for the Games tab, and letting subreddits run their own themed card sets through the Card Lab.

## Built with

Devvit Web, React, TypeScript, Hono, Redis, Tailwind CSS, SVG, Web Audio API.

## AI assistance disclosure

Built with Claude (Anthropic) as a coding agent during the hackathon: design document, code, card writing and docs were produced with AI assistance and directed and reviewed by the team. No AI runs in the app.
