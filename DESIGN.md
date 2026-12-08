# Am I Normal? (codename Hivemind): design

> **Superseded (2026-12-08).** The shipped UI is "Laundry Line" (clothesline, orange you-shirt, striped guess shirt); see `../../explore/astra-round3/NOTES.md` and `../../explore/astra-mockups/NOTES.md`. This file records the retired "honey and ink" dial design and the original experience plan.

> Where do you stand, and where does everyone else?

Five cards a day. On each one you set two needles on a brass gauge: where **you** stand, and where you think **the hive** (everyone who played today) stands. Lock in and the real crowd swarms onto the dial. You score on reading the room, not on being right.

This document is the plan for the player's experience, moment by moment. The spec (`../../specs/hivemind.md`) is the floor.

---

## 1. Art direction: "honey and ink"

The feeling is a warm workshop instrument at night, not a dashboard: a brass gauge on a dark walnut-ink panel, lit by honey light. Physical, tactile, a little old-fashioned, with a hive that is alive.

### Palette (all AA on `ink`)

| Token | Hex | Use |
|---|---|---|
| `ink` | `#16120D` | page background (warm near-black, never pure black) |
| `ink-2` | `#211A12` | panels, dial face |
| `comb` | `#33281B` | hairlines, hex texture, disabled |
| `wax` | `#F5E8CF` | primary text (15.6:1 on ink) |
| `wax-dim` | `#BCA987` | secondary text (8.1:1) |
| `honey` | `#F4A71C` | **your** needle, primary button, brand (9.4:1) |
| `honey-hi` | `#FFD36B` | highlights, the hive median hex |
| `pollen` | `#8FD0C3` | **your guess of the hive** needle: a cool teal so the two needles never read as the same thing, including for red/green colour-blind players (blue-ish vs orange) |
| `ember` | `#E2603A` | boss card, warnings, "civil war" |

Crowd dots are honey with 3 brightness levels (random per bee) so the swarm has texture without becoming a rainbow.

### Type

- **Fraunces** (variable, SOFT axis at 100, OFL): display. Soft, chunky, a little wonky; reads like a hand-set label on a jar of honey. Used for card subjects, scores, archetype names.
- **Atkinson Hyperlegible** (OFL): everything else. Designed for low-vision legibility, which matters on a 360 px feed card. Small caps-style tracking for labels.
- Both self-hosted in `public/fonts/` (≈ 97 KB total). No Google Fonts call, no external fetch.

### Motif

- **Hexagon**, used sparingly: the hive-median marker, the progress pips (5 hex cells that fill with honey), the archetype badge frame. Never a hex-tiled wallpaper. A faint hex lattice appears only inside the dial face at 4% opacity, like a watermark.
- **The gauge**: 180° arc, minor ticks every 5, major every 25, a weighted needle with a round brass hub. The needle overshoots slightly and settles (spring), like a real meter.
- **Bees** are dots, not cartoons. A swarm of small warm dots that drop and settle reads as "alive" without becoming a mascot. No Snoo, no upvote arrows, no karma: the game is about people, not Reddit-the-website.

### Motion

- Springs, not easing curves: needle (stiffness 180, damping 14), dots (staggered 8 ms, each with its own slight overshoot).
- Reveal choreography ≈ 1.6 s total (see §3.4); tap anywhere skips to the end state.
- Card transitions: the card text lifts and fades up, the next one drops in from below (240 ms).
- `prefers-reduced-motion`: no springs or drops; dots fade in at final positions, needles jump; score appears without count-up.

### Sound and haptics

- **Sound off by default**, toggle in the header (speaker glyph). Synthesised with WebAudio at runtime (no audio files): a tiny wooden tick on each 5-step of the needle; on reveal, a soft low "hum" swell (two detuned sines with a gentle tremolo, 900 ms) that rises as bees land; a two-note chime on a 90+ card.
- **Haptics** (`navigator.vibrate`, silently ignored where unsupported): 4 ms tick every 5 points while dragging, 12 ms on lock-in, a `[10,40,10]` pattern on a 90+ card.

---

## 2. The feed card (inline `splash`, height `tall`)

The storefront. It must make a stranger scrolling the feed stop, understand, and tap, with nothing to scroll and nothing to drag.

Layout at 360 × ~512:

```
 HIVEMIND #9 · MON 8 DEC                   🔊?(no: no controls inline)
 ─────────────────────────────────────────
   "Replying-all just to say thanks"        ← card #1, Fraunces 26px
          ╭───────── gauge ─────────╮        ← static mini gauge with today's
   Totally fine           Should be illegal     REAL swarm if ≥ 5 takes exist,
                                                 otherwise an empty gauge with
                                                 one needle at rest
   1,204 players today · 5 cards · ~2 min
   [ Take your stand ]                         ← honey button
```

- The headline card is today's card #1, so the feed card changes every day.
- Counter is the real number of players today; at 0 it says "Be the first bee today" (never "0 players").
- The swarm preview shows only card #1's real distribution, and only once ≥ 5 takes exist, without the median marker (no spoilers for the guess). Below 5 it shows an empty gauge.
- **After you've played** (server knows): the card shows your archetype badge, your score ("412 / 600 · provisional"), and "Today's civil war: <most split card>" with its swarm; button becomes "See the hive".
- No drag surfaces, no `touch-action:none`, no wheel handlers: it's a picture plus one button. Fully static besides a one-time 600 ms needle wobble on load (off under reduced motion).
- Tapping the button calls `requestExpandedMode(event, 'game')`.

## 3. Expanded game

### 3.1 First run (no rules screen)

The player lands directly on card 1. There is no "How to play" page.

1. Header: `Hivemind #9` · 5 hex pips · sound toggle. Under it, a contextual line in `wax-dim`: **"Where do *you* stand?"**
2. A ghost hand (a soft translucent fingertip circle) drags the honey needle from 50 to ~70 and back, once, 1.4 s, then disappears. The needle itself is at 50 and has a subtle breathing glow until touched.
3. After the player releases the honey needle, a teal needle fades in on top of it and the line changes to **"Now: where will everyone else land?"** with the ghost hand doing one short drag on the teal needle.
4. Once both are set, the **Lock in** button activates.
5. That's all the teaching. These two lines appear on every card for players who have played fewer than 2 days (stored on the server per user), and only on card 1 afterwards, as tiny labels under the needles ("you", "hive").

### 3.2 Card play

- The card: subject in Fraunces (24–30 px, max 3 lines), with a small category spectrum label above in Atkinson caps. Poles sit at the two ends of the arc, under the ends, in `wax`.
- The gauge fills the width (max 440 px). **Drag anywhere on the gauge**: the nearest needle grabs (with the honey needle preferred until it has been set once). Values snap to whole numbers 0–100; a small readout floats above the needle tip while dragging ("73"), hidden otherwise (players should think in feel, not numbers).
- Keyboard: needles are `role="slider"` with arrow keys (±1, shift ±10), Tab between them. Screen-reader label: "Your stand: 73, leaning Should be illegal".
- **Lock in** (honey, full width at 360). Disabled with helper text until both needles have been moved.
- **Boss card (card 5)**: the gauge's rim turns ember, the pip is ember, label "Boss card · double points". A short 300 ms "thrum" on enter.

### 3.3 Server round trip

On Lock in, the client POSTs `{card, take, guess}`. The server records it (first play only), increments the histogram, and returns the card's crowd (histogram incl. you), the median, your score, and the share of players near your take. Network latency is hidden behind the first 400 ms of the reveal animation (needles lock with a brass "clunk" and the dial dims slightly). If the request takes > 2.5 s, a quiet "listening to the hive…" appears. On failure: the dial stays locked, a retry button appears, and the take is not lost.

### 3.4 Reveal (the wow, ~1.6 s)

1. 0 ms: your two needles lock (desaturate slightly).
2. 120–900 ms: up to 160 bees (sampled proportionally from the real histogram; if more players than 160, each bee is a group, stated honestly as "each bee ≈ N players") fall from above the arc and land at their value's angle, stacking outward from the rim in a beeswarm (collision-free placement precomputed, spring animation per bee, stagger by distance from the centre so the swarm grows from the middle out).
3. 900–1200 ms: the hive median drops in as a honey-hi hex on the rim with a little shockwave ring.
4. 1200–1500 ms: a teal arc traces along the rim from your guess to the median, and the gap number counts up: **"6 off → 94 pts"** (boss: "6 off → 94 × 2 = 188").
5. Tag line, picked from real numbers:
   - "You stand with 72% of the hive" (share within ±10 of your take ≥ 40%)
   - "You're in the 8%" (share < 15%)
   - "Your take: right in the thick of it" / "out on the edge"
   - n ≤ 3: "You're one of the first 3 bees. This median will move tonight." (provisional, honest)
6. Your own bee is drawn in honey with a wax outline so you can find yourself in the swarm.
7. Button: **Next card** (or **See your result** after card 5). Tapping the dial also skips/continues.

### 3.5 Result (one screen, no scrolling on desktop; at most one short scroll on 360)

Top to bottom:
1. **Archetype badge** (hex frame, Fraunces name, one warm line). E.g. *Oracle of the Weird: "You know you're odd, and you know exactly how odd."*
2. **Score**: `412 / 600`, with "provisional · 23 players so far" or "final".
3. **Mini dials row**: five tiny gauges, each with your guess (teal tick) and the median (honey hex). Tapping one expands its full swarm in place.
4. **Standing**: "You read the room better than 84% of today's hive" (hidden if fewer than 5 players; replaced by "You're among the first 5 to play today"). Streak: "🔥 3-day streak".
5. **Today's civil war**: the most split card (largest spread of takes, needs ≥ 6 takes) with its swarm, in ember.
6. **Top 3 today** (usernames, scores).
7. Primary next step: **Defend your take** (comment flow, §5). Secondary row: **Pitch tomorrow's card** (Card Lab) · **Share** (share sheet) · **Practice** (replay, unscored).
8. Footer link: **Yesterday's hive →**.

### 3.6 Yesterday

Reached from the result and from the header. Shows: the day's final settled scores (top 5), your final score and rank if you played, the civil war's final split, each card's final swarm in a compact list, and "Card by u/name" credits for Card Lab cards.

### 3.7 Card Lab (UGC)

- **Pitch a card**: subject input (≤ 70 chars, live counter) + a spectrum picker (chips for ~22 spectra, previewing poles live on a mini gauge with your subject on top: you see exactly how it will look). Submit → "Your card is in the Lab. Mods pick the best; if it runs, it's credited to you."
- **The Lab**: pending cards sorted by 🐝 votes (one vote per user per card), each with author and a Report action. Your own card shows its vote count.
- **Mods** see Approve / Remove on each card (server checks moderator status; the buttons are absent for others). Approved cards go into a queue; when a new day starts, the top-voted approved card replaces card 4 of that day, credited "Card by u/name" on the card face, the result and Yesterday.
- Basic profanity mask on submission (rejects listed words), length cap, one pitch per user per day, reports hide a card after 3 reports pending mod review.

## 4. Scoring and archetypes

- Per card: `max(0, 100 − |guess − median|)`; boss ×2. Max 600.
- Median: from the per-card 101-bucket histogram, including your own take.
- **Provisional** (at play time) vs **final** (settled by the scheduler shortly after the day ends, and lazily on first read if the job didn't run). The result card says which.
- First complete play counts; afterwards **Practice** replays the same cards against the live crowd without recording anything.
- Archetype (avg over 5 cards): `err` = |guess − median|, `odd` = |take − median|.
  - err ≤ 6 → **Queen Bee** ("You don't read the room. You *are* the room.")
  - err ≤ 15 & odd ≤ 18 → **Telepath** ("Mainstream and you know it. Comfortable, accurate, slightly smug.")
  - err ≤ 15 & odd > 18 → **Oracle of the Weird** ("You know you're odd, and you know exactly how odd.")
  - err > 15 & odd ≤ 18 → **Secret Normie** ("You thought you were a rebel. You're the median, and that's lovely.")
  - err > 15 & odd > 18 → **Lone Wolf** ("You assumed everyone agreed with you. Bold. Beautiful. Wrong.")

## 5. Comments (the allowed way)

- On post creation the app submits one prompt comment (`runAs: 'APP'`) and pins it (`distinguish(true)`): "🐝 Defend your takes here. Which card split you from the hive?"
- **Comment my result** (score-only): preview shows the exact text (`Hivemind #9 · 412/600 · Oracle of the Weird` + the mini row as emoji `🟡🟡🟠🟤🟡`). Posted as the user, as a reply to the pinned comment, only after the player taps **Post** in the preview.
- **Defend your take**: the player picks one card, the box is prefilled with context ("I'm in the 9% who think replying-all to say thanks is fine.") and requires them to add their own words (min 8 chars beyond the prefill) to post top-level, as the user.
- Neither is combined with another action, neither is required, and each can only be posted once per day per kind.

## 6. Edge cases

| Case | Behaviour |
|---|---|
| Logged out | Can play all 5 cards; takes aren't saved; reveal shows the real crowd from a read-only endpoint. Result says "Log in to add your takes to the hive" with `showLoginPrompt()`. |
| n = 0 crowd (first bee) | Reveal shows just your bee, median = your take, line "You're the first bee today. Your score settles tonight against everyone who follows." |
| n < 5 | All crowd stats marked provisional; no percentile; no civil war. |
| Already played | Opening the game goes straight to the result; "Practice" replays unscored. |
| Partial play | Each card is saved as you lock it; reopening resumes at the next card. |
| Old post | Plays its own day (from `postData.dayKey`). Counts for that day's board, not the streak; labeled "Archive · <date>". |
| Slow network | Splash renders immediately from bundled card data; numbers fill in. Lock-in shows "listening to the hive…" after 2.5 s; errors give a retry. |
| 360 px | Gauge scales to width; Lock in pinned to the bottom safe area; all text ≥ 14 px; touch targets ≥ 44 px. |
| Desktop | Content column max 520 px, centered; keyboard sliders. |
| Reduced motion | No springs, no ghost hand (static hint arrows instead), dots fade in place. |
| Many players | Histogram is O(101) regardless of n; bees sample ≤ 160. |
| Profanity / abuse in Card Lab | Masked words rejected, reports hide at 3, mods remove. Usernames shown for accountability. |

## 7. How this serves the judging criteria

- **Delightful UX**: two needles teach themselves in two lines; the swarm reveal is the payoff on every card, five times a play; haptics and an instrument that feels physical.
- **Polish**: one art direction applied everywhere (custom fonts, palette, gauge, motion), AA contrast, 360 px and desktop, reduced motion, keyboard sliders, honest empty states, no scroll traps in the feed.
- **Reddit-y**: the content *is* the community (your score depends on what other redditors think), players write the cards with credit, the pinned "defend your take" thread turns the result into conversation, and the civil war card is built to start arguments. It's human-first and not about Reddit itself.
- **Daily content**: 45 days of hand-written cards with a boss each day, a fresh feed card each day, streaks, a settled final leaderboard and "Yesterday" panel that make you come back to see how the hive moved, and a UGC pipeline that keeps it going past day 45.
