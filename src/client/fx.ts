// Haptics and synthesised sound. Sound is OFF by default; no audio files are shipped.
import { storage } from './lib';

export const haptic = (pattern: number | number[]) => {
  try {
    if ('vibrate' in navigator) navigator.vibrate(pattern);
  } catch {
    // unsupported: silently ignore
  }
};

const SOUND_KEY = 'hivemind:sound';
let enabled = storage.get(SOUND_KEY) === '1';
let ctx: AudioContext | null = null;

export const soundOn = () => enabled;

export const setSound = (on: boolean) => {
  enabled = on;
  storage.set(SOUND_KEY, on ? '1' : '0');
  if (on) audio();
};

const audio = (): AudioContext | null => {
  if (!enabled) return null;
  try {
    if (!ctx) {
      const AC = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AC) return null;
      ctx = new AC();
    }
    if (ctx.state === 'suspended') void ctx.resume();
    return ctx;
  } catch {
    return null;
  }
};

/** A tiny wooden tick, for needle detents. */
export const tick = () => {
  const a = audio();
  if (!a) return;
  const t = a.currentTime;
  const o = a.createOscillator();
  const g = a.createGain();
  o.type = 'triangle';
  o.frequency.setValueAtTime(1800, t);
  o.frequency.exponentialRampToValueAtTime(900, t + 0.03);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(0.06, t + 0.004);
  g.gain.exponentialRampToValueAtTime(0.0001, t + 0.05);
  o.connect(g).connect(a.destination);
  o.start(t);
  o.stop(t + 0.06);
};

/** Brass "clunk" on lock-in. */
export const clunk = () => {
  const a = audio();
  if (!a) return;
  const t = a.currentTime;
  const o = a.createOscillator();
  const g = a.createGain();
  o.type = 'sine';
  o.frequency.setValueAtTime(220, t);
  o.frequency.exponentialRampToValueAtTime(90, t + 0.12);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(0.25, t + 0.005);
  g.gain.exponentialRampToValueAtTime(0.0001, t + 0.18);
  o.connect(g).connect(a.destination);
  o.start(t);
  o.stop(t + 0.2);
};

/** The hive: two detuned low sines with a slow tremolo, swelling as the bees land. */
export const hum = (seconds = 1.1) => {
  const a = audio();
  if (!a) return;
  const t = a.currentTime;
  const out = a.createGain();
  out.gain.setValueAtTime(0.0001, t);
  out.gain.exponentialRampToValueAtTime(0.09, t + seconds * 0.6);
  out.gain.exponentialRampToValueAtTime(0.0001, t + seconds);
  const trem = a.createOscillator();
  const tremGain = a.createGain();
  trem.frequency.value = 23;
  tremGain.gain.value = 0.04;
  trem.connect(tremGain).connect(out.gain);
  [174, 177.5, 348].forEach((f, i) => {
    const o = a.createOscillator();
    o.type = i === 2 ? 'triangle' : 'sawtooth';
    o.frequency.value = f;
    const g = a.createGain();
    g.gain.value = i === 2 ? 0.25 : 0.18;
    const lp = a.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 700;
    o.connect(g).connect(lp).connect(out);
    o.start(t);
    o.stop(t + seconds + 0.05);
  });
  out.connect(a.destination);
  trem.start(t);
  trem.stop(t + seconds + 0.05);
};

/** Two-note chime for a great read. */
export const chime = () => {
  const a = audio();
  if (!a) return;
  const t = a.currentTime;
  [784, 1175].forEach((f, i) => {
    const o = a.createOscillator();
    const g = a.createGain();
    o.type = 'sine';
    o.frequency.value = f;
    const s = t + i * 0.11;
    g.gain.setValueAtTime(0.0001, s);
    g.gain.exponentialRampToValueAtTime(0.12, s + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0001, s + 0.6);
    o.connect(g).connect(a.destination);
    o.start(s);
    o.stop(s + 0.65);
  });
};

export const reducedMotion = (): boolean => {
  try {
    return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  } catch {
    return false;
  }
};
