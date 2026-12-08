import {
  useEffect,
  useId,
  useRef,
  useState,
  type KeyboardEvent,
  type MouseEvent as RMouseEvent,
  type PointerEvent as RPointerEvent,
} from 'react';
import { unpackHist } from '../shared/game';
import { clothFlutter, detentTick, pegSnap } from './fx';

// ---------- geometry (SVG user units; the sky is 390 wide, values map linearly 0..100) ----------

export const W = 390;
export const H = 336;
const PAD = 20;
const SPAN = 350;
export const TOP = 96; // top rope: your take, later everyone's
export const LOW = 230; // bottom rope: your crowd guess
const GHOST_Y = 262; // reveal: the striped guess shirt keeps its x and waits under the crowd
const YOU_SCALE = 1.3; // your two shirts are the interface: big

export const xOf = (v: number) => PAD + (SPAN * v) / 100;
/** Sock Drawer: a straight 0–100 rail (the signature kept for callers). */
export const ropeY = (base: number, _v: number) => base;
const ropePath = (base: number) => `M ${PAD} ${base} H ${W - PAD}`;
/** The rail with a tick every 10 points. */
const Rail = ({ y, w = 3 }: { y: number; w?: number }) => (
  <g>
    <path
      d={ropePath(y)}
      fill="none"
      stroke="var(--rope)"
      strokeWidth={w}
      strokeLinecap="square"
    />
    {Array.from({ length: 11 }, (_, i) => (
      <line
        key={i}
        x1={xOf(i * 10)}
        x2={xOf(i * 10)}
        y1={y - (i % 5 ? 4 : 6)}
        y2={y + (i % 5 ? 4 : 6)}
        stroke="var(--rope)"
        strokeWidth={2}
      />
    ))}
  </g>
);
/** Paint a glyph inside the sky at the extremes; the value underneath is unchanged. */
const capX = (x: number, half: number) =>
  Math.min(W - half - 1, Math.max(half + 1, x));

// One sock (explore/astra-round4/art/sock-drawer-kit), re-anchored so the cuff centre hangs at (0, 0); about 31 × 45 units.
const SHIRT =
  'M-8 0H8V25.6Q8 30.4 4 32.8L-9.6 42.4C-14.4 46.4-20 44.8-22.4 40.8C-24.8 36.8-23.2 32.8-19.2 30.4L-10.4 24Q-8 22.4-8 19.2Z';

export type ShirtKind = 'you' | 'guess' | 'crowd' | 'boss';

const fillFor = (kind: ShirtKind, shade: number, stripes: string) =>
  kind === 'you' || kind === 'boss'
    ? 'var(--sun)'
    : kind === 'guess'
      ? `url(#${stripes})`
      : (['var(--crowd-1)', 'var(--crowd-2)', 'var(--crowd-3)'][
          shade % 3
        ] as string);

const ShirtGlyph = ({
  kind,
  shade = 0,
  stripes,
  faint = false,
}: {
  kind: ShirtKind;
  shade?: number;
  stripes: string;
  faint?: boolean;
}) => (
  <g opacity={faint ? 0.55 : 1}>
    <path
      d={SHIRT}
      fill={fillFor(kind, shade, stripes)}
      stroke="var(--ink)"
      strokeWidth={kind === 'crowd' ? 1.6 : 2.4}
      strokeLinejoin="round"
      vectorEffect="non-scaling-stroke"
      strokeDasharray={faint ? '3 2.5' : undefined}
    />
    {kind === 'guess' && (
      <path d="M-8 4H8V7.2H-8ZM-8 10.4H8V13.6H-8Z" fill="var(--stripe-ink)" />
    )}
    <rect x={-2} y={-6} width={4} height={9} fill="var(--wood)" />
  </g>
);

const Stripes = ({ id }: { id: string }) => (
  <pattern id={id} patternUnits="userSpaceOnUse" width="8" height="7">
    <rect width="8" height="7" fill="var(--stripe)" />
    <rect y="4" width="8" height="3" fill="var(--card)" />
  </pattern>
);

/** A shirt glyph to drop inside another SVG (carries its own stripe pattern). */
export const InlineShirt = ({ kind }: { kind: ShirtKind }) => {
  const stripes = `is${useId().replace(/:/g, '')}`;
  return (
    <g>
      <defs>
        <Stripes id={stripes} />
      </defs>
      <ShirtGlyph kind={kind} stripes={stripes} />
    </g>
  );
};

/** A small standalone shirt for score strips and lists. */
export const ShirtIcon = ({
  kind,
  size = 34,
  shade = 0,
}: {
  kind: ShirtKind;
  size?: number;
  shade?: number;
}) => {
  const stripes = `st${useId().replace(/:/g, '')}`;
  return (
    <svg width={size} height={size} viewBox="-29 -8 48 56" aria-hidden="true">
      <defs>
        <Stripes id={stripes} />
      </defs>
      <ShirtGlyph kind={kind} shade={shade} stripes={stripes} />
    </svg>
  );
};

// ---------- crowd layout ----------

type Glyph = {
  x: number;
  y: number;
  shade: number;
  delay: number;
  key: string;
};
type Overflow = { x: number; y: number; count: number };

const MAX_GLYPHS = 120;
const BIN = 5; // display bins of 5 points; the median is drawn at its exact value
const ROWS = 6;
const CROWD_SCALE = 0.56;
// shrinking gaps between the eight arrival groups: reads as one wave, not a metronome
const GROUP_DELAY = [0, 10, 20, 30, 40, 50, 60, 70]; // the crowd hangs as one ~180ms group

/**
 * Everyone else's shirts. Your own take is drawn separately (the orange shirt), so one
 * observation is removed from your bucket here. Shirts stack downward from the rope so a
 * crowded bucket reads as weight on the line.
 */
export const layoutCrowd = (
  packed: number[],
  take: number | null,
  includesYou: boolean
) => {
  const h = unpackHist(packed);
  if (includesYou && take !== null && (h[take] ?? 0) > 0)
    h[take] = (h[take] ?? 0) - 1;
  const bins = new Array<number>(Math.floor(100 / BIN) + 1).fill(0);
  h.forEach((c, v) => {
    if (c > 0) bins[Math.round(v / BIN)]! += c;
  });
  const total = bins.reduce((a, b) => a + b, 0);
  // glyph allocation: one per occupied bin first, then largest remainder up to the cap
  let alloc = bins.slice();
  const aggregated = total > MAX_GLYPHS;
  if (aggregated) {
    const occupied = bins.filter((c) => c > 0).length;
    const left = MAX_GLYPHS - occupied;
    const exact = bins.map((c) => (c > 0 ? (left * c) / total : 0));
    alloc = bins.map((c, i) => (c > 0 ? 1 + Math.floor(exact[i]!) : 0));
    let rest = MAX_GLYPHS - alloc.reduce((a, b) => a + b, 0);
    const order = exact
      .map((e, i) => ({ i, r: e - Math.floor(e) }))
      .sort((a, b) => b.r - a.r);
    for (const o of order) {
      if (rest <= 0) break;
      if (bins[o.i]! > 0) {
        alloc[o.i]! += 1;
        rest--;
      }
    }
  }
  const glyphs: Glyph[] = [];
  const overflow: Overflow[] = [];
  alloc.forEach((k, b) => {
    if (k <= 0) return;
    const v = Math.min(100, b * BIN);
    const cols = k > ROWS ? 2 : 1;
    const shown = Math.min(k, ROWS * 2);
    for (let i = 0; i < shown; i++) {
      const col = cols === 2 ? i % 2 : 0;
      const row = cols === 2 ? Math.floor(i / 2) : i;
      const dx = cols === 2 ? (col ? 4.8 : -4.8) : 0;
      glyphs.push({
        x: capX(xOf(v) + dx, 11.5),
        y: ropeY(TOP, v) + row * 12.5,
        shade: (b * 7 + i) % 3,
        delay: 0,
        key: `${b}-${i}`,
      });
    }
    if (shown < k || (aggregated && bins[b]! > shown)) {
      overflow.push({
        x: capX(xOf(v), 12),
        y: ropeY(TOP, v) + Math.ceil(shown / cols) * 12.5 + 16,
        count: bins[b]!,
      });
    }
  });
  // arrival order: outward from your shirt, in eight groups
  const from = take === null ? W / 2 : xOf(take);
  const sorted = glyphs
    .slice()
    .sort((a, b) => Math.abs(a.x - from) - Math.abs(b.x - from));
  const per = Math.max(1, Math.ceil(sorted.length / GROUP_DELAY.length));
  sorted.forEach((g, i) => {
    g.delay =
      100 + GROUP_DELAY[Math.min(GROUP_DELAY.length - 1, Math.floor(i / per))]!;
  });
  return { glyphs, overflow, aggregated, others: total };
};

/** The sock being dragged right now (one at a time): its last value, x and time, for the feel layer. */
let drag: { v: number; x: number; t: number } | null = null;
// feel: cloth flutter with drag speed, a detent every 10 (stronger at 50), a peg snap on release
const feelStart = (v: number, x: number, t: number) => {
  drag = { v, x, t };
};
const feelMove = (x: number, t: number) => {
  if (!drag) return;
  clothFlutter.update(Math.abs(x - drag.x) / Math.max(1, t - drag.t));
  drag.x = x;
  drag.t = t;
};
const feelValue = (v: number) => {
  if (!drag) return;
  if (Math.floor(drag.v / 10) !== Math.floor(v / 10))
    detentTick(
      Math.max(Math.floor(drag.v / 10), Math.floor(v / 10)) * 10 === 50
    );
  drag.v = v;
};
const feelEnd = () => {
  if (!drag) return;
  drag = null;
  clothFlutter.stop();
  pegSnap();
};

/** Last input modality, for showing the focus ring on keyboard use only. */
let lastInputKbd = false;

export const fmtMedian = (m: number) =>
  Number.isInteger(m) ? String(m) : m.toFixed(1);

// ---------- the line ----------

export type LineReveal = {
  hist: number[];
  median: number;
  n: number;
  includesYou: boolean;
  /** you are the only take (overrides n <= 1, e.g. practice against one real take) */
  first?: boolean;
  /** nobody has a take on this card (warm-up on an unplayed day): no middle to draw */
  empty?: boolean;
};

type Props = {
  take: number | null;
  guess: number | null;
  /** set = placing shirts; locking = pegs pressed, waiting; revealed = the crowd is on the line */
  phase: 'set' | 'locking' | 'revealed';
  reveal?: LineReveal | null;
  touched?: { take: boolean; guess: boolean };
  onTake?: (v: number) => void;
  onGuess?: (v: number) => void;
  /** run the arrival choreography (false = paint the final state at once, e.g. on the result page) */
  animate?: boolean;
  title?: string;
  left: string;
  right: string;
  subject: string;
  /** play step: 1 = only your rope; 2 = the crowd-guess rope has slid in */
  step?: 1 | 2;
  /** "r/sub’s" for the second question */
  crowdLabel?: string;
  /**
   * Reveal hook (for the sonified reveal): called once per shirt as it lands, with its position 0..1 along the line
   * and its arrival time in ms. "you" fires for your own shirt, "middle" when the median rule lands.
   */
  onDrop?: (
    pos: number,
    atMs: number,
    kind: 'crowd' | 'you' | 'middle'
  ) => void;
};

/** One question per shirt. Generated from the card's own ends, with plain-English overrides. */
export const youQuestion = (left: string, right: string): string => {
  if (left === 'Never') return 'How often do YOU do this?';
  if (left === 'Nobody does it') return 'How common is it, in your view?';
  if (left === 'Hate it') return 'Do YOU hate it or love it?';
  if (left === 'Easy') return 'Easy or impossible, for you?';
  if (left === 'Skip it') return 'Skip it or must do, for you?';
  return `${left} or ${right.toLowerCase()}, to you?`;
};

/** A mono tag ("PLAIN SOCK") above each question. */
const Tag = ({
  x,
  y,
  text,
  fill,
}: {
  x: number;
  y: number;
  text: string;
  fill: string;
}) => (
  <g aria-hidden="true">
    <rect
      x={x}
      y={y - 13}
      width={text.length * 7.6 + 12}
      height={18}
      fill={fill}
      stroke="var(--ink)"
      strokeWidth={2}
    />
    <text className="t-tag" x={x + 6} y={y}>
      {text}
    </text>
  </g>
);

export const Line = ({
  take,
  guess,
  phase,
  reveal = null,
  touched,
  onTake,
  onGuess,
  animate = true,
  title,
  left,
  right,
  subject,
  step = 2,
  crowdLabel = 'the crowd’s',
  onDrop,
}: Props) => {
  const uid = useId().replace(/:/g, '');
  const stripes = `stripes${uid}`;
  const wrap = useRef<HTMLDivElement>(null);
  const [dragging, setDragging] = useState<'take' | 'guess' | null>(null);
  const [focus, setFocus] = useState<{
    lane: 'take' | 'guess';
    kbd: boolean;
  } | null>(null);

  const revealed = phase === 'revealed' && reveal !== null;
  const interactive = phase === 'set' && Boolean(onTake && onGuess);
  const crowd = revealed
    ? layoutCrowd(reveal.hist, take, reveal.includesYou)
    : null;
  const first = revealed && (reveal.first ?? reveal.n <= 1);
  const cls = (base: string) => (animate ? base : '');
  const showLow = revealed || step >= 2;

  // tell the senses layer when each shirt lands (once per reveal; nothing under reduced motion or a static paint)
  const dropKey =
    revealed && animate ? `${reveal.median}:${reveal.n}:${take}` : '';
  const dropRef = useRef(onDrop);
  useEffect(() => {
    dropRef.current = onDrop;
  }, [onDrop]);
  useEffect(() => {
    if (!dropKey || !crowd || !dropRef.current) return;
    const cb = dropRef.current;
    const timers: number[] = [];
    const at = (ms: number, f: () => void) =>
      timers.push(window.setTimeout(f, ms));
    // sound is an arpeggio, not the visual's 180ms group: one pluck every 120ms in arrival order
    // (at most 20, sampled evenly so a split still sounds like two clusters), then your bell
    const order = crowd.glyphs.slice().sort((p, q) => p.delay - q.delay);
    const k = Math.min(20, order.length);
    for (let i = 0; i < k; i++) {
      const g = order[Math.floor((i * order.length) / k)]!;
      const ms = 160 + i * 120;
      at(ms, () =>
        cb(Math.min(1, Math.max(0, (g.x - PAD) / SPAN)), ms, 'crowd')
      );
    }
    const bell = 160 + k * 120;
    at(bell, () => cb((take ?? 50) / 100, bell, 'you'));
    if (reveal) at(420, () => cb(reveal.median / 100, 420, 'middle'));
    return () => timers.forEach((t) => window.clearTimeout(t));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [dropKey]);

  const set = (which: 'take' | 'guess', v: number) => {
    feelValue(v);
    (which === 'take' ? onTake : onGuess)?.(v);
  };
  const release = () => feelEnd();

  // ----- input: native ranges own the lanes (keyboard, screen readers); pointer maps x to value -----
  const valueAt = (input: HTMLInputElement, clientX: number) => {
    const r = input.getBoundingClientRect();
    const thumb = 48;
    const t = (clientX - r.left - thumb / 2) / (r.width - thumb);
    return Math.round(Math.min(1, Math.max(0, t)) * 100);
  };
  const lanePointer = (which: 'take' | 'guess') => ({
    onPointerDown: (e: RPointerEvent<HTMLInputElement>) => {
      if (!interactive) return;
      e.preventDefault();
      lastInputKbd = false;
      const el = e.currentTarget;
      el.focus({ preventScroll: true });
      try {
        el.setPointerCapture(e.pointerId);
      } catch {
        // some WebKit builds refuse capture on range inputs; the drag still works without it
      }
      setDragging(which);
      const v = valueAt(el, e.clientX);
      feelStart((which === 'take' ? take : guess) ?? v, e.clientX, e.timeStamp);
      set(which, v);
    },
    onPointerMove: (e: RPointerEvent<HTMLInputElement>) => {
      if (dragging !== which) return;
      feelMove(e.clientX, e.timeStamp);
      set(which, valueAt(e.currentTarget, e.clientX));
    },
    // tap-to-place fallback: a plain click on the rail moves the sock there, even where pointer events are not delivered
    onClick: (e: RMouseEvent<HTMLInputElement>) => {
      if (!interactive || e.detail === 0) return;
      set(which, valueAt(e.currentTarget, e.clientX));
    },
    onPointerUp: () => {
      setDragging(null);
      release();
    },
    onPointerCancel: () => {
      setDragging(null);
      release();
    },
    onKeyDown: (_e: KeyboardEvent<HTMLInputElement>) => {
      lastInputKbd = true;
      setFocus({ lane: which, kbd: true });
    },
    onFocus: () => setFocus({ lane: which, kbd: lastInputKbd }),
    onBlur: () => setFocus(null),
  });
  // a click anywhere in a sock's band of the card places that sock (not just on the thin rail)
  const laneStyle = (top: number, bottom: number) => ({
    left: `calc(${(PAD / W) * 100}% - 24px)`,
    width: `calc(${(SPAN / W) * 100}% + 48px)`,
    top: `${(top / H) * 100}%`,
    height: `${((bottom - top) / H) * 100}%`,
  });

  const takeV = take ?? 50;
  const guessV = guess ?? 50;
  const tx = capX(xOf(takeV), 25);
  const ty = ropeY(TOP, takeV);
  // the striped shirt never moves on reveal: it drops from its rope to a lane under the crowd, at the value you guessed
  const gx = capX(xOf(guessV), 22);
  const gy = revealed ? GHOST_Y : ropeY(LOW, guessV);
  const pressed = phase === 'locking';
  const ring = (x: number, y: number) => (
    <rect
      x={x - 30}
      y={y - 10}
      width={60}
      height={56}
      rx={6}
      fill="none"
      stroke="var(--sun)"
      strokeWidth={2.5}
      vectorEffect="non-scaling-stroke"
    />
  );

  const medX = revealed ? xOf(reveal.median) : 0;
  const away = revealed ? Math.abs(guessV - reveal.median) : 0;
  // "your guess 56" sits on the side of the striped shirt away from the middle; under it when there is no room
  const labelLeft = gx > medX ? false : true;
  const gLabel: { x: number; y: number; anchor: 'start' | 'end' | 'middle' } =
    labelLeft && gx - 26 > 96
      ? { x: gx - 26, y: GHOST_Y + 26, anchor: 'end' }
      : !labelLeft && gx + 26 < W - 96
        ? { x: gx + 26, y: GHOST_Y + 26, anchor: 'start' }
        : {
            x: Math.min(W - 60, Math.max(60, gx)),
            y: GHOST_Y + 58,
            anchor: 'middle',
          };
  // "middle" goes right of the rule unless the edge or your "you" pill is there
  const pillGap = Math.abs(tx - medX);
  const midLabelLeft =
    revealed && (medX > W - 70 || (tx >= medX && pillGap < 80 && medX > 70));
  const midOff = pillGap < 30 ? 30 - pillGap + 8 : 8;

  // each question is one SVG line (about 36 characters at this size): long forms fall back to a short one
  const q1Full = youQuestion(left, right);
  const q1 = q1Full.length <= 36 ? q1Full : 'Where do YOU stand?';
  const q2Full = `Where will ${crowdLabel} middle land?`;
  const q2 =
    q2Full.length <= 36 ? q2Full : 'Where will the crowd’s middle land?';

  return (
    <div className="sky" ref={wrap}>
      <div className="relative">
        <svg
          className="line-svg"
          viewBox={`0 0 ${W} ${H}`}
          role="img"
          aria-label={
            revealed
              ? `${subject}. ${first ? 'You set the first mark.' : `${reveal.n} takes.`} Crowd middle ${fmtMedian(reveal.median)}. Your take ${takeV}, your guess ${guessV}.`
              : `${subject}. ${q1} ${touched?.take ? takeV : 'not placed'}. ${q2} ${touched?.guess ? guessV : 'not placed'}.`
          }
        >
          <defs>
            <Stripes id={stripes} />
          </defs>
          {/* question 1 (later: the crowd's title) */}
          {!revealed && !title && (
            <Tag x={PAD} y={22} text="PLAIN SOCK" fill="var(--sun)" />
          )}
          <text className="t-label" x={PAD} y={50}>
            {title ??
              (revealed
                ? reveal.empty
                  ? 'No takes on this card yet'
                  : first
                    ? 'You set the first mark'
                    : `The socks are in · ${reveal.n}`
                : q1)}
          </text>
          {!revealed && touched?.take && (
            <text className="t-value" x={W - PAD} y={28} textAnchor="end">
              {takeV}
            </text>
          )}

          {/* ropes */}
          <Rail y={TOP} />
          {showLow && (!revealed || animate) && (
            <g
              className={revealed ? 'rope-out' : animate ? 'slide-in' : ''}
              style={revealed && !animate ? { opacity: 0 } : undefined}
            >
              {!revealed && (
                <Tag x={PAD} y={174} text="STRIPED SOCK" fill="var(--lav)" />
              )}
              <text className="t-label" x={PAD} y={200}>
                {q2}
              </text>
              {touched?.guess && (
                <text className="t-value" x={W - PAD} y={180} textAnchor="end">
                  {guessV}
                </text>
              )}
              <Rail y={LOW} />
            </g>
          )}

          {/* the crowd, then the middle */}
          {crowd && (
            <g aria-hidden="true">
              {crowd.glyphs.map((g) => (
                <g
                  key={g.key}
                  transform={`translate(${g.x} ${g.y}) scale(${CROWD_SCALE})`}
                >
                  <g
                    className={cls('arrive')}
                    style={{ ['--d' as string]: `${g.delay}ms` }}
                  >
                    <ShirtGlyph
                      kind="crowd"
                      shade={g.shade}
                      stripes={stripes}
                    />
                  </g>
                </g>
              ))}
              {crowd.overflow.map((o) => (
                <text
                  key={`o${o.x}`}
                  className={`t-small ${cls('fade-late')}`}
                  x={o.x}
                  y={o.y}
                  textAnchor="middle"
                  style={{ ['--d' as string]: '490ms' }}
                >
                  {o.count}
                </text>
              ))}
              {!reveal?.empty && (
                <g className={cls('rule-down')}>
                  <line
                    x1={medX}
                    x2={medX}
                    y1={82}
                    y2={H - 26}
                    stroke="var(--ink)"
                    strokeWidth={1.8}
                    strokeDasharray="4 4"
                    vectorEffect="non-scaling-stroke"
                  />
                </g>
              )}
              {!first && (
                <text
                  className={`t-small ${cls('fade-late')}`}
                  x={midLabelLeft ? medX - midOff : medX + midOff}
                  y={76}
                  textAnchor={midLabelLeft ? 'end' : 'start'}
                  style={{ ['--d' as string]: '480ms' }}
                >
                  middle
                </text>
              )}
              {/* the gap between your guess and the middle: the thing you are scored on */}
              {!first && away >= 6 && (
                <g
                  className={cls('fade-late')}
                  style={{ ['--d' as string]: '560ms' }}
                >
                  <line
                    x1={gx + (gx < medX ? 22 : -22)}
                    x2={medX}
                    y1={GHOST_Y + 18}
                    y2={GHOST_Y + 18}
                    stroke="var(--sun)"
                    strokeWidth={3}
                    strokeLinecap="round"
                    vectorEffect="non-scaling-stroke"
                  />
                </g>
              )}
              <text
                className={`t-small ${cls('fade-late')}`}
                x={gLabel.x}
                y={gLabel.y}
                textAnchor={gLabel.anchor}
                style={{ ['--d' as string]: '470ms' }}
              >
                your guess {guessV}
              </text>
            </g>
          )}

          {/* your two shirts, painted last so the crowd never covers them */}
          {take !== null && (
            <g
              className={`hang ${dragging === 'take' ? 'live' : ''}`}
              style={{ transform: `translate(${tx}px, ${ty}px)` }}
            >
              <g className={pressed ? 'press' : ''}>
                <g className={interactive && !touched?.take ? 'pulse' : ''}>
                  <g transform={`scale(${YOU_SCALE})`}>
                    <g className="tipper">
                      <ShirtGlyph
                        kind="you"
                        stripes={stripes}
                        faint={interactive && !touched?.take}
                      />
                    </g>
                  </g>
                </g>
              </g>
              {focus?.lane === 'take' && focus.kbd && interactive && ring(0, 0)}
            </g>
          )}
          {revealed && take !== null && (
            <g
              className={cls('fade-in')}
              style={{ ['--d' as string]: '100ms' }}
            >
              <rect
                x={tx - 20}
                y={ty - 32}
                width={40}
                height={20}
                fill="var(--sun)"
                stroke="var(--ink)"
                strokeWidth={2}
              />
              <text className="t-small" x={tx} y={ty - 16} textAnchor="middle">
                you
              </text>
            </g>
          )}
          {guess !== null && showLow && (
            <g
              className={
                revealed
                  ? animate
                    ? 'ghost-drop'
                    : ''
                  : `hang ${dragging === 'guess' ? 'live' : ''}`
              }
              style={{ transform: `translate(${gx}px, ${gy}px)` }}
            >
              <g className={pressed ? 'press' : ''}>
                <g className={interactive && !touched?.guess ? 'pulse' : ''}>
                  <g transform={`scale(${revealed ? 1 : YOU_SCALE})`}>
                    <g className="tipper">
                      <ShirtGlyph
                        kind="guess"
                        stripes={stripes}
                        faint={interactive && !touched?.guess}
                      />
                    </g>
                  </g>
                </g>
              </g>
              {focus?.lane === 'guess' &&
                focus.kbd &&
                interactive &&
                ring(0, 0)}
            </g>
          )}
        </svg>

        {interactive && (
          <>
            <input
              type="range"
              className="lane"
              min={0}
              max={100}
              step={1}
              value={takeV}
              style={laneStyle(TOP - 44, step >= 2 ? LOW - 52 : H - 8)}
              aria-label={`${q1} ${subject}, from ${left} (0) to ${right} (100)`}
              aria-valuetext={touched?.take ? `${takeV}` : 'not placed yet'}
              onChange={(e) => {
                if (!dragging) detentTick(Number(e.target.value) % 50 === 0);
                onTake?.(Number(e.target.value));
              }}
              {...lanePointer('take')}
            />
            {step >= 2 && (
              <input
                type="range"
                className="lane"
                min={0}
                max={100}
                step={1}
                value={guessV}
                style={laneStyle(LOW - 52, H - 8)}
                aria-label={`${q2} From ${left} (0) to ${right} (100)`}
                aria-valuetext={touched?.guess ? `${guessV}` : 'not placed yet'}
                onChange={(e) => {
                  if (!dragging) detentTick(Number(e.target.value) % 50 === 0);
                  onGuess?.(Number(e.target.value));
                }}
                {...lanePointer('guess')}
              />
            )}
          </>
        )}
      </div>
      <div className="ends" aria-hidden="true">
        {/* long end labels drop the 0/100 so each stays on one line at 390 px */}
        <span className="whitespace-nowrap">
          {left.length + right.length > 24 ? left : `0 · ${left}`}
        </span>
        <span className="whitespace-nowrap">
          {left.length + right.length > 24 ? right : `${right} · 100`}
        </span>
      </div>
    </div>
  );
};

/** A thumbnail line: the day's real crowd as tiny shirts and its dashed middle. No take, no guess. */
export const MiniLine = ({
  hist,
  median,
  n,
  colors,
  you,
}: {
  hist: number[];
  median: number;
  n: number;
  colors?: readonly string[] | undefined;
  you?: number | undefined;
}) => {
  const h = unpackHist(hist);
  const bins = new Array<number>(21).fill(0);
  h.forEach((c, v) => {
    if (c > 0) bins[Math.round(v / 5)]! += c;
  });
  if (you !== undefined && bins[Math.round(you / 5)]! > 0)
    bins[Math.round(you / 5)]! -= 1;
  const most = Math.max(1, ...bins);
  return (
    <svg viewBox="0 0 390 132" className="line-svg" aria-hidden="true">
      <rect width="390" height="132" fill="var(--sky)" />
      <Rail y={30} w={4} />
      {bins.map((c, b) => {
        if (c <= 0) return null;
        // never more shirts than real takes in a bin
        const k = Math.min(c, Math.max(1, Math.round((c / most) * 3)));
        const v = b * 5;
        return Array.from({ length: k }, (_, i) => (
          <g
            key={`${b}-${i}`}
            transform={`translate(${capX(xOf(v), 22)} ${ropeY(30, v) + i * 18}) scale(0.95)`}
          >
            <path
              d={SHIRT}
              fill={colors?.[i % 3] ?? `var(--crowd-${(i % 3) + 1})`}
              stroke="var(--ink)"
              strokeWidth={1.6}
              strokeLinejoin="round"
              vectorEffect="non-scaling-stroke"
            />
          </g>
        ));
      })}
      {you !== undefined && (
        <g
          transform={`translate(${capX(xOf(you), 22)} ${ropeY(30, you)}) scale(1.5)`}
        >
          <path
            d={SHIRT}
            fill="var(--sun)"
            stroke="var(--ink)"
            strokeWidth={1.8}
            strokeLinejoin="round"
            vectorEffect="non-scaling-stroke"
          />
        </g>
      )}
      {n > 0 && (
        <line
          x1={xOf(median)}
          x2={xOf(median)}
          y1={8}
          y2={128}
          stroke="var(--ink)"
          strokeWidth={2}
          strokeDasharray="5 5"
          vectorEffect="non-scaling-stroke"
        />
      )}
    </svg>
  );
};

/** The feed card's preview: an empty line with your two shirts waiting, and the card's two ends. Shows no crowd. */
export const EmptyLine = ({ left, right }: { left: string; right: string }) => (
  <div className="sky">
    <svg viewBox="0 0 390 70" className="line-svg" aria-hidden="true">
      <Rail y={14} />
      <g transform={`translate(160 14) scale(1.15)`}>
        <path
          d={SHIRT}
          fill="var(--sun)"
          stroke="var(--ink)"
          strokeWidth={2.4}
          strokeLinejoin="round"
          vectorEffect="non-scaling-stroke"
        />
      </g>
      <g transform={`translate(250 14) scale(1.15)`}>
        <path
          d={SHIRT}
          fill="var(--stripe)"
          stroke="var(--ink)"
          strokeWidth={2.4}
          strokeLinejoin="round"
          vectorEffect="non-scaling-stroke"
        />
        <path d="M-8 4H8V7.2H-8ZM-8 10.4H8V13.6H-8Z" fill="var(--ink)" />
      </g>
    </svg>
    <div className="ends !pt-0 !pb-2 !text-[13px]">
      <span>{left}</span>
      <span>{right}</span>
    </div>
  </div>
);
