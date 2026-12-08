import { useId, useRef, useState, type KeyboardEvent, type PointerEvent as RPointerEvent } from 'react';
import { unpackHist } from '../shared/game';

// ---------- geometry (SVG user units; the sky is 390 wide, values map linearly 0..100) ----------

export const W = 390;
export const H = 248;
const PAD = 20;
const SPAN = 350;
export const TOP = 66; // top rope: your take, later everyone's
export const LOW = 166; // bottom rope: your crowd guess
const GHOST_Y = 192; // reveal: lane for the striped guess shirt, under the crowd

export const xOf = (v: number) => PAD + (SPAN * v) / 100;
/** The rope is a quadratic Bézier sagging 15 units mid-span; this is its exact height at value v. */
export const ropeY = (base: number, v: number) => {
  const t = v / 100;
  return base + 60 * t * (1 - t);
};
const ropePath = (base: number) => `M ${PAD} ${base} Q ${W / 2} ${base + 30} ${W - PAD} ${base}`;
/** Paint a glyph inside the sky at the extremes; the value underneath is unchanged. */
const capX = (x: number, half: number) => Math.min(W - half - 1, Math.max(half + 1, x));

// One 38 × 34 shirt, hung from its collar at (0, 0).
const SHIRT =
  'M-6 0Q0 4.6 6 0L13 2.2 19 9.6 14.4 13.6 12 11.2 12 32.4Q0 34.2-12 32.4L-12 11.2-14.4 13.6-19 9.6-13 2.2Z';

export type ShirtKind = 'you' | 'guess' | 'crowd' | 'boss';

const fillFor = (kind: ShirtKind, shade: number, stripes: string) =>
  kind === 'you' || kind === 'boss'
    ? 'var(--sun)'
    : kind === 'guess'
      ? `url(#${stripes})`
      : (['var(--crowd-1)', 'var(--crowd-2)', 'var(--crowd-3)'][shade % 3] as string);

const ShirtGlyph = ({ kind, shade = 0, stripes, faint = false }: { kind: ShirtKind; shade?: number; stripes: string; faint?: boolean }) => (
  <g opacity={faint ? 0.55 : 1}>
    <path
      d={SHIRT}
      fill={fillFor(kind, shade, stripes)}
      stroke="var(--ink)"
      strokeWidth={kind === 'crowd' ? 1.1 : 1.5}
      strokeLinejoin="round"
      vectorEffect="non-scaling-stroke"
      strokeDasharray={faint ? '3 2.5' : undefined}
    />
    <rect x={-1.7} y={-5.5} width={3.4} height={8.5} rx={0.9} fill="var(--wood)" />
  </g>
);

const Stripes = ({ id }: { id: string }) => (
  <pattern id={id} patternUnits="userSpaceOnUse" width="8" height="6.4">
    <rect width="8" height="6.4" fill="var(--stripe)" />
    <rect y="3.6" width="8" height="2.8" fill="var(--stripe-ink)" />
  </pattern>
);

/** A small standalone shirt for score strips and lists. */
export const ShirtIcon = ({ kind, size = 34, shade = 0 }: { kind: ShirtKind; size?: number; shade?: number }) => {
  const stripes = `st${useId().replace(/:/g, '')}`;
  return (
    <svg width={size} height={(size * 42) / 42} viewBox="-21 -8 42 42" aria-hidden="true">
      <defs>
        <Stripes id={stripes} />
      </defs>
      <ShirtGlyph kind={kind} shade={shade} stripes={stripes} />
    </svg>
  );
};

// ---------- crowd layout ----------

type Glyph = { x: number; y: number; shade: number; delay: number; key: string };
type Overflow = { x: number; y: number; count: number };

const MAX_GLYPHS = 120;
const BIN = 5; // display bins of 5 points; the median is drawn at its exact value
const ROWS = 6;
const CROWD_SCALE = 0.56;
// shrinking gaps between the eight arrival groups: reads as one wave, not a metronome
const GROUP_DELAY = [0, 26, 50, 72, 92, 110, 126, 140];

/**
 * Everyone else's shirts. Your own take is drawn separately (the orange shirt), so one
 * observation is removed from your bucket here. Shirts stack downward from the rope so a
 * crowded bucket reads as weight on the line.
 */
export const layoutCrowd = (packed: number[], take: number | null, includesYou: boolean) => {
  const h = unpackHist(packed);
  if (includesYou && take !== null && (h[take] ?? 0) > 0) h[take] = (h[take] ?? 0) - 1;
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
    const order = exact.map((e, i) => ({ i, r: e - Math.floor(e) })).sort((a, b) => b.r - a.r);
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
      glyphs.push({ x: capX(xOf(v) + dx, 11.5), y: ropeY(TOP, v) + row * 12.5, shade: (b * 7 + i) % 3, delay: 0, key: `${b}-${i}` });
    }
    if (shown < k || (aggregated && bins[b]! > shown)) {
      overflow.push({ x: capX(xOf(v), 12), y: ropeY(TOP, v) + Math.ceil(shown / cols) * 12.5 + 16, count: bins[b]! });
    }
  });
  // arrival order: outward from your shirt, in eight groups
  const from = take === null ? W / 2 : xOf(take);
  const sorted = glyphs.slice().sort((a, b) => Math.abs(a.x - from) - Math.abs(b.x - from));
  const per = Math.max(1, Math.ceil(sorted.length / GROUP_DELAY.length));
  sorted.forEach((g, i) => {
    g.delay = 100 + GROUP_DELAY[Math.min(GROUP_DELAY.length - 1, Math.floor(i / per))]!;
  });
  return { glyphs, overflow, aggregated, others: total };
};

/** Last input modality, for showing the focus ring on keyboard use only. */
let lastInputKbd = false;

export const fmtMedian = (m: number) => (Number.isInteger(m) ? String(m) : m.toFixed(1));

// ---------- the line ----------

export type LineReveal = { hist: number[]; median: number; n: number; includesYou: boolean };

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
};

export const Line = ({ take, guess, phase, reveal = null, touched, onTake, onGuess, animate = true, title, left, right, subject }: Props) => {
  const uid = useId().replace(/:/g, '');
  const stripes = `stripes${uid}`;
  const wrap = useRef<HTMLDivElement>(null);
  const [dragging, setDragging] = useState<'take' | 'guess' | null>(null);
  const [focus, setFocus] = useState<{ lane: 'take' | 'guess'; kbd: boolean } | null>(null);

  const revealed = phase === 'revealed' && reveal !== null;
  const interactive = phase === 'set' && Boolean(onTake && onGuess);
  const crowd = revealed ? layoutCrowd(reveal.hist, take, reveal.includesYou) : null;
  const first = revealed && reveal.n <= 1;
  const cls = (base: string) => (animate ? base : '');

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
      el.setPointerCapture(e.pointerId);
      setDragging(which);
      (which === 'take' ? onTake : onGuess)?.(valueAt(el, e.clientX));
    },
    onPointerMove: (e: RPointerEvent<HTMLInputElement>) => {
      if (dragging !== which) return;
      (which === 'take' ? onTake : onGuess)?.(valueAt(e.currentTarget, e.clientX));
    },
    onPointerUp: () => setDragging(null),
    onPointerCancel: () => setDragging(null),
    onKeyDown: (_e: KeyboardEvent<HTMLInputElement>) => {
      lastInputKbd = true;
      setFocus({ lane: which, kbd: true });
    },
    onFocus: () => setFocus({ lane: which, kbd: lastInputKbd }),
    onBlur: () => setFocus(null),
  });
  const laneStyle = (center: number) => ({
    left: `calc(${(PAD / W) * 100}% - 24px)`,
    width: `calc(${(SPAN / W) * 100}% + 48px)`,
    top: `${((center - 26) / H) * 100}%`,
    height: `${(52 / H) * 100}%`,
  });

  const takeV = take ?? 50;
  const guessV = guess ?? 50;
  const tx = capX(xOf(takeV), 20);
  const ty = ropeY(TOP, takeV);
  // in play the striped shirt rides the lower rope; on reveal it moves onto the median rule
  const gx = revealed ? capX(xOf(reveal.median), 17) : capX(xOf(guessV), 20);
  const gy = revealed ? GHOST_Y : ropeY(LOW, guessV);
  const pressed = phase === 'locking';
  const ring = (x: number, y: number) => (
    <rect x={x - 26} y={y - 10} width={52} height={48} rx={6} fill="none" stroke="var(--sun)" strokeWidth={2.5} vectorEffect="non-scaling-stroke" />
  );

  const medX = revealed ? xOf(reveal.median) : 0;
  const guessX = xOf(guessV);
  // "guess 60" sits on the side of its tick away from the middle; below the tick if there's no room
  const near = Math.abs(guessX - medX) <= 14;
  const toLeft = near ? medX > 90 : guessX <= medX;
  const lx = toLeft ? (near ? medX - 20 : guessX - 6) : near ? medX + 20 : guessX + 6;
  const gLabel: { x: number; y: number; anchor: 'start' | 'end' | 'middle' } =
    (toLeft ? lx > 64 : lx < W - 64)
      ? { x: lx, y: GHOST_Y + 19, anchor: toLeft ? 'end' : 'start' }
      : { x: Math.min(W - 40, Math.max(40, guessX)), y: GHOST_Y + 44, anchor: 'middle' };
  // "middle" goes right of the rule unless the edge or your "you" peg is there
  const pillGap = Math.abs(tx - medX);
  const midLabelLeft = revealed && (medX > W - 70 || (tx >= medX && pillGap < 80 && medX > 70));
  // keep the label clear of the "you" pill (about 18 units either side of your peg)
  const midOff = pillGap < 26 ? 26 - pillGap + 7 : 7;

  return (
    <div className="sky" ref={wrap}>
      <div className="relative">
        <svg
          className="line-svg"
          viewBox={`0 0 ${W} ${H}`}
          role="img"
          aria-label={
            revealed
              ? `${subject}. ${first ? 'You are the first take.' : `${reveal.n} takes.`} Crowd middle ${fmtMedian(reveal.median)}. Your take ${takeV}, your guess ${guessV}.`
              : `${subject}. Your take ${touched?.take ? takeV : 'not placed'}. Crowd guess ${touched?.guess ? guessV : 'not placed'}.`
          }
        >
          <defs>
            <Stripes id={stripes} />
          </defs>

          {/* labels */}
          <text className="t-label" x={PAD} y={32}>
            {title ?? (revealed ? (first ? 'You set the middle' : 'Everyone’s takes') : 'Your take')}
          </text>
          {!revealed && (
            <text className="t-value" x={W - PAD} y={33} textAnchor="end">
              {touched?.take ? takeV : '–'}
            </text>
          )}

          {/* ropes */}
          <path d={ropePath(TOP)} fill="none" stroke="var(--rope)" strokeWidth={2.4} strokeLinecap="round" />
          {(!revealed || animate) && (
            <g className={revealed ? 'rope-out' : ''} style={revealed && !animate ? { opacity: 0 } : undefined}>
              <text className="t-label" x={PAD} y={134}>
                Crowd guess
              </text>
              <text className="t-value" x={W - PAD} y={135} textAnchor="end">
                {touched?.guess ? guessV : '–'}
              </text>
              <path d={ropePath(LOW)} fill="none" stroke="var(--rope)" strokeWidth={2.4} strokeLinecap="round" />
            </g>
          )}

          {/* the crowd, then the middle */}
          {crowd && (
            <g aria-hidden="true">
              {crowd.glyphs.map((g) => (
                <g key={g.key} transform={`translate(${g.x} ${g.y}) scale(${CROWD_SCALE})`}>
                  <g className={cls('arrive')} style={{ ['--d' as string]: `${g.delay}ms` }}>
                    <ShirtGlyph kind="crowd" shade={g.shade} stripes={stripes} />
                  </g>
                </g>
              ))}
              {crowd.overflow.map((o) => (
                <text key={`o${o.x}`} className={`t-small ${cls('fade-late')}`} x={o.x} y={o.y} textAnchor="middle" style={{ ['--d' as string]: '490ms' }}>
                  {o.count}
                </text>
              ))}
              <g className={cls('rule-down')}>
                <line x1={medX} x2={medX} y1={56} y2={H - 4} stroke="var(--ink)" strokeWidth={1.6} strokeDasharray="4 4" vectorEffect="non-scaling-stroke" />
              </g>
              {!first && <text
                className={`t-small ${cls('fade-late')}`}
                x={midLabelLeft ? medX - midOff : medX + midOff}
                y={50}
                textAnchor={midLabelLeft ? 'end' : 'start'}
                style={{ ['--d' as string]: '480ms' }}
              >
                middle
              </text>}
              {/* the exact tick of your guess, with a leader to the striped shirt on the middle */}
              <g className={cls('fade-late')} style={{ ['--d' as string]: '470ms' }}>
                <line x1={guessX} x2={guessX} y1={GHOST_Y + 2} y2={GHOST_Y + 26} stroke="var(--ink)" strokeWidth={2} vectorEffect="non-scaling-stroke" />
                {Math.abs(guessX - medX) > 14 && (
                  <line
                    x1={guessX}
                    x2={medX + (guessX < medX ? -13 : 13)}
                    y1={GHOST_Y + 14}
                    y2={GHOST_Y + 14}
                    stroke="var(--ink)"
                    strokeWidth={1.4}
                    strokeDasharray="3 3"
                    vectorEffect="non-scaling-stroke"
                  />
                )}
                <text className="t-small" x={gLabel.x} y={gLabel.y} textAnchor={gLabel.anchor}>
                  guess {guessV}
                </text>
              </g>
            </g>
          )}

          {/* your two shirts, painted last so the crowd never covers them */}
          {take !== null && (
            <g className={`hang ${dragging === 'take' ? 'live' : ''}`} style={{ transform: `translate(${tx}px, ${ty}px)` }}>
              <g className={pressed ? 'press' : ''}>
                <g transform={revealed ? 'scale(1.12)' : undefined}>
                  <ShirtGlyph kind="you" stripes={stripes} faint={interactive && !touched?.take} />
                </g>
              </g>
              {focus?.lane === 'take' && focus.kbd && interactive && ring(0, 0)}
            </g>
          )}
          {revealed && take !== null && (
            <g className={cls('fade-in')} style={{ ['--d' as string]: '100ms' }}>
              <rect x={tx - 18} y={ty - 31} width={36} height={20} rx={10} fill="var(--paper)" stroke="var(--ink)" strokeWidth={1.2} vectorEffect="non-scaling-stroke" />
              <text className="t-small" x={tx} y={ty - 17} textAnchor="middle">
                you
              </text>
            </g>
          )}
          {guess !== null && (
            <g
              className={revealed ? (animate ? 'ghost-slide' : '') : `hang ${dragging === 'guess' ? 'live' : ''}`}
              style={{ transform: `translate(${gx}px, ${gy}px)` }}
            >
              <g className={pressed ? 'press' : ''}>
                <g transform={revealed ? 'scale(0.86)' : undefined}>
                  <ShirtGlyph kind="guess" stripes={stripes} faint={interactive && !touched?.guess} />
                </g>
              </g>
              {focus?.lane === 'guess' && focus.kbd && interactive && ring(0, 0)}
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
              style={laneStyle(TOP + 26)}
              aria-label={`Your take on ${subject}, from ${left} (0) to ${right} (100)`}
              aria-valuetext={touched?.take ? `${takeV}` : 'not placed yet'}
              onChange={(e) => onTake?.(Number(e.target.value))}
              {...lanePointer('take')}
            />
            <input
              type="range"
              className="lane"
              min={0}
              max={100}
              step={1}
              value={guessV}
              style={laneStyle(LOW + 26)}
              aria-label={`Your guess of the crowd’s middle, from ${left} (0) to ${right} (100)`}
              aria-valuetext={touched?.guess ? `${guessV}` : 'not placed yet'}
              onChange={(e) => onGuess?.(Number(e.target.value))}
              {...lanePointer('guess')}
            />
          </>
        )}
      </div>
      <div className="ends" aria-hidden="true">
        <span>{left}</span>
        <span>{right}</span>
      </div>
    </div>
  );
};

/** A thumbnail line: the day's real crowd as tiny shirts and its dashed middle. No take, no guess. */
export const MiniLine = ({ hist, median, n, colors, you }: { hist: number[]; median: number; n: number; colors?: readonly string[] | undefined; you?: number | undefined }) => {
  const h = unpackHist(hist);
  const bins = new Array<number>(21).fill(0);
  h.forEach((c, v) => {
    if (c > 0) bins[Math.round(v / 5)]! += c;
  });
  if (you !== undefined && bins[Math.round(you / 5)]! > 0) bins[Math.round(you / 5)]! -= 1;
  const most = Math.max(1, ...bins);
  return (
    <svg viewBox="0 0 390 132" className="line-svg" aria-hidden="true">
      <rect width="390" height="132" fill="var(--sky)" />
      <path d={ropePath(30)} fill="none" stroke="var(--rope)" strokeWidth={4} strokeLinecap="round" />
      {bins.map((c, b) => {
        if (c <= 0) return null;
        // never more shirts than real takes in a bin
        const k = Math.min(c, Math.max(1, Math.round((c / most) * 3)));
        const v = b * 5;
        return Array.from({ length: k }, (_, i) => (
          <g key={`${b}-${i}`} transform={`translate(${capX(xOf(v), 22)} ${ropeY(30, v) + i * 22}) scale(1.1)`}>
            <path d={SHIRT} fill={colors?.[i % 3] ?? `var(--crowd-${(i % 3) + 1})`} stroke="var(--ink)" strokeWidth={1.6} strokeLinejoin="round" vectorEffect="non-scaling-stroke" />
          </g>
        ));
      })}
      {you !== undefined && (
        <g transform={`translate(${capX(xOf(you), 22)} ${ropeY(30, you)}) scale(1.5)`}>
          <path d={SHIRT} fill="var(--sun)" stroke="var(--ink)" strokeWidth={1.8} strokeLinejoin="round" vectorEffect="non-scaling-stroke" />
        </g>
      )}
      {n > 0 && <line x1={xOf(median)} x2={xOf(median)} y1={8} y2={128} stroke="var(--ink)" strokeWidth={2} strokeDasharray="5 5" vectorEffect="non-scaling-stroke" />}
    </svg>
  );
};

/** The feed card's preview: an empty line with your two shirts waiting, and the card's two ends. Shows no crowd. */
export const EmptyLine = ({ left, right }: { left: string; right: string }) => (
  <div className="sky">
    <svg viewBox="0 0 390 74" className="line-svg" aria-hidden="true">
      <path d={`M ${PAD} 18 Q ${W / 2} 44 ${W - PAD} 18`} fill="none" stroke="var(--rope)" strokeWidth={2.5} strokeLinecap="round" />
      <g transform={`translate(150 ${18 + 24 * 0.75}) scale(1.05)`}>
        <path d={SHIRT} fill="var(--sun)" stroke="var(--ink)" strokeWidth={1.6} strokeDasharray="3 3" strokeLinejoin="round" opacity={0.6} vectorEffect="non-scaling-stroke" />
      </g>
      <g transform={`translate(240 ${18 + 24 * 0.75}) scale(1.05)`}>
        <path d={SHIRT} fill="var(--stripe)" stroke="var(--stripe-ink)" strokeWidth={1.6} strokeDasharray="3 3" strokeLinejoin="round" opacity={0.75} vectorEffect="non-scaling-stroke" />
      </g>
    </svg>
    <div className="ends !pt-0 !pb-2 !text-[13px]">
      <span>{left}</span>
      <span>{right}</span>
    </div>
  </div>
);
