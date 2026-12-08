# Am I Normal?

**Tagline:** Peg your take, guess the crowd's middle, and find out how normal you are. Five new cards every day.

## Links

- App listing: https://developers.reddit.com/apps/wait-am-i-normal
- Demo subreddit (public): https://www.reddit.com/r/AmINormalDaily/
- Demo post (today): https://www.reddit.com/r/AmINormalDaily/comments/1yg2q9i/ (#8, Dec 8. It is pinned. The scheduler adds #9 at 00:02 UTC.)
- Earlier days (each post still plays its own day): #7, Dec 7: https://www.reddit.com/r/AmINormalDaily/comments/1yg2dir/ · #6, Dec 6: https://www.reddit.com/r/AmINormalDaily/comments/1yg2cw6/
- Code: not public yet

A note on numbers: the demo posts have real plays only. Nothing is seeded. If you are the first player of a day, the game tells you ("First mark") and holds your score until someone else plays.

## Inspiration

Every comment section has the same question underneath it: *am I the weird one here?* We wanted a game where that answer is the content. The other players are not opponents. They are the thing you try to read.

## What it does

There are five cards a day. Each card is a small, arguable habit, on a rail from **Nobody does it** (0) to **Everyone does it** (100). Our resident sock explains one card.

![Step 1 of 4, "Your take". The smug sock puppet says: Here's a card. Tap or drag the plain sock to where you stand. Beside it is a real 390 px screen from r/AmINormalDaily: the warm-up card "Living with your phone at 1% all day", marked not counted, with the plain sock tapped at 70.](devpost/images/01-step1.png)

Want a try first? **Practice card** on the feed card gives you one warm-up card from an earlier day, scored against that day's real crowd and not counted. Today's crowd stays hidden until you play.

**1. Your take.** Tap the rail or drag the plain orange sock to where **you** stand.

![Step 2 of 4, "Your guess". The shrugging puppet asks: Now the striped sock. Where will everyone else's middle land? The same real screen a tap later, with the striped sock at 40 and a Peg both socks button.](devpost/images/02-step2.png)

**2. Your guess.** Drag the striped sock to where you think **the crowd's middle** will land.

![Step 3 of 4, "The reveal". The gasping puppet says: Peg both, and every real take hangs on the rail at once. Below is a real screenshot from r/AmINormalDaily on Dec 8, a practice card: one real crowd take at 30 with the dashed middle on it, the orange 'you' sock at 20, and the striped guess at 45. The readout says Crowd middle 30, You guessed 45, 15 away, +85. Caption: your points are 100 minus the gap between your striped sock and the crowd middle; card 5 counts double](devpost/images/03-step3.png)

**3. The reveal.** Peg both, and every real take from that day's players hangs on the rail at once. Each sock plucks a string, pitched and panned by where it hangs, so agreement sounds like one chord and a split sounds like two clusters. The middle counts up and lands as a dashed line. You score `100 − the gap` between your striped sock and the middle. You score on how well you read the room, not on being "right". Card 5 counts double, so the maximum is 600.

![Step 4 of 4, "Your card". The puppet says: Read the room, or don't. Either way you get one card a day for your drawer. Four collectible cards are fanned out: Telepath, Certified Weird, Secret Normie and Fence Sitter.](devpost/images/04-step4.png)

**4. Your card.** Finish the day and a verdict card flips in with a rubber-stamp thud. It shows that day's number, your real score and the date. If nobody else has played that day yet, the card goes into your drawer face down and flips when a second player arrives:

| Card | When |
|---|---|
| **Telepath** | your guesses were close and your own takes sat with the crowd |
| **Certified Weird** | your takes sat far from the crowd |
| **Secret Normie** | you guessed the crowd was somewhere else, but your takes were the middle |
| **Fence Sitter** | your takes averaged within 8 points of 50 |

Your result plays as four tap-through story cards: the verdict card, your five reads, today's biggest split (with **Defend your take**, in your own words as a comment), and tomorrow. The summary keeps **Your drawer**: a fanned hand of every card you have earned, one per day you play.

![Three real screens from r/AmINormalDaily at phone width: the feed card for archive day #7 with one Air it out button; a practice card where one tap placed the plain sock at 20 and the striped rail is next; and the summary after a finished day nobody else has played yet, with card No. 8 face down in Your drawer](devpost/images/05-real-screens.png)

## How we built it

- **Devvit Web:** a React client with an inline feed card and an expanded game, a Hono server, Redis, a scheduler, menu items and forms, `onAppInstall`, and user-run comments.
- **Crowds as histograms:** each card's takes are a Redis hash of 101 buckets. A take is one `hIncrBy`, so the median and the rail work at any player count. Each card is recorded once per player with `hSetNX`. Scores follow the live middle until a scheduled job settles the day at 00:00 UTC and freezes the final medians.
- **The rail** is hand-built SVG with native range inputs underneath, for keyboards and screen readers. You can drag a sock or tap the rail. Under reduced motion the reveal is one frame.
- **Sound** is synthesised in code, with no audio files: cloth flutter, a detent every 10, the clothespin snap, the plucked reveal, count ticks, the middle's thunk and the verdict stamp. It is silent until your first tap and has a remembered mute.
- **Art direction "Sock Drawer":** neo-brutalism with 3 px ink outlines, hard shadows, lemon, orange and lavender, and self-hosted Bricolage Grotesque, DM Sans and Space Mono. The page colour changes every day. The orange "you" sock never changes.
- **Content:** 45 days × 5 hand-written cards on 22 scales. No politics, religion, identity groups or real people. Players can pitch tomorrow's card in the Card Lab, and mods approve it.

## Challenges we ran into

- **The cold start, without faking it.** A crowd game is empty on day one. Every number is real. The first player is told they set the first mark, and their score waits for the crowd. Scores are marked provisional until the day settles.
- **Not spoiling your guess.** The feed card shows the day's first card and the player count, but never today's crowd until you have played. Practice before the official run uses an earlier day's card and crowd for the same reason.
- **Days nobody played.** Our first settle job froze an unplayed day with placeholder middles of 50, so a later archive play scored against them. Empty days now stay open until someone plays, and the job repairs days frozen too early.
- **Simple inner screens.** Our first build explained itself in paragraphs. We rebuilt every inner screen around one idea, one action and about 20 words.

## Accomplishments that we're proud of

The reveal is something you can hear as well as see. The verdict cards make one daily play worth keeping.

## What we learned

We drew the game three times: a brass dial, a laundry line, and then the Sock Drawer. Each redraw cut words. The sock version needs almost no copy: a plain sock for you, a striped sock for your guess, and everyone else's socks on the rail.

## What's next

Weekly crowd-reader rankings, opt-in verdict flair, card sets per subreddit through the Card Lab, and comparing drawers with friends.

## Built with

Devvit Web, React, TypeScript, Hono, Redis, Tailwind CSS, SVG, Web Audio API.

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

## Built during the submission period

The project started from the Devvit React template on 2026-12-08 (first commit `f559e73`). All game logic, the server, UI, art direction, sound and content were written during the hackathon. See the commit history.

## AI assistance disclosure

We built this with Claude (Anthropic) as a coding agent. Code, card writing, design iterations and docs were made with AI assistance, then directed and reviewed by the team. The sock-puppet illustrations, the collectible verdict cards and the stickers were made with image models. The rail, socks, layout and type are hand-built SVG and CSS. The numbers on the cards are drawn by the app. No AI runs in the app.

The explainer frames are built from HTML (`devpost/_build/ain_real.py` and `ain_steps.py`) around real screenshots: steps 1–3 and image 5 are real 390 px screens from r/AmINormalDaily, and step 4 shows the four card designs from the app. The paste-ready story with images is [`devpost/DEVPOST-STORY.md`](devpost/DEVPOST-STORY.md).
