import {
  clamp,
  haptic,
  noiseBurst,
  onHidden,
  pitchFor,
  pluck,
  sustained,
  tone,
  type Voice,
} from './senses';

let fabric: Voice | undefined;
// Speed is in CSS pixels per millisecond. The short tail also covers missing pointermove events.
function flutter(speed: number) {
  const s = clamp(speed / 1.8, 0, 1);
  if (s > 0 && !fabric?.active)
    fabric = sustained('noise', 0, {
      filter: 'bandpass',
      cutoff: 730,
      q: 0.75,
      level: 0,
      driftHz: 9,
      driftDepth: 220,
    });
  fabric?.update(0.48 * s, 620 + 1750 * s, 0.075);
}
export const clothFlutter = Object.assign(flutter, {
  start: (speed = 0) => flutter(speed),
  update: flutter,
  stop() {
    fabric?.stop();
    fabric = undefined;
  },
});
export function ropeCreak() {
  noiseBurst({
    filter: 'bandpass',
    cutoff: 750,
    endCutoff: 410,
    q: 5,
    duration: 0.19,
    attack: 0.024,
    level: 0.42,
  });
  tone(223, 'sawtooth', {
    endFreq: 161,
    cutoff: 710,
    endCutoff: 320,
    duration: 0.16,
    attack: 0.027,
    level: 0.085,
  });
}
export function detentTick(isMajor = false) {
  haptic(isMajor ? 9 : 4);
  noiseBurst({
    filter: 'bandpass',
    cutoff: isMajor ? 1830 : 2390,
    duration: 0.034,
    level: isMajor ? 0.42 : 0.25,
  });
  tone(isMajor ? 410 : 530, 'triangle', {
    endFreq: 240,
    duration: isMajor ? 0.105 : 0.055,
    level: isMajor ? 0.24 : 0.14,
  });
}
export function pegSnap() {
  haptic(12);
  noiseBurst({ cutoff: 3650, endCutoff: 740, level: 0.63, duration: 0.055 });
  tone(510, 'triangle', {
    endFreq: 180,
    duration: 0.079,
    level: 0.28,
    delay: 0.009,
  });
  noiseBurst({ cutoff: 1450, duration: 0.045, delay: 0.03, level: 0.3 });
}
export function crowdDrop(position0to100: number, isYou = false) {
  const pan = clamp(position0to100, 0, 100) / 100;
  const f = pitchFor(position0to100);
  pluck(f, pan);
  if (isYou) {
    tone(f * 3, 'sine', { duration: 1.0, level: 0.22, pan });
    tone(f * 7.03, 'sine', { duration: 0.38, level: 0.09, pan });
  }
}
// progress 0..1 lifts the tick slightly as the number counts up toward the median.
export function countTick(progress = 0) {
  const p = clamp(progress, 0, 1);
  noiseBurst({
    filter: 'bandpass',
    cutoff: 1600 + 900 * p,
    q: 1.5,
    duration: 0.038,
    level: 0.2 + 0.06 * p,
  });
}
export function medianThunk() {
  tone(173, 'sine', { endFreq: 67, level: 0.47, duration: 0.29 });
  noiseBurst({ cutoff: 940, duration: 0.092, level: 0.43 });
}
export function stamp() {
  haptic(18);
  tone(118, 'triangle', {
    endFreq: 54,
    cutoff: 520,
    duration: 0.18,
    level: 0.48,
  });
  noiseBurst({ cutoff: 2350, endCutoff: 430, duration: 0.11, level: 0.68 });
  noiseBurst({
    filter: 'bandpass',
    cutoff: 1120,
    delay: 0.07,
    duration: 0.08,
    level: 0.18,
  });
}
let air: Voice | undefined;
export const wind = {
  start() {
    if (!air?.active)
      air = sustained('noise', 0, {
        filter: 'bandpass',
        cutoff: 660,
        q: 0.65,
        level: 0.095,
        driftHz: 0.16,
        driftDepth: 260,
      });
  },
  stop() {
    air?.stop();
    air = undefined;
  },
};
onHidden(() => {
  wind.stop();
  clothFlutter.stop();
});
