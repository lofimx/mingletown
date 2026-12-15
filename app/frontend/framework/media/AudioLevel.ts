/**
 * Loudness 0..1 from time-domain samples (-1..1), for a mic level meter.
 * RMS scaled so normal speech reaches roughly the top third.
 */
export function levelFromSamples(samples: ArrayLike<number>): number {
  if (samples.length === 0) return 0;
  let sum = 0;
  for (let i = 0; i < samples.length; i++) sum += samples[i] * samples[i];
  const rms = Math.sqrt(sum / samples.length);
  return Math.min(1, rms * 4);
}
