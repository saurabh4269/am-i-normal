// Sound and haptics. Synthesised in the browser (no audio files) by the shared senses engine
// (copied from shared/senses/: senses.ts + presets/aminormal.ts). Silent until the player's first tap;
// after that sound is on by default, with the masthead mute button (remembered).
import {
  haptic as senseHaptic,
  isMuted,
  reducedMotion as rm,
  setMuted,
  tone,
} from './senses';
import {
  clothFlutter,
  countTick,
  crowdDrop,
  detentTick,
  medianThunk,
  pegSnap,
  ropeCreak,
  stamp,
  wind,
} from './senses-aminormal';

export {
  clothFlutter,
  countTick,
  crowdDrop,
  detentTick,
  medianThunk,
  pegSnap,
  ropeCreak,
  stamp,
  wind,
};

export const haptic = (pattern: number | number[]) => senseHaptic(pattern);
export const soundOn = () => !isMuted();
export const setSound = (on: boolean) => setMuted(!on);
export const reducedMotion = rm;

/** The pegs go in. */
export const clunk = () => pegSnap();

/** Close to the middle: two soft bells. */
export const chime = () => {
  tone(784, 'sine', { duration: 0.6, level: 0.12 });
  tone(1175, 'sine', { duration: 0.6, level: 0.12, delay: 0.11 });
};

/** The reveal's soundtrack: a low wind under the line while the socks land. */
export const revealWind = () => {
  wind.start();
  window.setTimeout(() => wind.stop(), 3400);
};
