import { useEffect, useMemo, useRef, useState, type PointerEvent as RPointerEvent } from 'react';
import { unpackHist, type Hist } from '../shared/game';
import { haptic, reducedMotion, tick } from './fx';
import { clock } from './lib';

// Geometry (SVG user units). Value 0 sits at the left end of the arc, 100 at the right.
export const CX = 200;
export const CY = 204;
export const R = 176;
const VIEW = '-8 4 416 222';

const rad = (v: number) => ((100 - v) * Math.PI) / 100;
export const polar = (v: number, r: number) => ({
  x: CX + r * Math.cos(rad(v)),
  y: CY - r * Math.sin(rad(v)),
});
const rot = (v: number) => -(100 - v) * 1.8;

const arcPath = (a: number, b: number, r: number) => {
  const [lo, hi] = a <= b ? [a, b] : [b, a];
  const p1 = polar(lo, r);
  const p2 = polar(hi, r);
  return `M ${p1.x.toFixed(2)} ${p1.y.toFixed(2)} A ${r} ${r} 0 0 1 ${p2.x.toFixed(2)} ${p2.y.toFixed(2)}`;
};

const hexPoints = (x: number, y: number, s: number) =>
  Array.from({ length: 6 }, (_, i) => {
    const a = (Math.PI / 3) * i + Math.PI / 6;
    return `${(x + s * Math.cos(a)).toFixed(2)},${(y + s * Math.sin(a)).toFixed(2)}`;
  }).join(' ');

// ---------- swarm layout ----------

export type Bee = { x: number; y: number; v: number; you: boolean; shade: number; delay: number; fx: number };

const MAX_BEES = 160;

/** Deterministic pseudo-random in [0,1) from an integer. */
const rand = (i: number) => {
  const s = Math.sin(i * 12.9898 + 78.233) * 43758.5453;
  return s - Math.floor(s);
};

export const layoutSwarm = (h: Hist, you: number | null, median: number, spread = 760) => {
  const n = h.reduce((a, b) => a + b, 0);
  const BEE_R = n <= 30 ? 5.6 : n <= 80 ? 4.9 : 4.3;
  const group = n > MAX_BEES ? Math.ceil(n / MAX_BEES) : 1;
  const values: number[] = [];
  let carry = 0;
  h.forEach((c, v) => {
    if (c <= 0) return;
    const exact = c / group + carry;
    let k = Math.floor(exact);
    carry = exact - k;
    if (k === 0 && c > 0 && v === you) k = 1;
    for (let j = 0; j < k; j++) values.push(v);
  });

  const placed: Bee[] = [];
  const r0 = R - 27;
  const step = BEE_R * 1.85;
  const fits = (x: number, y: number) => {
    for (const b of placed) {
      const dx = b.x - x;
      const dy = b.y - y;
      if (dx * dx + dy * dy < (BEE_R * 2.08) ** 2) return false;
    }
    return true;
  };
  let youMarked = false;
  values.forEach((v, i) => {
    let spot: { x: number; y: number } | null = null;
    for (let k = 0; k < 40 && !spot; k++) {
      const r = r0 - k * step;
      if (r < 36) break;
      for (const o of [0, 0.9, -0.9, 1.8, -1.8, 2.7, -2.7]) {
        const p = polar(Math.min(100, Math.max(0, v + o * (120 / r))), r);
        if (fits(p.x, p.y)) {
          spot = p;
          break;
        }
      }
    }
    if (!spot) return; // never happens below MAX_BEES; keep the swarm calm rather than overlapping
    const isYou = !youMarked && you !== null && v === you;
    if (isYou) youMarked = true;
    placed.push({ ...spot, v, you: isYou, shade: Math.floor(rand(i) * 3), delay: 0, fx: (rand(i + 99) - 0.5) * 50 });
  });
  // grow from the middle of the crowd outwards
  const order = [...placed].sort((a, b) => Math.abs(a.v - median) - Math.abs(b.v - median));
  order.forEach((b, i) => {
    b.delay = Math.round((i / Math.max(1, order.length - 1)) * spread);
  });
  // draw "you" last so it sits on top
  placed.sort((a, b) => Number(a.you) - Number(b.you));
  return { bees: placed, group, n, beeR: BEE_R };
};

// ---------- the gauge ----------

export type Needle = 'take' | 'guess';

export type RevealData = {
  hist: number[]; // packed
  median: number;
  /** Your own take, to highlight your bee. */
  take: number | null;
  guess: number | null;
  /** Show the guess→median trace and the median hex. */
  showMedian: boolean;
};

type Props = {
  take: number | null;
  guess: number | null;
  boss?: boolean;
  interactive?: boolean;
  /** Which needle the next drag grabs (first run teaches one at a time). */
  prefer?: Needle | null;
  onChange?: (which: Needle, v: number) => void;
  onRelease?: (which: Needle) => void;
  reveal?: RevealData | null;
  labels?: boolean;
  ghost?: Needle | null;
  /** Static needles (feed card): a one-time wobble on mount. */
  wobble?: boolean;
  ariaLabel?: string;
  leftLabel?: string;
  rightLabel?: string;
};

const SHADES = ['#f4a71c', '#ffc552', '#d98a0e'];

export const Gauge = ({
  take,
  guess,
  boss = false,
  interactive = false,
  prefer = null,
  onChange,
  onRelease,
  reveal = null,
  labels = false,
  ghost = null,
  wobble = false,
  ariaLabel,
  leftLabel = 'left',
  rightLabel = 'right',
}: Props) => {
  const svgRef = useRef<SVGSVGElement>(null);
  const [dragging, setDragging] = useState<Needle | null>(null);
  const lastTick = useRef<number>(-1);

  const swarm = useMemo(() => {
    if (!reveal) return null;
    return layoutSwarm(unpackHist(reveal.hist), reveal.take, reveal.median);
  }, [reveal]);

  const valueAt = (e: RPointerEvent<SVGSVGElement>): number | null => {
    const svg = svgRef.current;
    const m = svg?.getScreenCTM();
    if (!svg || !m) return null;
    const pt = new DOMPoint(e.clientX, e.clientY).matrixTransform(m.inverse());
    const dx = pt.x - CX;
    const dy = CY - pt.y;
    if (dy < 0) return dx < 0 ? 0 : 100;
    const ang = Math.atan2(dy, dx); // 0 (right) .. PI (left)
    return Math.round(Math.min(100, Math.max(0, 100 - (ang / Math.PI) * 100)));
  };

  const pick = (v: number): Needle => {
    if (prefer) return prefer;
    if (take === null) return 'take';
    if (guess === null) return 'guess';
    return Math.abs(v - take) <= Math.abs(v - guess) ? 'take' : 'guess';
  };

  const move = (which: Needle, v: number) => {
    const detent = Math.round(v / 5);
    if (detent !== lastTick.current) {
      lastTick.current = detent;
      haptic(4);
      tick();
    }
    onChange?.(which, v);
  };

  const down = (e: RPointerEvent<SVGSVGElement>) => {
    if (!interactive) return;
    const v = valueAt(e);
    if (v === null) return;
    const which = pick(v);
    e.currentTarget.setPointerCapture(e.pointerId);
    setDragging(which);
    lastTick.current = Math.round(v / 5);
    move(which, v);
  };
  const drag = (e: RPointerEvent<SVGSVGElement>) => {
    if (!dragging) return;
    const v = valueAt(e);
    if (v !== null) move(dragging, v);
  };
  const up = () => {
    if (!dragging) return;
    const which = dragging;
    setDragging(null);
    onRelease?.(which);
  };

  const rim = boss ? '#e2603a' : 'url(#hm-brass)';
  const traceR = R + 11;
  const showMedian = reveal?.showMedian ?? false;
  const medianPt = reveal ? polar(reveal.median, R) : null;
  const beeEnd = swarm ? Math.max(...swarm.bees.map((b) => b.delay), 0) + 300 : 0;
  const traceLen = reveal && reveal.guess !== null ? (traceR * Math.abs(reveal.guess - reveal.median) * Math.PI) / 100 : 0;

  return (
    <svg
      ref={svgRef}
      viewBox={VIEW}
      className={`gauge ${interactive ? 'interactive' : ''}`}
      role="img"
      aria-label={ariaLabel}
      onPointerDown={down}
      onPointerMove={drag}
      onPointerUp={up}
      onPointerCancel={up}
    >
      <defs>
        <linearGradient id="hm-brass" x1="0" x2="1" y1="0" y2="0">
          <stop offset="0" stopColor="#9a6a1c" />
          <stop offset="0.5" stopColor="#f2c063" />
          <stop offset="1" stopColor="#9a6a1c" />
        </linearGradient>
        <radialGradient id="hm-face" cx="0.5" cy="1" r="1">
          <stop offset="0" stopColor="#2d2318" />
          <stop offset="0.75" stopColor="#211a12" />
          <stop offset="1" stopColor="#19130d" />
        </radialGradient>
        <radialGradient id="hm-hub" cx="0.4" cy="0.35" r="0.8">
          <stop offset="0" stopColor="#ffe3a1" />
          <stop offset="0.5" stopColor="#c98d24" />
          <stop offset="1" stopColor="#6e4a12" />
        </radialGradient>
        <pattern id="hm-hex" width="17.32" height="30" patternUnits="userSpaceOnUse" patternTransform="scale(0.9)">
          <path
            d="M8.66 0 L17.32 5 L17.32 15 L8.66 20 L0 15 L0 5 Z M8.66 20 L8.66 30"
            fill="none"
            stroke="#f4a71c"
            strokeWidth="0.7"
          />
        </pattern>
        <clipPath id="hm-face-clip">
          <path d={`M ${CX - R} ${CY} A ${R} ${R} 0 0 1 ${CX + R} ${CY} Z`} />
        </clipPath>
      </defs>

      {/* face */}
      <path d={`M ${CX - R} ${CY} A ${R} ${R} 0 0 1 ${CX + R} ${CY} Z`} fill="url(#hm-face)" />
      <rect x={CX - R} y={CY - R} width={R * 2} height={R} fill="url(#hm-hex)" opacity="0.05" clipPath="url(#hm-face-clip)" />
      {/* rim */}
      <path d={arcPath(0, 100, R)} fill="none" stroke={rim} strokeWidth="5" strokeLinecap="round" />
      <path d={arcPath(0, 100, R + 4)} fill="none" stroke="#000" strokeOpacity="0.35" strokeWidth="1" />
      {/* ticks */}
      {Array.from({ length: 21 }, (_, i) => i * 5).map((v) => {
        const major = v % 25 === 0;
        const a = polar(v, R - 5);
        const b = polar(v, major ? R - 18 : R - 11);
        return (
          <line
            key={v}
            x1={a.x}
            y1={a.y}
            x2={b.x}
            y2={b.y}
            stroke={major ? '#f2c063' : '#8a7452'}
            strokeWidth={major ? 2.2 : 1.3}
            strokeLinecap="round"
          />
        );
      })}

      {/* swarm */}
      {swarm?.bees.map((b, i) => (
        <circle
          key={`${i}-${b.v}`}
          className="bee"
          cx={b.x}
          cy={b.y}
          r={b.you ? swarm.beeR + 1.2 : swarm.beeR}
          fill={b.you ? '#ffd36b' : SHADES[b.shade]}
          stroke={b.you ? '#f5e8cf' : '#16120d'}
          strokeWidth={b.you ? 2 : 0.8}
          style={{ ['--d' as string]: `${b.delay}ms`, ['--fx' as string]: `${b.fx}px` }}
        />
      ))}

      {/* guess → median trace and the hive median */}
      {reveal && showMedian && reveal.guess !== null && medianPt && (
        <path
          d={arcPath(reveal.guess, reveal.median, traceR)}
          fill="none"
          stroke="#8fd0c3"
          strokeWidth="3"
          strokeLinecap="round"
          className="trace"
          style={{ ['--len' as string]: `${traceLen + 1}`, ['--d' as string]: `${beeEnd + 250}ms` }}
        />
      )}
      {reveal && showMedian && medianPt && (
        <g>
          <polygon
            points={hexPoints(medianPt.x, medianPt.y, 15)}
            fill="none"
            stroke="#ffd36b"
            strokeWidth="2"
            className="ring"
            style={{ ['--d' as string]: `${beeEnd}ms` }}
          />
          <polygon
            points={hexPoints(medianPt.x, medianPt.y, 10.5)}
            fill="#ffd36b"
            stroke="#16120d"
            strokeWidth="2"
            className="pop-in"
            style={{ ['--d' as string]: `${beeEnd}ms` }}
          />
        </g>
      )}

      {/* needles: your take (honey), with the thin hive guess (pollen) on top */}
      {take !== null && (
        <g
          className={`needle ${dragging === 'take' ? 'dragging' : ''} ${wobble ? 'wobble' : ''}`}
          style={{
            transform: `rotate(${rot(take)}deg)`,
            transformOrigin: `${CX}px ${CY}px`,
            ['--rot' as string]: `${rot(take)}deg`,
          }}
        >
          <polygon
            points={`${CX - 24},${CY} ${CX},${CY - 6.5} ${CX + R - 34},${CY - 1.2} ${CX + R - 30},${CY} ${CX + R - 34},${CY + 1.2} ${CX},${CY + 6.5}`}
            fill="#f4a71c"
            stroke="#5c3b06"
            strokeWidth="1"
          />
        </g>
      )}
      {guess !== null && (
        <g
          className={`needle ${dragging === 'guess' ? 'dragging' : ''}`}
          style={{ transform: `rotate(${rot(guess)}deg)`, transformOrigin: `${CX}px ${CY}px` }}
        >
          <line x1={CX - 14} y1={CY} x2={CX + R - 40} y2={CY} stroke="#8fd0c3" strokeWidth="3" strokeLinecap="round" />
          <polygon points={hexPoints(CX + R - 31, CY, 8.5)} fill="#16120d" stroke="#8fd0c3" strokeWidth="2.6" />
        </g>
      )}
      {/* hub */}
      <circle cx={CX} cy={CY} r="15" fill="url(#hm-hub)" stroke="#3b2808" strokeWidth="1.5" />
      <circle cx={CX - 4} cy={CY - 5} r="3.5" fill="#fff3d0" opacity="0.55" />

      {labels && take !== null && <NeedleLabel v={take} text="you" color="#f4a71c" r={R - 62} />}
      {labels && guess !== null && (
        <NeedleLabel v={guess} text="hive" color="#8fd0c3" r={take !== null && Math.abs(take - guess) < 12 ? R - 104 : R - 70} />
      )}

      {interactive && ghost && <GhostHand key={ghost} which={ghost} from={ghost === 'take' ? 50 : (take ?? 50)} />}

      {/* invisible end labels for screen readers */}
      <title>{`${leftLabel} to ${rightLabel}`}</title>
    </svg>
  );
};

const NeedleLabel = ({ v, text, color, r }: { v: number; text: string; color: string; r: number }) => {
  const p = polar(v, r);
  return (
    <g className="needle-label" style={{ transform: `translate(${p.x}px, ${p.y - 16}px)` }} pointerEvents="none">
      <rect x="-19" y="-10" width="38" height="19" rx="9.5" fill="#16120d" stroke={color} strokeWidth="1.5" />
      <text x="0" y="4" textAnchor="middle" fontSize="11" fontWeight="700" fill={color} fontFamily="Atkinson, sans-serif">
        {text}
      </text>
    </g>
  );
};

/** A soft fingertip that drags along the arc once, to teach the gesture. */
const GhostHand = ({ which, from }: { which: Needle; from: number }) => {
  const [v, setV] = useState<number | null>(null);
  useEffect(() => {
    if (reducedMotion()) return;
    const start = clock();
    const to = which === 'take' ? Math.min(92, from + 22) : Math.max(8, from - 26);
    let raf = 0;
    const frame = () => {
      const t = (clock() - start) / 1700;
      if (t >= 1.15) {
        setV(null);
        return;
      }
      // there and back with an ease
      const k = t < 0.15 ? 0 : t > 1 ? 1 : (t - 0.15) / 0.85;
      const e = Math.sin(k * Math.PI);
      setV(from + (to - from) * e);
      raf = requestAnimationFrame(frame);
    };
    const timer = window.setTimeout(() => {
      raf = requestAnimationFrame(frame);
    }, 500);
    return () => {
      window.clearTimeout(timer);
      cancelAnimationFrame(raf);
    };
  }, [which, from]);
  if (v === null) return null;
  const p = polar(v, R - 58);
  return (
    <g pointerEvents="none" opacity="0.85">
      <circle cx={p.x} cy={p.y} r="17" fill="#f5e8cf" opacity="0.18" />
      <circle cx={p.x} cy={p.y} r="9" fill="#f5e8cf" opacity="0.55" />
    </g>
  );
};

/** Small static gauge for the result row and Yesterday. */
export const MiniGauge = ({
  hist,
  median,
  guess,
  take,
  boss,
}: {
  hist?: number[] | undefined;
  median: number;
  guess: number | null;
  take: number | null;
  boss?: boolean | undefined;
}) => (
  <Gauge
    take={take}
    guess={guess}
    boss={boss ?? false}
    reveal={hist ? { hist, median, take, guess, showMedian: true } : null}
  />
);
