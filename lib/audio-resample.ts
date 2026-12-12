/**
 * Server-side PCM helpers for /api/voice — ROUND-2 STUTTER FIX
 * 2026-12-12 (khar-khar / radio crackle).
 *
 * Round 1 downsampled Gemini's 24kHz PCM to 16kHz by plain linear
 * interpolation with NO anti-alias filter. Measured with a sine
 * sweep: 9–11kHz content (the "s/sh" sibilance in her voice) folded
 * back to 5–7kHz at 56–69% amplitude — harsh metallic crackle,
 * exactly SANNI's "radio jaisa khar-khar, signal nahi milta tab
 * karta hai". Length/rate/clipping were all correct; aliasing was
 * the whole fault.
 *
 * resamplePcm16() is a proper windowed-sinc resampler: a low-pass
 * kernel (cutoff 45% of the lower rate) is applied at every output
 * sample, so content above the new Nyquist is removed BEFORE it can
 * fold back. Same 32KB/s download as round 1, clean audio.
 * Pure functions — unit-tested with a sine sweep (alias products
 * must be near zero, passband flat, no clipping).
 */

/** Resample 16-bit mono PCM between rates, anti-aliased. */
export function resamplePcm16(pcm: Buffer, fromRate: number, toRate: number): Buffer {
  if (fromRate === toRate || pcm.length < 2) return pcm;
  const inSamples = Math.floor(pcm.length / 2);
  const outSamples = Math.floor((inSamples * toRate) / fromRate);
  const out = Buffer.alloc(outSamples * 2);
  // Cutoff at 45% of the LOWER rate — safely below the new Nyquist
  // (50%) so the transition band never lets aliasing through.
  const cutoff = 0.45 * Math.min(fromRate, toRate);
  // Kernel half-width in INPUT samples: wider = sharper filter.
  // 48 samples at 24kHz is 2ms of audio per side — sharp enough to
  // keep 7kHz speech content while killing aliasing, still trivial
  // CPU (16k outputs/s × 97 taps ≈ 1.6M mults/s).
  const halfWidth = 48;
  const ratio = fromRate / toRate;
  for (let i = 0; i < outSamples; i++) {
    const center = i * ratio;
    const start = Math.max(0, Math.ceil(center - halfWidth));
    const end = Math.min(inSamples - 1, Math.floor(center + halfWidth));
    let sum = 0;
    let weightSum = 0;
    for (let j = start; j <= end; j++) {
      // Windowed sinc low-pass kernel centred on this output sample.
      const x = (2 * cutoff * (j - center)) / fromRate;
      const sinc = x === 0 ? 1 : Math.sin(Math.PI * x) / (Math.PI * x);
      const window = 0.5 * (1 + Math.cos((Math.PI * (j - center)) / halfWidth));
      const w = sinc * window;
      sum += pcm.readInt16LE(j * 2) * w;
      weightSum += w;
    }
    // Normalise by the kernel weight so DC gain is exactly 1 even at
    // the edges (no volume wobble, no clipping from the filter).
    const value = weightSum !== 0 ? sum / weightSum : 0;
    out.writeInt16LE(Math.max(-32768, Math.min(32767, Math.round(value))), i * 2);
  }
  return out;
}

/**
 * Short fade in/out (default 6ms) on a PCM chunk — ROUND-2 FIX.
 * Each sentence chunk is synthesised separately, so its waveform
 * starts/ends wherever the model left it; joining chunks back to
 * back can click/pop at every boundary. A few-ms ramp to zero at
 * both ends makes joins inaudible without touching the speech.
 */
export function fadePcm16Edges(pcm: Buffer, sampleRate: number, fadeMs = 6): Buffer {
  const samples = Math.floor(pcm.length / 2);
  const fadeSamples = Math.min(Math.floor((sampleRate * fadeMs) / 1000), Math.floor(samples / 2));
  if (fadeSamples <= 0) return pcm;
  const out = Buffer.from(pcm);
  for (let i = 0; i < fadeSamples; i++) {
    const gain = i / fadeSamples;
    out.writeInt16LE(Math.round(out.readInt16LE(i * 2) * gain), i * 2);
    const tail = samples - 1 - i;
    out.writeInt16LE(Math.round(out.readInt16LE(tail * 2) * gain), tail * 2);
  }
  return out;
}
