// Kid-friendly sound effects, synthesized with the Web Audio API.
//
// Why synthesized instead of hosted MP3s? The calendar already streams a
// few Mixkit previews for weather, but every new sound we tried to link
// from Mixkit needed a numeric preview ID that isn't in any public index
// — a guessed URL is a broken sound on a classroom projector. These
// synth sounds always work, offline, with no extra downloads, and they
// are all triggered by a tap/click, so browser autoplay rules are happy.
//
// All helpers are fire-and-forget: they catch their own errors and do
// nothing if audio is unavailable.

let ctx: AudioContext | null = null;

const getCtx = (): AudioContext | null => {
  try {
    if (!ctx) {
      const AC = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      ctx = new AC();
    }
    if (ctx.state === 'suspended') void ctx.resume();
    return ctx;
  } catch {
    return null;
  }
};

interface ToneOpts {
  freq: number;
  at?: number; // seconds from now
  dur?: number;
  type?: OscillatorType;
  vol?: number;
  slideTo?: number;
}

const tone = (ac: AudioContext, { freq, at = 0, dur = 0.3, type = 'sine', vol = 0.2, slideTo }: ToneOpts) => {
  const t0 = ac.currentTime + at;
  const osc = ac.createOscillator();
  const gain = ac.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t0);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), t0 + dur);
  // Bell-like envelope: quick attack, exponential decay.
  gain.gain.setValueAtTime(0.0001, t0);
  gain.gain.exponentialRampToValueAtTime(vol, t0 + 0.02);
  gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  osc.connect(gain).connect(ac.destination);
  osc.start(t0);
  osc.stop(t0 + dur + 0.05);
};

// Short burst of filtered noise — party pops, applause, camera shutter.
const noiseBurst = (ac: AudioContext, at: number, dur: number, vol: number, filterFreq = 4000) => {
  const t0 = ac.currentTime + at;
  const len = Math.max(1, Math.floor(ac.sampleRate * dur));
  const buffer = ac.createBuffer(1, len, ac.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
  const src = ac.createBufferSource();
  src.buffer = buffer;
  const filter = ac.createBiquadFilter();
  filter.type = 'bandpass';
  filter.frequency.value = filterFreq;
  const gain = ac.createGain();
  gain.gain.setValueAtTime(vol, t0);
  gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  src.connect(filter).connect(gain).connect(ac.destination);
  src.start(t0);
};

/** Party blower: a kazoo-like slide down, then a pop. */
export const playPartyBlower = () => {
  const ac = getCtx();
  if (!ac) return;
  try {
    tone(ac, { freq: 900, slideTo: 220, dur: 0.7, type: 'sawtooth', vol: 0.12 });
    tone(ac, { freq: 1350, slideTo: 330, dur: 0.7, type: 'square', vol: 0.05 });
    noiseBurst(ac, 0.65, 0.15, 0.25, 2500);
    tone(ac, { freq: 660, at: 0.75, dur: 0.15, type: 'triangle', vol: 0.2 });
    tone(ac, { freq: 880, at: 0.9, dur: 0.25, type: 'triangle', vol: 0.2 });
  } catch { /* sound is a bonus, never break the tap */ }
};

/** Jingle Bells, first line, as bell tones (E E E / E E E / E G C D E). */
export const playJingleBells = () => {
  const ac = getCtx();
  if (!ac) return;
  try {
    const E5 = 659.25, G5 = 783.99, C5 = 523.25, D5 = 587.33;
    const notes: Array<[number, number, number]> = [
      // [freq, start (beats), beats] — one beat = 0.28s
      [E5, 0, 1], [E5, 1, 1], [E5, 2, 2],
      [E5, 3, 1], [E5, 4, 1], [E5, 5, 2],
      [E5, 6, 1], [G5, 7, 1], [C5, 8, 1.5], [D5, 9, 0.5], [E5, 10, 4],
    ];
    notes.forEach(([freq, start, beats]) => {
      tone(ac, { freq, at: start * 0.28, dur: beats * 0.28 + 0.35, type: 'triangle', vol: 0.22 });
      tone(ac, { freq: freq * 2, at: start * 0.28, dur: 0.25, type: 'sine', vol: 0.06 });
    });
    // Sleigh-bell shimmer underneath.
    noiseBurst(ac, 0, 0.4, 0.05, 8000);
    noiseBurst(ac, 0.84, 0.4, 0.05, 8000);
    noiseBurst(ac, 1.68, 0.4, 0.05, 8000);
  } catch { /* ignore */ }
};

/** Gentle chime — holidays, conferences, generic celebrations. */
export const playChime = (notes: number[] = [523.25, 659.25, 783.99]) => {
  const ac = getCtx();
  if (!ac) return;
  try {
    notes.forEach((freq, i) => tone(ac, { freq, at: i * 0.16, dur: 0.7, type: 'triangle', vol: 0.2 }));
  } catch { /* ignore */ }
};

/** School bell: ding-dong. */
export const playSchoolBell = () => {
  const ac = getCtx();
  if (!ac) return;
  try {
    tone(ac, { freq: 880, dur: 0.9, type: 'sine', vol: 0.25 });
    tone(ac, { freq: 1318, dur: 0.6, type: 'sine', vol: 0.08 });
    tone(ac, { freq: 659.25, at: 0.7, dur: 1.1, type: 'sine', vol: 0.25 });
  } catch { /* ignore */ }
};

/** Bus horn: two low honks. */
export const playBusHorn = () => {
  const ac = getCtx();
  if (!ac) return;
  try {
    [0, 0.45].forEach(at => {
      tone(ac, { freq: 220, at, dur: 0.35, type: 'square', vol: 0.1 });
      tone(ac, { freq: 277, at, dur: 0.35, type: 'square', vol: 0.08 });
    });
  } catch { /* ignore */ }
};

/** Applause: a few seconds of crowd noise. */
export const playApplause = () => {
  const ac = getCtx();
  if (!ac) return;
  try {
    for (let i = 0; i < 14; i++) {
      noiseBurst(ac, i * 0.09 + Math.random() * 0.05, 0.12, 0.12, 3000);
    }
  } catch { /* ignore */ }
};

/** Camera shutter: click + whirr. */
export const playCameraShutter = () => {
  const ac = getCtx();
  if (!ac) return;
  try {
    noiseBurst(ac, 0, 0.06, 0.3, 5000);
    noiseBurst(ac, 0.12, 0.05, 0.2, 3000);
    tone(ac, { freq: 1200, at: 0.18, dur: 0.08, type: 'square', vol: 0.05 });
  } catch { /* ignore */ }
};

/** Spooky slide for Halloween: low, slow, minor. */
export const playSpooky = () => {
  const ac = getCtx();
  if (!ac) return;
  try {
    tone(ac, { freq: 220, slideTo: 110, dur: 1.2, type: 'sawtooth', vol: 0.08 });
    tone(ac, { freq: 233, at: 0.5, dur: 0.8, type: 'sine', vol: 0.15 });
    tone(ac, { freq: 311, at: 1.0, dur: 0.9, type: 'sine', vol: 0.12 });
  } catch { /* ignore */ }
};

/** Soft, friendly UI click — a quiet two-note pop for buttons. */
export const playSoftClick = () => {
  const ac = getCtx();
  if (!ac) return;
  try {
    tone(ac, { freq: 660, dur: 0.07, type: 'sine', vol: 0.08 });
    tone(ac, { freq: 880, at: 0.05, dur: 0.09, type: 'sine', vol: 0.06 });
  } catch { /* ignore */ }
};

/** Playful trash bloop: a soft slide down, like something plopping
 *  into a bin — fun for kids, quiet enough for a classroom. */
export const playTrashBloop = () => {
  const ac = getCtx();
  if (!ac) return;
  try {
    tone(ac, { freq: 520, slideTo: 170, dur: 0.22, type: 'sine', vol: 0.12 });
    tone(ac, { freq: 880, at: 0.16, dur: 0.12, type: 'triangle', vol: 0.06 });
  } catch { /* ignore */ }
};
