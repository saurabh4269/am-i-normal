// Pure game logic shared by client and server. No I/O here.
import { DAYS, SPECTRA, type Spectrum } from './cards';

export const CARDS_PER_DAY = 5;
export const BOSS_INDEX = 4;
export const MAX_SCORE = 600;
/** Takes a card needs before it can be named the day's biggest split. */
export const CIVIL_WAR_MIN = 6;
/** Am I Normal? #1 ran on this UTC day. */
export const EPOCH_DAY = '2026-12-01';

export type Card = {
  subject: string;
  left: string;
  right: string;
  spectrum: string;
  /** Set when the card came from the Card Lab. */
  author?: string;
};

// ---------- days ----------

const DAY_RE = /^\d{4}-\d{2}-\d{2}$/;
/**
 * Each day hangs a different line-up of crowd shirts (and one small accent): the frame stays,
 * the drawer changes. "You" is always sun orange, so none of these come near it.
 */
/** Sock Drawer: the page colour rotates by day; crowd socks take its partner. Orange (you) never rotates. */
export type DayPalette = {
  name: string;
  bg: string;
  crowd: [string, string, string];
};
export const DAY_PALETTES: DayPalette[] = [
  { name: 'lemon', bg: '#FFE548', crowd: ['#C7A9FA', '#B08CF2', '#DDC9FF'] },
  { name: 'mint', bg: '#A8EBC6', crowd: ['#C7A9FA', '#B08CF2', '#DDC9FF'] },
  { name: 'lavender', bg: '#C7A9FA', crowd: ['#FFE548', '#F5D21A', '#FFF09A'] },
  { name: 'sky', bg: '#A9D8FF', crowd: ['#FFE548', '#F5D21A', '#FFF09A'] },
  { name: 'pink', bg: '#FFB8D6', crowd: ['#A8EBC6', '#7FD9A8', '#CBF5DD'] },
  { name: 'lime', bg: '#D7F06B', crowd: ['#C7A9FA', '#B08CF2', '#DDC9FF'] },
  { name: 'aqua', bg: '#8FE3E0', crowd: ['#C7A9FA', '#B08CF2', '#DDC9FF'] },
];
export const paletteFor = (day: string): DayPalette =>
  DAY_PALETTES[(((dayNumber(day) - 1) % 7) + 7) % 7]!;

export const isDayKey = (v: unknown): v is string =>
  typeof v === 'string' && DAY_RE.test(v);

export const dayKeyOf = (ms: number): string =>
  new Date(ms).toISOString().slice(0, 10);

const dayMs = (day: string): number => Date.parse(`${day}T00:00:00Z`);

export const addDays = (day: string, n: number): string =>
  dayKeyOf(dayMs(day) + n * 86_400_000);

export const dayNumber = (day: string): number =>
  Math.round((dayMs(day) - dayMs(EPOCH_DAY)) / 86_400_000) + 1;

/** "No. 9 · Wed" */
export const editionLabel = (day: string): string =>
  `Drawer No. ${dayNumber(day)} · ${new Date(`${day}T00:00:00Z`).toLocaleString('en-US', { weekday: 'short', timeZone: 'UTC' })}`;

export const prettyDay = (day: string): string =>
  new Date(`${day}T12:00:00Z`).toLocaleDateString('en-US', {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
    timeZone: 'UTC',
  });

// ---------- cards ----------

export const spectrumById = (id: string): Spectrum =>
  SPECTRA.find((s) => s.id === id) ?? SPECTRA[0]!;

export const toCard = (
  subject: string,
  spectrumId: string,
  author?: string
): Card => {
  const sp = spectrumById(spectrumId);
  const card: Card = {
    subject,
    left: sp.left,
    right: sp.right,
    spectrum: sp.id,
  };
  if (author) card.author = author;
  return card;
};

/** The bundled cards for a day. Content cycles after the last authored day. */
export const baseCardsFor = (day: string): Card[] => {
  const n = dayNumber(day);
  const idx = (((n - 1) % DAYS.length) + DAYS.length) % DAYS.length;
  return DAYS[idx]!.map((c) => toCard(c.s, c.sp));
};

// ---------- histograms ----------

/** 101 buckets, index = value 0..100. */
export type Hist = number[];

export const emptyHist = (): Hist => new Array<number>(101).fill(0);

export const histTotal = (h: Hist): number => h.reduce((a, b) => a + b, 0);

/** Lower median of all takes; 50 when empty. */
export const histMedian = (h: Hist): number => {
  const n = histTotal(h);
  if (n === 0) return 50;
  const target = Math.ceil(n / 2);
  let acc = 0;
  for (let v = 0; v <= 100; v++) {
    acc += h[v] ?? 0;
    if (acc >= target) {
      if (n % 2 === 0 && acc === target) {
        // even count, median falls between v and the next non-empty bucket
        for (let w = v + 1; w <= 100; w++) {
          if ((h[w] ?? 0) > 0) return Math.round((v + w) / 2);
        }
      }
      return v;
    }
  }
  return 50;
};

/** Share (0..1) of takes within ±radius of value. */
export const shareNear = (h: Hist, value: number, radius = 10): number => {
  const n = histTotal(h);
  if (n === 0) return 0;
  let c = 0;
  for (
    let v = Math.max(0, value - radius);
    v <= Math.min(100, value + radius);
    v++
  )
    c += h[v] ?? 0;
  return c / n;
};

/** Standard deviation of takes; how split the crowd is. */
export const histSpread = (h: Hist): number => {
  const n = histTotal(h);
  if (n === 0) return 0;
  let sum = 0;
  for (let v = 0; v <= 100; v++) sum += v * (h[v] ?? 0);
  const mean = sum / n;
  let sq = 0;
  for (let v = 0; v <= 100; v++) sq += (h[v] ?? 0) * (v - mean) ** 2;
  return Math.sqrt(sq / n);
};

/** Sparse encoding for the wire: [value, count, value, count, ...]. */
export const packHist = (h: Hist): number[] => {
  const out: number[] = [];
  h.forEach((c, v) => {
    if (c > 0) out.push(v, c);
  });
  return out;
};

export const unpackHist = (packed: number[]): Hist => {
  const h = emptyHist();
  for (let i = 0; i + 1 < packed.length; i += 2) {
    const v = packed[i]!;
    if (v >= 0 && v <= 100) h[v] = (h[v] ?? 0) + packed[i + 1]!;
  }
  return h;
};

// ---------- scoring ----------

export const clampValue = (v: unknown): number | null => {
  if (typeof v !== 'number' || !Number.isFinite(v)) return null;
  return Math.min(100, Math.max(0, Math.round(v)));
};

export const multiplier = (i: number): number => (i === BOSS_INDEX ? 2 : 1);

export const cardScore = (guess: number, median: number, i: number): number =>
  Math.max(0, 100 - Math.abs(guess - median)) * multiplier(i);

export type Archetype = { id: string; name: string; line: string };

/** Four verdicts, one collectible card each (public/art/card-<id>.webp). */
export const ARCHETYPES: Record<string, Archetype> = {
  telepath: {
    id: 'telepath',
    name: 'Telepath',
    line: 'You read the room. Almost eerily well.',
  },
  normie: {
    id: 'secret-normie',
    name: 'Secret Normie',
    line: 'You thought you were the rebel. You’re the median, and that’s lovely.',
  },
  weird: {
    id: 'certified-weird',
    name: 'Certified Weird',
    line: 'You know you’re odd, and you know exactly how odd.',
  },
  wolf: {
    id: 'certified-weird',
    name: 'Certified Weird',
    line: 'You assumed everyone agreed with you. Bold. Beautiful. Wrong.',
  },
  fence: {
    id: 'fence-sitter',
    name: 'Fence Sitter',
    line: 'Every take landed near the middle. The fence is comfy.',
  },
};

export type PlayRecord = { take: number; guess: number };

/**
 * err = how far your crowd guesses were from the median; odd = how far your own takes were;
 * fence = how far your takes strayed from 50 at all.
 */
export const archetypeFor = (
  plays: PlayRecord[],
  medians: number[]
): Archetype => {
  if (plays.length === 0) return ARCHETYPES.telepath!;
  let err = 0;
  let odd = 0;
  let fence = 0;
  plays.forEach((p, i) => {
    const m = medians[i] ?? 50;
    err += Math.abs(p.guess - m);
    odd += Math.abs(p.take - m);
    fence += Math.abs(p.take - 50);
  });
  err /= plays.length;
  odd /= plays.length;
  fence /= plays.length;
  if (fence <= 8) return ARCHETYPES.fence!;
  if (err <= 15) return odd <= 18 ? ARCHETYPES.telepath! : ARCHETYPES.weird!;
  return odd <= 18 ? ARCHETYPES.normie! : ARCHETYPES.wolf!;
};

/**
 * A provisional title for a finished day nobody else has played yet, from the player's OWN answers only:
 * their plain socks (takes) against their striped socks (their guesses at the crowd). No crowd data is used or implied.
 */
export const leanFor = (
  plays: PlayRecord[]
): { archetype: Archetype; why: string } | null => {
  if (plays.length === 0) return null;
  const fence =
    plays.reduce((a, p) => a + Math.abs(p.take - 50), 0) / plays.length;
  if (fence <= 8)
    return {
      archetype: ARCHETYPES.fence!,
      why: 'Your five takes sit close to 50.',
    };
  const gap = Math.round(
    plays.reduce((a, p) => a + Math.abs(p.take - p.guess), 0) / plays.length
  );
  if (gap > 18)
    return {
      archetype: ARCHETYPES.weird!,
      why: `You put yourself ${gap} points, on average, from where you think the crowd is.`,
    };
  return {
    archetype: ARCHETYPES.telepath!,
    why: `You put yourself within ${gap} points, on average, of where you think the crowd is.`,
  };
};

/** One emoji per card for the share line: how close your crowd guess was. */
export const accuracyEmoji = (guess: number, median: number): string => {
  const d = Math.abs(guess - median);
  if (d <= 5) return '🟡';
  if (d <= 15) return '🟠';
  if (d <= 30) return '🟤';
  return '⚫';
};

/** "leaning <pole>" description used for screen readers and comment prefills. */
export const describeValue = (
  v: number,
  card: Pick<Card, 'left' | 'right'>
): string => {
  if (v >= 46 && v <= 54) return 'dead centre';
  const pole = `“${v < 50 ? card.left : card.right}”`;
  const strength = Math.abs(v - 50);
  if (strength >= 40) return `firmly ${pole}`;
  if (strength >= 20) return `leaning ${pole}`;
  return `a touch toward ${pole}`;
};

// ---------- moderation ----------

// A short, deliberately conservative list. Card Lab text is also length-capped,
// attributed to its author, reportable, and approved by a moderator before it runs.
const BLOCKED = [
  'fuck',
  'shit',
  'cunt',
  'bitch',
  'nigg',
  'fag',
  'retard',
  'whore',
  'slut',
  'rape',
  'nazi',
  'kill yourself',
  'kys',
  'porn',
  'dick',
  'cock',
  'pussy',
  'tits',
];

export const containsBlocked = (text: string): boolean => {
  const t = text.toLowerCase().replace(/[^a-z ]/g, '');
  return BLOCKED.some((w) => t.includes(w));
};

export const cleanSubject = (raw: unknown): string | null => {
  if (typeof raw !== 'string') return null;
  const s = raw.replace(/\s+/g, ' ').trim();
  if (s.length < 4 || s.length > 70) return null;
  if (/https?:|www\.|\bu\/|\br\//i.test(s)) return null;
  return s;
};
