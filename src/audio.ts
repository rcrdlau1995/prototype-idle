// =====================================================================
//  SONS — efeitos sintetizados na hora com Web Audio (sem arquivos).
//  O navegador só libera áudio depois do primeiro clique do jogador.
// =====================================================================

export type SfxName =
  | 'claw' | 'hit' | 'crit' | 'fireball' | 'boom' | 'ultimate' | 'flameClaw'
  | 'monsterHit' | 'goo' | 'splat' | 'bone' | 'trident'
  | 'coin' | 'levelUp' | 'dragonDeath' | 'slimeDeath' | 'skeletonDeath' | 'impCry'
  | 'boss' | 'click' | 'pickup' | 'potion' | 'rune';

let ctx: AudioContext | null = null;
let master: GainNode | null = null;
let enabled = true;
const last: Partial<Record<SfxName, number>> = {};
let noiseBuf: AudioBuffer | null = null;

export function unlockAudio() {
  if (ctx) {
    if (ctx.state === 'suspended') void ctx.resume();
    return;
  }
  try {
    const AC = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    ctx = new AC();
    master = ctx.createGain();
    master.gain.value = 0.35;
    master.connect(ctx.destination);
    noiseBuf = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
    const d = noiseBuf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  } catch {
    ctx = null;
  }
}

export function setSfxEnabled(on: boolean) {
  enabled = on;
}

function tone(freq: number, dur: number, type: OscillatorType, vol: number, slideTo?: number, delay = 0) {
  if (!ctx || !master) return;
  const t = ctx.currentTime + delay;
  const o = ctx.createOscillator();
  const g = ctx.createGain();
  o.type = type;
  o.frequency.setValueAtTime(freq, t);
  if (slideTo) o.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), t + dur);
  g.gain.setValueAtTime(vol, t);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g).connect(master);
  o.start(t);
  o.stop(t + dur + 0.02);
}

function noise(dur: number, vol: number, filter: BiquadFilterType, freq: number, freqTo?: number, delay = 0) {
  if (!ctx || !master || !noiseBuf) return;
  const t = ctx.currentTime + delay;
  const src = ctx.createBufferSource();
  src.buffer = noiseBuf;
  const f = ctx.createBiquadFilter();
  f.type = filter;
  f.frequency.setValueAtTime(freq, t);
  if (freqTo) f.frequency.exponentialRampToValueAtTime(freqTo, t + dur);
  const g = ctx.createGain();
  g.gain.setValueAtTime(vol, t);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  src.connect(f).connect(g).connect(master);
  src.start(t, Math.random() * 0.5);
  src.stop(t + dur + 0.02);
}

const SOUNDS: Record<SfxName, () => void> = {
  claw: () => noise(0.08, 0.5, 'highpass', 3000, 1200),
  hit: () => { noise(0.05, 0.4, 'lowpass', 1500); tone(140, 0.07, 'square', 0.12, 70); },
  crit: () => { noise(0.08, 0.6, 'lowpass', 2500); tone(220, 0.12, 'square', 0.18, 90); tone(880, 0.08, 'triangle', 0.12, 1200); },
  fireball: () => { noise(0.3, 0.35, 'lowpass', 600, 2500); tone(180, 0.25, 'sawtooth', 0.08, 90); },
  boom: () => { noise(0.25, 0.5, 'lowpass', 900, 200); tone(90, 0.2, 'sine', 0.3, 40); },
  ultimate: () => { tone(110, 0.7, 'sawtooth', 0.22, 45); tone(165, 0.6, 'square', 0.08, 60); noise(0.8, 0.45, 'lowpass', 400, 3000); },
  flameClaw: () => { noise(0.1, 0.5, 'highpass', 2500, 900); noise(0.25, 0.3, 'bandpass', 1200, 400, 0.05); },
  monsterHit: () => { noise(0.04, 0.3, 'lowpass', 1200); tone(200, 0.05, 'square', 0.08, 120); },
  goo: () => tone(300, 0.14, 'sine', 0.3, 700),
  splat: () => { tone(220, 0.15, 'sine', 0.3, 70); noise(0.12, 0.3, 'lowpass', 700); },
  bone: () => { tone(600, 0.04, 'square', 0.1); tone(800, 0.04, 'square', 0.08, undefined, 0.05); },
  trident: () => tone(800, 0.18, 'triangle', 0.15, 1500),
  coin: () => { tone(988, 0.06, 'square', 0.08); tone(1319, 0.14, 'square', 0.08, undefined, 0.06); },
  levelUp: () => [523, 659, 784, 1047].forEach((f, i) => tone(f, 0.14, 'square', 0.1, undefined, i * 0.08)),
  dragonDeath: () => { tone(420, 0.6, 'triangle', 0.25, 90); tone(300, 0.6, 'square', 0.06, 60, 0.1); },
  slimeDeath: () => { tone(500, 0.25, 'sine', 0.3, 90); noise(0.2, 0.35, 'lowpass', 800, 200, 0.05); },
  skeletonDeath: () => { for (let i = 0; i < 6; i++) noise(0.03, 0.4, 'bandpass', 2500 - i * 250, undefined, i * 0.06); },
  impCry: () => { tone(700, 0.25, 'triangle', 0.15, 520); tone(650, 0.35, 'triangle', 0.15, 420, 0.28); },
  boss: () => { tone(70, 0.5, 'sine', 0.4, 40); noise(0.3, 0.3, 'lowpass', 300, undefined, 0.02); },
  click: () => tone(660, 0.04, 'square', 0.06),
  pickup: () => { tone(784, 0.05, 'triangle', 0.09); tone(1175, 0.09, 'triangle', 0.09, undefined, 0.05); },
  potion: () => { noise(0.18, 0.25, 'bandpass', 700, 1800); tone(420, 0.1, 'sine', 0.1, 780); tone(780, 0.1, 'sine', 0.08, 980, 0.1); },
  rune: () => [659, 988, 1319].forEach((f, i) => tone(f, 0.2, 'sine', 0.1, undefined, i * 0.07)),
};

/** Toca um som (com limite pra não embolar quando o jogo está acelerado). */
export function sfx(name: SfxName, minGapMs = 45) {
  if (!enabled || !ctx) return;
  const now = performance.now();
  if (now - (last[name] ?? 0) < minGapMs) return;
  last[name] = now;
  try {
    SOUNDS[name]();
  } catch {
    /* som nunca derruba o jogo */
  }
}
