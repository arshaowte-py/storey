// Interface sounds, made in the browser with the Web Audio API (no audio files to load or license).
// tap: a soft tick for buttons. pick: a warm pluck for choosing a floor, home or view.
// open: an airy whoosh when the explorer or a 360° room opens. done: a two-note chime when a request is sent.
// Muting is remembered in this browser. Sound only ever starts after a tap or click, as browsers require.

const KEY = "storey.sound";
let ctx = null, master = null, noise = null;
let on = (() => { try { const v = localStorage.getItem(KEY); return v === null ? null : v === "1"; } catch { return null; } })();

export function soundDefault(def) { if (on === null) on = def; }
export const soundOn = () => !!on;
export function setSound(v) { on = !!v; try { localStorage.setItem(KEY, on ? "1" : "0"); } catch {} if (on) play("tap"); }

function audio() {
  if (ctx) { if (ctx.state === "suspended") ctx.resume(); return ctx; }
  const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return null;
  ctx = new AC(); master = ctx.createGain(); master.gain.value = 0.55; master.connect(ctx.destination);
  noise = ctx.createBuffer(1, ctx.sampleRate * 0.5, ctx.sampleRate);
  const d = noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  return ctx;
}

function tone(t, freq, dur, vol, type = "sine", glide = 0) {
  const o = ctx.createOscillator(), g = ctx.createGain();
  o.type = type; o.frequency.setValueAtTime(freq, t); if (glide) o.frequency.exponentialRampToValueAtTime(freq * glide, t + dur);
  g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + 0.004); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g).connect(master); o.start(t); o.stop(t + dur + 0.02);
}

const SOUNDS = {
  tap(t) { tone(t, 1850, 0.045, 0.05, "sine", 0.62); tone(t, 3700, 0.02, 0.012, "sine"); },
  pick(t) { tone(t, 587, 0.28, 0.07, "triangle", 0.995); tone(t, 1174, 0.18, 0.025, "sine"); tone(t + 0.012, 880, 0.22, 0.03, "sine"); },
  open(t) {
    const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
    s.buffer = noise; f.type = "bandpass"; f.Q.value = 0.8;
    f.frequency.setValueAtTime(380, t); f.frequency.exponentialRampToValueAtTime(2400, t + 0.32);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.11, t + 0.1); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.42);
    s.connect(f).connect(g).connect(master); s.start(t); s.stop(t + 0.45);
    tone(t + 0.05, 392, 0.5, 0.025, "sine", 1.5);
  },
  done(t) { tone(t, 659, 0.6, 0.06, "sine"); tone(t + 0.11, 988, 0.8, 0.055, "sine"); tone(t + 0.11, 1976, 0.4, 0.01, "sine"); },
};

let last = 0;
export function play(name) {
  if (!on || !SOUNDS[name] || matchMedia("(prefers-reduced-motion: reduce)").matches && name === "open") return;
  const now = performance.now(); if (now - last < 45) return; last = now;   // one sound per gesture
  if (!audio()) return;
  try { SOUNDS[name](ctx.currentTime + 0.005); (window.__storeySounds ||= []).push(name); } catch {}
}

// For general taps: plays the tick only if the click didn't already make a more specific sound
export function tapLater() { const t0 = performance.now(); setTimeout(() => { if (last < t0) play("tap"); }, 0); }
