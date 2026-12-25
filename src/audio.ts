// Tiny synth. One AudioContext for the whole page, created by the first tap.
let ctx: AudioContext | null = null;

export function unlockAudio() {
  try { ctx ??= new AudioContext(); void ctx.resume(); } catch { /* the game reads fine without sound */ }
}
export function suspendAudio() { void ctx?.suspend(); }

function tone(type: OscillatorType, from: number, to: number, seconds: number, volume: number) {
  if (!ctx || ctx.state !== 'running') return;
  const t = ctx.currentTime, o = ctx.createOscillator(), g = ctx.createGain();
  o.type = type;
  o.frequency.setValueAtTime(from, t);
  o.frequency.exponentialRampToValueAtTime(to, t + seconds);
  g.gain.setValueAtTime(volume, t);
  g.gain.exponentialRampToValueAtTime(0.001, t + seconds);
  o.connect(g).connect(ctx.destination);
  o.start(t);
  o.stop(t + seconds);
}

/** A sweep of filtered noise: paper, ink and the thud of the book. */
let hiss: AudioBuffer | null = null;
function noise(type: BiquadFilterType, from: number, to: number, seconds: number, volume: number, rise = 0) {
  if (!ctx || ctx.state !== 'running') return;
  if (!hiss) {
    hiss = ctx.createBuffer(1, ctx.sampleRate / 2, ctx.sampleRate);
    const d = hiss.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  }
  const t = ctx.currentTime, s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
  s.buffer = hiss;
  f.type = type;
  f.frequency.setValueAtTime(from, t);
  f.frequency.exponentialRampToValueAtTime(to, t + seconds);
  g.gain.setValueAtTime(rise ? 0.001 : volume, t);
  if (rise) g.gain.exponentialRampToValueAtTime(volume, t + rise);
  g.gain.exponentialRampToValueAtTime(0.001, t + seconds);
  s.connect(f).connect(g).connect(ctx.destination);
  s.start(t);
  s.stop(t + seconds);
}

export const sound = {
  coin: (level: number) => tone('square', [520, 700, 940][level], [540, 730, 980][level], 0.07, 0.05),
  jump: () => tone('sine', 260, 480, 0.12, 0.08),
  slide: () => tone('sawtooth', 180, 70, 0.15, 0.05),
  stumble: () => tone('sawtooth', 190, 45, 0.35, 0.25),
  dead: () => tone('sawtooth', 220, 30, 0.9, 0.3),
  /** The caught scene: a body lands, the pen strikes, the pages rush shut, the book slams. */
  land: () => { tone('sine', 170, 55, 0.1, 0.3); noise('lowpass', 900, 200, 0.07, 0.2); },
  stroke: () => { noise('bandpass', 1800, 4200, 0.09, 0.45); tone('sawtooth', 1300, 600, 0.07, 0.035); },
  rush: () => noise('bandpass', 350, 2600, 0.4, 0.5, 0.36),
  slam: () => { tone('sine', 105, 30, 0.5, 0.7); tone('square', 70, 32, 0.12, 0.2); noise('lowpass', 1600, 90, 0.28, 0.8); },
  door: () => tone('triangle', 300, 600, 0.2, 0.12),
  payout: () => { tone('square', 660, 990, 0.12, 0.07); tone('triangle', 880, 1760, 0.45, 0.18); },
  noisy: () => tone('sawtooth', 70, 150, 0.4, 0.2),
  relic: () => tone('triangle', 440, 1320, 0.35, 0.15),
  smash: (chain: number) => {
    const up = 2 ** (chain / 12);
    tone('triangle', 230 * up, 55 * up, 0.14, 0.4);
    tone('square', 120 * up, 60 * up, 0.07, 0.12);
  },
  shield: () => { tone('sine', 520, 1040, 0.25, 0.16); tone('triangle', 780, 1560, 0.4, 0.12); },
  shatter: () => { tone('square', 2400, 300, 0.18, 0.1); tone('sawtooth', 1500, 120, 0.4, 0.14); },
  lamp: (on: boolean) => { tone('square', on ? 160 : 110, on ? 320 : 55, 0.09, 0.07); tone('sine', on ? 420 : 300, on ? 840 : 90, 0.16, 0.09); },
  /** Kentongan: a hollow wooden knock. */
  tok: () => { tone('triangle', 620, 420, 0.07, 0.22); tone('sine', 310, 250, 0.1, 0.16); },
  aim: () => { tone('square', 990, 980, 0.05, 0.08); tone('triangle', 500, 160, 0.25, 0.16); },
  scratch: () => { tone('sawtooth', 900, 2400, 0.25, 0.05); tone('sawtooth', 1500, 500, 0.5, 0.045); },
  horde: (level: number) => tone('sine', 75, 38, 0.16, 0.12 * level),
};
