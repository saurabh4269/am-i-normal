# Am I Normal?

**Tagline:** Where do you stand, and where does everyone else? A daily game where you score by reading the room.

## Links

- App listing: https://developers.reddit.com/apps/wait-am-i-normal
- Subreddit: https://www.reddit.com/r/wait_am_i_normal_dev/
- Demo post (today, #8): https://www.reddit.com/r/wait_am_i_normal_dev/comments/1yfn6xa/
- Earlier days (each still playable): #7, Dec 7: https://www.reddit.com/r/wait_am_i_normal_dev/comments/1yfnqo2/ · #6, Dec 6: https://www.reddit.com/r/wait_am_i_normal_dev/comments/1yfzu78/
- Code: not public yet (a public repo needs the owner's OK)

Honest note on numbers: as of the demo, each post has real plays from one tester account (u/saurabh42). The game says so on screen ("You're first. The middle will move as people play."). The shirts on the line, medians and archetypes come only from real takes; nothing is seeded.

## Screenshots (real, from Reddit)

`media/` holds the screenshots, all taken on reddit.com in Safari: three days' feed cards (`1-phone-feed-d6/d7/d8`, and `compare-three-days.png` side by side), a card in play (`2-`), the first-respondent reveal and the boss reveal (`3-`), results and the week of lines (`4-`), and desktop (`0-`). `media/before-honey/` keeps the retired first design ("honey and ink" dial); `compare-before-after.png` puts the two side by side.

## Inspiration

Every comment section has the same hidden question underneath it: *am I the weird one here?* We wanted a game where the answer is the content, where the other players aren't opponents but the thing you're trying to read. Guess-the-spectrum party games are fun at a table, but they need a clue-giver; on Reddit the crowd can be the target itself.

## What it does

Every day there are five cards, each a small, arguable thing on a clothesline: *"Leaving a pan to 'soak' for three days"*, from **Nobody does it** at one pole to **Everyone does it** at the other. For each card you peg out two shirts:

1. the orange **you** shirt: where you stand;
2. the striped **guess** shirt: where you think the crowd's middle is.

Lock in and every real take from that day's players hangs on the line as a shirt, stacking where people agree. The crowd middle drops as a dashed rule, your striped shirt slides to it so you can see the gap, and you score `100 − the gap`. The fifth card is a **boss card**: the day's most divisive, worth double. Max 600.

At the end you get one result card: "Normal?" struck through with a marker and your title in huge type (**Crowd Whisperer**, **Telepath**, **Oracle of the Weird**: "you know you're odd, and exactly how odd", **Secret Normie**, **Lone Wolf**), your score, five shirts (tap one to see its line), your percentile, your streak, **today's biggest split** (the card where the crowd pulled hardest both ways; it waits, with a live count, until a card has 6 takes) and the top 3. The next step is the conversation: **Defend your take** posts your own words as a top-level comment; **Comment my score** posts a score-only reply under the app's pinned comment. Neither is automatic.

**Card Lab:** players pitch tomorrow's cards (subject + one of 22 scales, previewed live on the line), vote and report. Mods approve in the app, and the top approved card runs the next day as "Card by u/name".

**Every day looks like a new day:** an edition label ("Line No. 9 · Wed"), the feed card leads with that day's first card, and the crowd shirts wear one of seven day palettes (your orange shirt never changes). The result shows **Yesterday's line** (its biggest split and real middle), a tomorrow teaser only when a player-pitched card was really approved, and **Past lines**, the last week as a row of little lines that open each day's post.

**Yesterday:** the settled final leaderboard, your final rank, yesterday's biggest split and every final line.

## How we built it

- **Devvit Web**: React 19 client (inline feed card + expanded game), Hono server, Redis, scheduler, menu items + forms, `onAppInstall`, user actions.
- **Crowds as histograms:** each card's takes are a Redis hash of 101 buckets, so a take is one `hIncrBy` and the median, spread and line come from the histogram whatever the player count. Each card is recorded once per player with `hSetNX`; the server scores against the live median, and a scheduled job settles each finished day against its final medians.
- **The clothesline** is hand-built SVG: a sagging rope, shirts hung from their collars, native range inputs underneath for keyboard and screen readers, and pointer handling so a tap anywhere on a line moves its shirt. Real takes stack downward in 5-point bins; above 120 takes the shirts show the distribution and say so.
- **Choreography:** on lock-in the second rope fades, the crowd arrives in eight waves with shrinking gaps, the middle rule draws, then the numbers fade in. Under reduced motion it is one frame.
- **Art direction "Laundry Line":** butter paper, mint sky, ink type and one orange accent; the orange plain shirt and the striped guess shirt differ in pattern, not only colour. Bricolage Grotesque and DM Sans self-hosted; synthesised WebAudio sound (off by default).
- **Content:** 45 days × 5 hand-written cards across food, etiquette, work, dating flags, home debates and more; no politics, religion, identity groups or real people.

## Challenges

- **Cold start without faking it.** A crowd game is empty on day one. Every number is real; scores are labeled provisional until the day settles; the first player is told they're first; percentiles only appear from 5 players.
- **Not spoiling your own guess.** The feed card should show live community stats, but showing today's crowd before you play gives the answer away. It shows that day's first card and the player count instead; crowd shapes appear only after you've played.
- **Comments the allowed way.** One pinned app prompt per post, score-only replies under it, own-words comments at top level, all posted as the player after a preview.

## What we learned

Our first design was a brass dial with honey needles. It worked, but it looked like an instrument panel. Redrawing the game as a washing line made the rules self-explanatory: your shirt, your guess, everyone else's laundry. One line of copy ("Slide either shirt, or tap its line. Only the crowd guess earns points") replaced the tutorial.

## What's next

Weekly "crowd reader" ranking, opt-in archetype flair, Devvit Journeys for the Games tab, and letting subreddits run their own themed card sets through the Card Lab.

## Built with

Devvit Web, React, TypeScript, Hono, Redis, Tailwind CSS, SVG, Web Audio API.

## AI assistance disclosure

Built with Claude (Anthropic) as a coding agent during the hackathon: design document, code, card writing and docs were produced with AI assistance and directed and reviewed by the team. The theme illustration (feed card and result header) was generated with an image model; the UI (clothesline, shirts, type, layout) is hand-built SVG and CSS. No AI runs in the app.
