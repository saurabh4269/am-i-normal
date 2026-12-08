# Am I Normal? · Devpost submission packet (paste-ready)

Everything below goes field by field into the Devpost form. Paths are relative to `games/hivemind/`. Every number here is real: nothing in the app or these images is seeded or invented.

---

## Project name

Am I Normal?

## Tagline

Is your habit normal? Reddit decides daily.

(7 words. Longer fallback if a field wants more: "Peg your take on a small, arguable habit, guess where the crowd's middle lands, and find out how normal you are.")

## Video link

TBD

## Links ("Try it out")

- App listing: https://developers.reddit.com/apps/wait-am-i-normal
- Demo subreddit (public): https://www.reddit.com/r/AmINormalDaily/
- Demo post, #8 (Tue, Dec 8, pinned): https://www.reddit.com/r/AmINormalDaily/comments/1yg2q9i/
  - The scheduler adds and pins a new day's post at 00:02 UTC. If the judges arrive after that, the newest pinned post is today's, and #8 still plays as an archive day.
- Earlier days (each post still plays its own day): #7 https://www.reddit.com/r/AmINormalDaily/comments/1yg2dir/ · #6 https://www.reddit.com/r/AmINormalDaily/comments/1yg2cw6/
- Code repository: https://github.com/saurabh4269/am-i-normal

## Image uploads

The story below refers to these in order. Upload them into the *About* editor where each `![…]` line sits. Each is 1400 px wide, made for Devpost's 700 px column.

| # | File | What it shows | Source |
|---|---|---|---|
| 1 | `devpost/images/01-step1.png` | Step 1, "Your take": sock puppet + plain sock tapped at 70 | real 390 px screen from r/AmINormalDaily |
| 2 | `devpost/images/02-step2.png` | Step 2, "Your guess": striped sock at 40 | real 390 px screen |
| 3 | `devpost/images/03-step3.png` | Step 3, "The reveal": crowd middle 30, guess 45, +85 | real 390 px screen, Dec 8 |
| 4 | `devpost/images/04-step4.png` | Step 4, "Your card": the four verdict card designs | card art from the app |
| 5 | `devpost/images/05-real-screens.png` | Three real phone screens: archive feed card, practice card, face-down drawer card | real 390 px screens |

Suggested gallery and thumbnail (real Reddit screenshots):

- Thumbnail: `devpost/images/04-step4.png` (the four verdict cards read well small)
- Gallery: images 1–5 above, plus `media/e2e/17-pinned8-feed-1280.png` (desktop feed card), `media/e2e/12-practice-card5-double-390.png` (the double-points card), `media/e2e/13-practice-reveal5-double-390.png` (its reveal, +144) and `media/cards-verdict-day7-215330.png` (a real verdict card from the playtest sub: Day 7, Certified Weird, 538/600)

---

## About the project (paste into the story field)

### Inspiration

Every comment section has the same question underneath it: *am I the weird one here?* We wanted a game where that answer is the content. The other players are not opponents. They are the thing you try to read.

### What it does

There are five cards a day. Each card is a small, arguable habit, on a rail from **Nobody does it** (0) to **Everyone does it** (100). Our resident sock explains one card.

![Step 1 of 4, "Your take"](devpost/images/01-step1.png)

Want a try first? When an earlier day's card already has real takes, **Practice card** on the feed card gives you that card as a warm-up, scored against its real crowd and not counted. Today's crowd stays hidden until you play.

**1. Your take.** Tap the rail or drag the plain orange sock to where **you** stand.

![Step 2 of 4, "Your guess"](devpost/images/02-step2.png)

**2. Your guess.** Drag the striped sock to where you think **the crowd's middle** will land.

![Step 3 of 4, "The reveal"](devpost/images/03-step3.png)

**3. The reveal.** Peg both, and every real take from that day's players hangs on the rail at once. Each sock plucks a string, pitched and panned by where it hangs, so agreement sounds like one chord and a split sounds like two clusters. The middle counts up and lands as a dashed line. You score `100 − the gap` between your striped sock and the middle, so you score on how well you read the room, not on being "right". Card 5 counts double, so the maximum is 600.

![Step 4 of 4, "Your card"](devpost/images/04-step4.png)

**4. Your card.** Finish the day and a verdict card flips in with a rubber-stamp thud. It shows that day's number, your real score and the date.

| Card | When |
|---|---|
| **Telepath** | your guesses were close and your own takes sat with the crowd |
| **Certified Weird** | your takes sat far from the crowd |
| **Secret Normie** | you guessed the crowd was somewhere else, but your takes were the middle |
| **Fence Sitter** | your takes averaged within 8 points of 50 |

If nobody else has played that day yet, there is no crowd to score against, and we don't fake one. Your card goes into your drawer face down, and you see a **provisional lean** worked out only from your own five answers (for example "Leaning Telepath: you put yourself within N points, on average, of where you think the crowd is", where N is the average gap between your own two socks). The real card flips when the crowd arrives.

Your result plays as four tap-through story cards: the verdict card, your five reads, the day's biggest split (or your boldest take), and tomorrow. From there you can **Defend your take** in your own words as a comment. The summary keeps **Your drawer**: a fanned hand of every card you have earned, one per day you play.

![Three real screens from r/AmINormalDaily at phone width](devpost/images/05-real-screens.png)

### How we built it

- **Devvit Web:** a React client with an inline feed card and an expanded game, a Hono server, Redis, a scheduler, subreddit menu items and forms, `onAppInstall`, and user-run comments.
- **Crowds as histograms:** each card's takes are a Redis hash of 101 buckets. A take is one `hIncrBy`, so the median and the rail work at any player count. Each card is recorded once per player with `hSetNX`. Scores follow the live middle until a scheduled job settles the day and freezes the final medians. Days nobody has played stay open.
- **The rail** is hand-built SVG with native range inputs underneath, for keyboards and screen readers. You can drag a sock or tap anywhere on the rail's band. Under reduced motion the reveal is one frame.
- **Sound** is synthesised in code with the Web Audio API, with no audio files: cloth flutter, a detent every 10, the clothespin snap, the plucked reveal, count ticks, the middle's thunk and the verdict stamp. It stays silent until your first tap and remembers mute.
- **Art direction "Sock Drawer":** neo-brutalism with 3 px ink outlines, hard shadows, lemon, orange and lavender, and self-hosted Bricolage Grotesque, DM Sans and Space Mono. The page colour changes every day. The orange "you" sock never changes.
- **Content:** 45 days × 5 hand-written cards on 22 scales. No politics, religion, identity groups or real people. Players can pitch tomorrow's card in the Card Lab, and mods approve it.

### Challenges we ran into

- **The cold start, without faking it.** A crowd game is empty on day one. Every number is real. The first player is told they set the first mark, their score waits for the crowd, and the only title they see is a provisional lean from their own answers.
- **Not spoiling your guess.** The feed card never shows today's crowd until you have played. Practice uses an earlier day's card and real crowd for the same reason, and it is hidden when no earlier card has takes.
- **Days nobody played.** Our first settle job froze an unplayed day with placeholder middles of 50, so a later archive play scored against them. Empty days now stay open until someone plays, and the job repairs days frozen too early.
- **Simple inner screens.** Our first build explained itself in paragraphs. We rebuilt every inner screen around one idea, one action and about 20 words.

### Accomplishments that we're proud of

You can hear the reveal as well as see it. The verdict cards make one daily play worth keeping. And the game stays honest at a crowd of one.

### What we learned

We drew the game three times: a brass dial, a laundry line, and then the Sock Drawer. Each redraw cut words. The sock version needs almost no copy: a plain sock for you, a striped sock for your guess, and everyone else's socks on the rail.

### What's next

Weekly crowd-reader rankings, opt-in verdict flair, card sets per subreddit through the Card Lab, and comparing drawers with friends.

---

## Built with (tags)

devvit, reddit, react, typescript, hono, redis, tailwindcss, vite, svg, web-audio-api

(Versions from `package.json`: `@devvit/web` 0.15.4, React 19.3.1, Hono 4.13.17, Tailwind CSS 4.3.5, Vite 8.3.7, TypeScript 6.0.3.)

---

## What was built during the submission period

All of it. The project started from the Devvit React template on **2026-12-08 08:29 IST** (first commit `3d49098`, "Scaffold hivemind-daily from Devvit React template"). The game logic, server, UI, art direction, sound, content and docs were all written during the hackathon: 53 commits through `37a9fdd` (the build); later commits are the submission packet, repo cleanup and docs. Live app version: **0.0.24** on r/AmINormalDaily and the playtest sub r/wait_am_i_normal_dev.

| When (IST) | Commit | What shipped |
|---|---|---|
| Dec 8 08:29 | `3d49098` | Fresh Devvit React template |
| Dec 8 08:35–08:47 | `678265c`–`fc5da4f` | Server (daily cards, crowd histograms, scoring, settlement, Card Lab, comments), 45 days of cards, first client (honey dial), unit tests |
| Dec 8 09:00–09:58 | `28710d5`–`bec12a1` | Rebrand to Am I Normal?, app `wait-am-i-normal`, honest small-crowd copy, first Reddit playtest screenshots |
| Dec 8 20:09–20:16 | `0f2ebfe`–`4a4e7a5` | Honest locked state until a card has enough takes; Defend-your-take draft wording |
| Dec 8 20:47–21:00 | `cf3c1ad`–`77873b7` | Laundry Line redesign: clothesline UI, archive days, a week of lines |
| Dec 8 21:23–21:31 | `9ef1905`, `ea58342` | Round-1 fixes; two-step play, first-mark state, story-card result |
| Dec 8 21:38–21:53 | `385e663`–`a036124` | Sock Drawer reskin, sonified reveal, collectible verdict cards and Your drawer |
| Dec 8 22:28–22:34 | `dcb45e5`, `1a69831` | Daily post pinned by the scheduler; public demo sub r/AmINormalDaily |
| Dec 8 22:39–23:05 | `774c6a5`–`a9b7bc9` | Judge rounds 2–3: feed card fits 320–1280 px, whole-band tap-to-place, face-down drawer card (0.0.19) |
| Dec 8 23:14–23:15 | `ecb6c03`, `0923aa4` | Don't settle unplayed days; repair days frozen too early (0.0.20) |
| Dec 8 23:21 | `72fb6e1` | One-card warm-up from an earlier day's real crowd (0.0.21) |
| Dec 9 00:15 | `45af7e0` | Warm-up on an unplayed card draws no fake middle (0.0.22); community banner and colours |
| Dec 9 00:36 | `c5c6550` | Devpost images rebuilt from real 390 px Reddit screens; mod menu "settle finished days now", playtest sub only (0.0.23) |
| Dec 9 00:44 | `c12f253` | Round-4 fixes: provisional lean from your own answers, warm-up uses the earlier card with the most real takes, per-post settle wording (0.0.24) |
| Dec 9 01:00 | `37a9fdd` | Final end-to-end check on r/AmINormalDaily at 390 and 1280 px (`media/e2e/`); build closed |

Full history: `git log` in `games/hivemind/`.

---

## AI assistance disclosure

We built this with Claude (Anthropic) as a coding agent. Code, card writing, design iterations and docs were made with AI assistance, then directed and reviewed by the team. The sock-puppet illustrations, the collectible verdict cards and the stickers were made with image models. The rail, socks, layout and type are hand-built SVG and CSS. The numbers on the cards are drawn by the app. No AI runs inside the app, and every number in it comes from real players.

The Devpost explainer frames are built from HTML (`devpost/_build/ain_real.py` and `ain_steps.py`) around real screenshots: steps 1–3 and image 5 are real 390 px screens from r/AmINormalDaily, and step 4 shows the four card designs from the app.

---

## Pre-submit checklist

- [ ] Video recorded and uploaded; replace "TBD" above
- [ ] Repository made public (Saurabh's call); replace the repo placeholder
- [ ] Before making the repo public, decide whether to keep the commit author email (a personal Gmail address is on every commit)
- [ ] Check the pinned post is still today's on r/AmINormalDaily
- [ ] Optional: Developer Platform feedback survey (https://forms.gle/dW45UgK6SctevE756)
