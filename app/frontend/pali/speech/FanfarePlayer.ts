import { hertz, type Tune } from "../core/Fanfare";

const LOUDNESS = 0.42; // held back by the compressor when several notes sound at once

/** Plays a fanfare (core/Fanfare) with Web Audio: nothing to download. Silent where the browser has no sound, or won't play yet. */
export class FanfarePlayer {
  private context: AudioContext | null = null;

  async play(tune: Tune): Promise<void> {
    try {
      const context = (this.context ??= new AudioContext());
      if (context.state === "suspended") await context.resume();
      const out = context.createGain();
      out.gain.value = LOUDNESS;
      const soft = context.createBiquadFilter();
      soft.type = "lowpass";
      soft.frequency.value = 3800;
      out.connect(soft).connect(context.createDynamicsCompressor()).connect(context.destination);
      const start = context.currentTime + 0.03;
      for (const note of tune.notes) this.note(context, out, tune, start + note.at, note.for, hertz(note.pitch));
    } catch (error) {
      console.warn("[Pali] no fanfare", error);
    }
  }

  private note(context: AudioContext, out: AudioNode, { instrument }: Tune, at: number, length: number, frequency: number): void {
    const end = at + (instrument.decay === null ? length : Math.max(length, instrument.decay));
    const envelope = context.createGain();
    envelope.gain.setValueAtTime(0.0001, at);
    envelope.gain.exponentialRampToValueAtTime(1, at + instrument.attack);
    if (instrument.decay === null) envelope.gain.setValueAtTime(1, Math.max(at + instrument.attack, end - 0.05));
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
      oscillator.frequency.value = frequency * ratio;
      if (wobble) swing.connect(oscillator.detune);
      const level = context.createGain();
      level.gain.value = gain;
      oscillator.connect(level).connect(envelope);
      oscillator.start(at);
      oscillator.stop(end + 0.1);
    }
  }
}
