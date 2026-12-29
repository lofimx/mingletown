import { hertz, type Instrument, type Note, type Tune } from "../core/Fanfare";
import { Sound } from "./Sound";

const LOUDNESS = 0.5; // held back by the compressor when several notes sound at once
const ROOM = 0.3; // how much of the room's echo is heard
const ROOM_LASTS = 0.9; // seconds

/** Plays a fanfare (core/Fanfare) with Web Audio: nothing to download. Silent where the browser has no sound, or won't play yet. */
export class FanfarePlayer {
  async play(tune: Tune): Promise<void> {
    try {
      const context = Sound.shared.music;
      if (context.state === "suspended") await context.resume();
      perform(context, tune, context.currentTime + 0.03);
    } catch (error) {
      console.warn("[Pali] no fanfare", error);
    }
  }
}

/** Sets out every note of +tune+ in +context+, from +start+, in a small warm room. */
export function perform(context: BaseAudioContext, tune: Tune, start: number): void {
  const out = context.createGain();
  out.gain.value = LOUDNESS;
  const echo = context.createConvolver();
  echo.buffer = room(context);
  const wet = context.createGain();
  wet.gain.value = ROOM;
  const master = context.createDynamicsCompressor();
  out.connect(master);
  out.connect(echo).connect(wet).connect(master);
  master.connect(context.destination);
  for (const { instrument, loud, notes } of tune.parts) {
    const tone = context.createBiquadFilter();
    tone.type = "lowpass";
    tone.frequency.value = instrument.tone;
    const level = context.createGain();
    level.gain.value = loud;
    tone.connect(level).connect(out);
    for (const note of notes) sound(context, tone, instrument, note, start);
  }
}

function sound(context: BaseAudioContext, out: AudioNode, instrument: Instrument, note: Note, start: number): void {
  const at = start + note.at;
  const end = at + (instrument.decay === null ? note.for : Math.max(note.for, instrument.decay));
  const envelope = context.createGain();
  envelope.gain.setValueAtTime(0.0001, at);
  envelope.gain.exponentialRampToValueAtTime(1, at + instrument.attack);
  if (instrument.decay === null) envelope.gain.setValueAtTime(1, Math.max(at + instrument.attack, end - 0.12));
  envelope.gain.exponentialRampToValueAtTime(0.0001, end + 0.08);
  envelope.connect(out);
  const [rate, depth] = instrument.vibrato;
  const wobble = depth > 0 ? context.createOscillator() : null;
  const swing = context.createGain();
  swing.gain.value = depth;
  if (wobble) {
    wobble.frequency.value = rate;
    wobble.connect(swing);
    wobble.start(at);
    wobble.stop(end + 0.1);
  }
  for (const [ratio, gain] of instrument.partials) {
    const oscillator = context.createOscillator();
    oscillator.type = instrument.wave;
    oscillator.frequency.value = hertz(note.pitch) * ratio;
    if (wobble) swing.connect(oscillator.detune);
    const level = context.createGain();
    level.gain.value = gain;
    oscillator.connect(level).connect(envelope);
    oscillator.start(at);
    oscillator.stop(end + 0.1);
  }
}

const rooms = new WeakMap<BaseAudioContext, AudioBuffer>();

/** A room's echo: noise dying away, the high notes first (as walls and curtains do). */
function room(context: BaseAudioContext): AudioBuffer {
  const made = rooms.get(context);
  if (made) return made;
  const length = Math.round(context.sampleRate * ROOM_LASTS);
  const buffer = context.createBuffer(2, length, context.sampleRate);
  for (let side = 0; side < 2; side++) {
    const samples = buffer.getChannelData(side);
    let mellow = 0;
    for (let i = 0; i < length; i++) {
      const left = 1 - i / length;
      mellow += (Math.random() * 2 - 1 - mellow) * (0.08 + 0.3 * left);
      samples[i] = mellow * left ** 3;
    }
  }
  rooms.set(context, buffer);
  return buffer;
}
