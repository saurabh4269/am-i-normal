# Am I Normal?

**Tagline:** Peg your take, guess the crowd's middle, and hear how normal you are. A new five-card confession game every day.

## Links

- App listing: https://developers.reddit.com/apps/wait-am-i-normal
- Demo subreddit (public): https://www.reddit.com/r/AmINormalDaily/
- Demo post (today): https://www.reddit.com/r/AmINormalDaily/comments/1yg2q9i/ (#8, Dec 8; pinned, and replaced by #9 at 00:02 UTC)
- Earlier days (each still plays its own day): #7, Dec 7: https://www.reddit.com/r/AmINormalDaily/comments/1yg2dir/ · #6, Dec 6: https://www.reddit.com/r/AmINormalDaily/comments/1yg2cw6/
- Code: not public yet (a public repo needs the owner's OK)

An honest note on numbers: the demo posts have real plays only, with nothing seeded. When you are the first player, the game says so ("First mark") and holds your score and title until someone else plays.

## Inspiration

Every comment section has the same question underneath it: *am I the weird one here?* We wanted a game where that answer is the content, and where the other players are not opponents but the thing you are trying to read.

## What it does

Every day there are five cards, each a small, arguable habit: *"Leaving a pan to 'soak' for three days"*, from **Nobody does it** (0) to **Everyone does it** (100). For each card you peg two socks on a rail:

1. the plain orange sock: where **you** stand;
2. the striped sock: where you think **the crowd's middle** will land.

Peg both, and every real take from that day's players hangs on the rail at once. Each sock plucks a string pitched and panned by its position, so a consensus rings like a chord and a split sounds like two clusters. The middle counts up and lands as a dashed rule, and you score `100 − the gap` between your striped sock and the middle. Card 5 counts double; max 600.

Your result plays as four tap-through cards:

1. **Your verdict card:** a collectible trading card (Telepath, Certified Weird, Secret Normie or Fence Sitter) flips in with a stamp thud, showing that day's real number, score and date.
2. **Your five reads** against the five middles.
3. **Today's biggest split**, with **Defend your take** (your own words, as a comment).
4. **Tomorrow:** your streak, what's next, and *Pitch tomorrow's card*.

The summary keeps **Your drawer**, a fanned hand of every card you have earned, one per day you play. It also shows this week's drawers, yesterday's drawer, sharing and the Card Lab.

## How we built it

- **Devvit Web:** a React client with an inline feed card and an expanded game, a Hono server, Redis, a scheduler, menu items and forms, `onAppInstall`, and user-run comments.
- **Crowds as histograms:** each card's takes are a Redis hash of 101 buckets. A take is one `hIncrBy`, and the median and rail come from the histogram at any player count. Each card is recorded once per player with `hSetNX`. Scores follow the live middle until a scheduled job settles the day at 00:00 UTC and freezes final medians.
- **The rail** is hand-built SVG, with native range inputs underneath for keyboard and screen readers. The socks tip 6° and settle on release, and the crowd hangs in one 180 ms group. Under reduced motion it is one frame.
- **Sound:** a small shared WebAudio engine (no audio files). It stays silent until the first tap, runs a 32-voice cap and a limiter, and has a remembered mute. This game's preset covers cloth flutter, detents, the peg snap, the plucked reveal, count ticks, the median thunk and the verdict stamp.
- **Art direction "Sock Drawer":** neo-brutalism, with 3 px ink outlines, hard 4 px shadows, lemon, orange and lavender, Bricolage Grotesque, DM Sans and Space Mono, all self-hosted. The page colour rotates through seven pairs by day; the orange "you" sock never changes.
- **Content:** 45 days × 5 hand-written cards on 22 scales. No politics, religion, identity groups or real people.

## Challenges

- **The cold start, without faking it.** A crowd game is empty on day one. Every number is real. The first player is told they set the first mark, and their score waits for the crowd. Scores are labelled provisional until the day settles.
- **Not spoiling your own guess.** The feed card shows the day's first card and the player count, never today's crowd, until you have played.
- **Making the inner screens simple.** Our first build explained itself in paragraphs. We rebuilt every inner screen around one idea, one action and at most about 20 words, visual first. The result became story cards you tap through.

## What we learned

We drew the game three times: a brass dial with honey needles, a laundry line with shirts, and the Sock Drawer. Each redraw cut words. The sock version needs almost no copy: a plain sock for you, a striped sock for your guess, and everyone else's socks on the rail.

## What's next

Weekly crowd-reader rankings, opt-in verdict flair, full card sets per subreddit through the Card Lab, and trading or comparing drawers with friends.

## Built with

Devvit Web, React, TypeScript, Hono, Redis, Tailwind CSS, SVG, Web Audio API.

## Built during the submission period

Started from the Devvit React template on 2026-12-08. All game logic, server, UI, art direction, sound and content were written during the hackathon (see the commit history).

## AI assistance disclosure

Built with Claude (Anthropic) as a coding agent: code, card writing, design iterations and docs were produced with AI assistance, then directed and reviewed by the team. The sock-puppet illustrations, collectible verdict cards and stickers were made with image models. The rail, socks, layout and type are hand-built SVG and CSS, and the numbers on the cards are drawn by the app. No AI runs in the app.
