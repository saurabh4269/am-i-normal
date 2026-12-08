import type { Card } from './game';

/** The crowd for one card. hist is packed: [value, count, ...]. */
export type Crowd = {
  hist: number[];
  n: number;
  median: number;
};

export type CardPlay = {
  take: number;
  guess: number;
  /** Score against the median at the time it was revealed (or settled). */
  score: number;
};

export type Reveal = {
  index: number;
  crowd: Crowd;
  play: CardPlay;
  /** Share 0..1 of the crowd within ±10 of your take. */
  near: number;
};

export type LeaderRow = { rank: number; username: string; score: number };

export type Standing = {
  /** Players with a complete run today. */
  players: number;
  /** 0..100: share of other players you beat. null when fewer than 5 players. */
  percentile: number | null;
  rank: number | null;
};

export type CivilWar = {
  index: number;
  subject: string;
  crowd: Crowd;
  spread: number;
};

export type PlayerStats = { streak: number; best: number; days: number };

export type MyDay = {
  /** One entry per locked card, in order. */
  plays: CardPlay[];
  complete: boolean;
  total: number;
  archetype: { id: string; name: string; line: string } | null;
  final: boolean;
  sharedResult: boolean;
  defended: boolean;
  /** Link to your own "Defend your take" comment, when it was posted by this version. */
  defendedUrl: string | null;
};

export type InitResponse = {
  type: 'init';
  day: string;
  number: number;
  isToday: boolean;
  cards: Card[];
  username: string | null;
  isMod: boolean;
  /** Has played fewer than 2 days: show the contextual hints on every card. */
  newbie: boolean;
  /** Distinct players who locked in card 1 today. */
  players: number;
  /** Card 1's crowd, only when at least 5 takes exist (no spoilers below that). */
  previewCrowd: Crowd | null;
  mine: MyDay | null;
  /** Full crowds for every card, only once you've completed the day. */
  crowds: Crowd[] | null;
  standing: Standing | null;
  civilWar: CivilWar | null;
  top: LeaderRow[];
  stats: PlayerStats | null;
  settled: boolean;
  /** an earlier card with real takes exists, so a warm-up can show a real crowd */
  warmup: boolean;
};

export type LockRequest = {
  day: string;
  index: number;
  take: number;
  guess: number;
};
export type LockResponse = {
  type: 'lock';
  reveal: Reveal;
  state: InitResponse;
};

export type PeekRequest = { day: string; index: number };
export type PeekResponse = { type: 'peek'; crowd: Crowd };

export type YesterdayResponse = {
  type: 'yesterday';
  day: string;
  number: number;
  cards: Card[];
  crowds: Crowd[];
  top: LeaderRow[];
  mine: { total: number; rank: number | null; plays: CardPlay[] } | null;
  players: number;
  civilWar: CivilWar | null;
  settled: boolean;
};

export type DaySummary = {
  day: string;
  number: number;
  subject: string;
  left: string;
  right: string;
  /** Card 1's real crowd for that day. */
  crowd: Crowd;
  /** Link to that day's post on this subreddit, when one is known. */
  url: string | null;
  current: boolean;
};
/** One verdict card the player earned on a day (only once that day's score is real: settled, or someone else played). */
export type DrawerCard = {
  day: string;
  number: number;
  id: string;
  name: string;
  total: number;
  final: boolean;
  /** finished, but the card flips only when a second player arrives */ pending?: boolean;
  /** provisional title from the player's own answers, while face down */ lean?: string;
};
export type DaysResponse = {
  type: 'days';
  days: DaySummary[];
  drawer: DrawerCard[];
};

export type LabCard = {
  id: string;
  subject: string;
  spectrum: string;
  author: string;
  votes: number;
  votedByMe: boolean;
  mine: boolean;
  status: 'pending' | 'approved';
};

export type LabResponse = {
  type: 'lab';
  pending: LabCard[];
  approved: LabCard[];
  isMod: boolean;
  pitchedToday: boolean;
};

export type PitchRequest = { subject: string; spectrum: string };
export type LabActionRequest = {
  id: string;
  action: 'vote' | 'report' | 'approve' | 'remove';
};

export type CommentRequest =
  | { kind: 'result'; day: string }
  | { kind: 'defend'; day: string; index: number; text: string };
export type CommentResponse = {
  type: 'comment';
  commentId: string;
  url?: string;
};

export type ErrorResponse = { status: 'error'; message: string };

/** A warm-up card: card 1 of an earlier day. Its crowd comes back only after you place both socks (POST /api/warmup/peek). */
export type WarmupResponse = {
  type: 'warmup';
  day: string;
  number: number;
  index: number;
  card: Card;
};
