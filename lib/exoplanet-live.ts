/**
 * Exoplanet upgrade (2026-12-13, from SANNI's pasted feedback):
 *
 * 1. Live NASA TOI access — public, no API key:
 *    - Primary: NASA Exoplanet Archive TAP `toi` table
 *      (https://exoplanetarchive.ipac.caltech.edu/TAP/sync), the
 *      weekly-updated mirror of the ExoFOP TOI list.
 *    - Fallback: ExoFOP-TESS TOI download
 *      (https://exofop.ipac.caltech.edu/tess/download_toi.php).
 *    Every row shown comes from the live response; on failure the
 *    reply says so plainly and invents nothing. A TOI is a
 *    CANDIDATE, never a discovery (see lib/exoplanet.ts lesson).
 *
 * 2. Honest transit sandbox — pure TypeScript, no eval/shell:
 *    a BLS-like box period scan over pasted time/flux data (or a
 *    clearly-labelled simulated light curve), with depth, SNR,
 *    odd-even and secondary-eclipse checks plus ASCII/SVG folded
 *    graph data. lightkurve itself CANNOT run on Vercel serverless
 *    (no Python runtime, no FITS downloads) — Zaara says so plainly
 *    and generates a correct Colab script for the full pipeline.
 *
 * No "@/" imports — type-checkable and smoke-testable alone.
 */

import type { Locale } from "./types";

/* ------------------------------------------------------------------ */
/* Command detection                                                   */
/* ------------------------------------------------------------------ */

export type ExoplanetCommandKind = "latest-toi" | "transit-sandbox" | "colab-script";

export interface ExoplanetCommand {
  kind: ExoplanetCommandKind;
  /** TIC id if the user named one (for the Colab script). */
  ticId?: string;
  /** True when the user asked for simulated/demo data. */
  simulated: boolean;
}

const LATEST_TOI_RE =
  /(\btoi\b.{0,40}\b(latest|new|newest|recent|naye|naya|taaza|taza|dikhao|show|list|batao)\b)|(\b(latest|new|newest|recent|naye|naya|taaza|taza)\b.{0,40}\b(toi|tess candidate|candidates?)\b)|(tess\s+naye\s+candidate)|(\b(exofop|mast)\b.{0,40}\b(toi|candidate|scan|check|dikhao)\b)/i;
const COLAB_RE =
  /(\blightkurve\b.{0,60}\b(script|code|colab|chalao|run|banao|likho)\b)|(\bcolab\b.{0,60}\b(script|code|lightkurve|transit|exoplanet|tess)\b)|(\b(script|code)\b.{0,40}\b(lightkurve|colab)\b)/i;
const TRANSIT_RE =
  /(\b(transit|light\s?curve|bls)\b.{0,60}\b(analyse|analyze|check|chalao|scan|sandbox|test|dikhao|banao)\b)|(\b(simulated|demo|nakli)\b.{0,40}\b(light\s?curve|transit)\b)|(\b(light\s?curve|transit)\b.{0,40}\b(simulated|demo|nakli)\b)/i;
/** Pure explanation asks stay with the model — no deterministic hijack. */
const EXPLAIN_ONLY_RE = /\b(kya hota|kya hai|matlab|meaning|what is|explain|samjhao)\b/i;

export function detectExoplanetCommand(text: string): ExoplanetCommand | null {
  const t = text ?? "";
  if (!t.trim()) return null;
  const tic = /\bTIC\s*-?\s*(\d{5,})\b/i.exec(t)?.[1];
  const simulated = /\b(simulated|demo|nakli)\b/i.test(t);
  if (LATEST_TOI_RE.test(t) && !EXPLAIN_ONLY_RE.test(t)) {
    return { kind: "latest-toi", ...(tic ? { ticId: tic } : {}), simulated: false };
  }
  if (COLAB_RE.test(t)) {
    return { kind: "colab-script", ...(tic ? { ticId: tic } : {}), simulated };
  }
  if (TRANSIT_RE.test(t)) {
    return { kind: "transit-sandbox", ...(tic ? { ticId: tic } : {}), simulated };
  }
  // Pasted time/flux pairs + transit words = analyse this data.
  if (/\b(transit|light\s?curve|bls|flux)\b/i.test(t) && parseLightCurve(t).times.length >= 30) {
    return { kind: "transit-sandbox", ...(tic ? { ticId: tic } : {}), simulated };
  }
  return null;
}

/* ------------------------------------------------------------------ */
/* Live TOI data — NASA Exoplanet Archive TAP + ExoFOP fallback        */
/* ------------------------------------------------------------------ */

export interface ToiRow {
  toi: string;
  tic: string;
  disposition: string;
  periodDays: number | null;
  durationHours: number | null;
  depthPpm: number | null;
  radiusEarth: number | null;
  tmag: number | null;
  created: string;
  exofopUrl: string;
}

export interface ToiResult {
  ok: boolean;
  source: string;
  sourceUrl: string;
  fetchedAt: string;
  tois: ToiRow[];
  error?: string;
}

export const TOI_DISPOSITIONS: Record<string, string> = {
  PC: "Planet Candidate — still needs confirmation",
  APC: "Ambiguous Planet Candidate",
  CP: "Confirmed Planet",
  KP: "Known Planet",
  FP: "False Positive — ruled out",
  FA: "False Alarm",
};

export function exofopTargetUrl(toi: string): string {
  return `https://exofop.ipac.caltech.edu/tess/target.php?id=TOI-${toi}`;
}

/**
 * ADQL query for the newest TOIs from the Archive `toi` table.
 * Live-verified quirk (2026-12-13): TAP `top N ... order by
 * toi_created desc` returns the OLDEST rows, so we fetch the last
 * ~370 days of TOIs and sort newest-first ourselves (rowsToTois).
 */
export function buildToiTapUrl(limit: number, now: Date = new Date()): string {
  void limit;
  const since = new Date(now.getTime() - 370 * 24 * 3600 * 1000)
    .toISOString()
    .slice(0, 10);
  const adql =
    `select toi,tid,tfopwg_disp,pl_orbper,pl_trandurh,pl_trandep,` +
    `pl_rade,st_tmag,toi_created,rowupdate from toi ` +
    `where toi_created > '${since}'`;
  return (
    "https://exoplanetarchive.ipac.caltech.edu/TAP/sync?query=" +
    encodeURIComponent(adql) +
    "&format=csv"
  );
}

export const EXOFOP_TOI_DOWNLOAD_URL =
  "https://exofop.ipac.caltech.edu/tess/download_toi.php?sort=toi_alerted&output=csv";

/** Minimal CSV parser (quoted fields, CRLF) — catalogue rows only. */
export function parseCsv(text: string): Record<string, string>[] {
  const rows: string[][] = [];
  let row: string[] = [];
  let field = "";
  let quoted = false;
  const src = (text ?? "").slice(0, 8_000_000);
  for (let i = 0; i < src.length; i++) {
    const ch = src[i];
    if (quoted) {
      if (ch === '"') {
        if (src[i + 1] === '"') {
          field += '"';
          i++;
        } else quoted = false;
      } else field += ch;
    } else if (ch === '"') quoted = true;
    else if (ch === ",") {
      row.push(field);
      field = "";
    } else if (ch === "\n") {
      row.push(field);
      field = "";
      if (row.some((c) => c.trim())) rows.push(row);
      row = [];
    } else if (ch !== "\r") field += ch;
  }
  if (field || row.length) {
    row.push(field);
    if (row.some((c) => c.trim())) rows.push(row);
  }
  if (rows.length < 2) return [];
  const header = rows[0].map((h) => h.trim());
  return rows.slice(1).map((r) => {
    const obj: Record<string, string> = {};
    header.forEach((h, i) => {
      obj[h] = (r[i] ?? "").trim();
    });
    return obj;
  });
}

function numOrNull(v: string | undefined): number | null {
  if (v === undefined || v === "") return null;
  const n = Number(v);
  return Number.isFinite(n) ? n : null;
}

function pick(row: Record<string, string>, names: string[]): string {
  for (const n of names) {
    if (row[n] !== undefined && row[n] !== "") return row[n];
  }
  // Case-insensitive fallback for ExoFOP's human-readable headers.
  const lower = Object.keys(row).map((k) => [k.toLowerCase(), k] as const);
  for (const n of names) {
    const hit = lower.find(([l]) => l === n.toLowerCase());
    if (hit && row[hit[1]] !== "") return row[hit[1]];
  }
  return "";
}

/** Map Archive-TAP or ExoFOP CSV rows onto ToiRow (newest first). */
export function rowsToTois(rows: Record<string, string>[], limit: number): ToiRow[] {
  const tois: ToiRow[] = [];
  for (const row of rows) {
    const toiRaw = pick(row, ["toi", "TOI"]);
    const toi = toiRaw.replace(/^TOI[-\s]?/i, "");
    if (!/^\d+\.\d+$/.test(toi)) continue;
    tois.push({
      toi,
      tic: pick(row, ["tid", "TIC ID", "TIC", "tic"]),
      disposition: pick(row, ["tfopwg_disp", "TFOPWG Disposition", "Disposition", "disposition"]),
      periodDays: numOrNull(pick(row, ["pl_orbper", "Period (days)", "Period", "period"])),
      durationHours: numOrNull(pick(row, ["pl_trandurh", "Duration (hours)", "Duration", "duration"])),
      depthPpm: numOrNull(pick(row, ["pl_trandep", "Depth (ppm)", "Depth", "depth"])),
      radiusEarth: numOrNull(pick(row, ["pl_rade", "Planet Radius (R_Earth)", "Radius (R_Earth)", "planetrad"])),
      tmag: numOrNull(pick(row, ["st_tmag", "TESS Mag", "Tmag", "tmag"])),
      created: pick(row, ["toi_created", "TOI Alerted", "Date Alerted", "toi_alerted", "Created"]),
      exofopUrl: exofopTargetUrl(toi),
    });
  }
  // Archive TAP already orders newest-first; ExoFOP fallback rows get
  // sorted by their alert/creation date when one parses.
  const dated = tois.filter((t) => !Number.isNaN(Date.parse(t.created)));
  if (dated.length === tois.length && tois.length > 1) {
    tois.sort((a, b) => Date.parse(b.created) - Date.parse(a.created));
  }
  return tois.slice(0, Math.max(1, Math.min(25, limit)));
}

type FetchFn = (url: string, init?: RequestInit) => Promise<Response>;

async function fetchText(url: string, fetchFn: FetchFn, timeoutMs = 9000): Promise<string> {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), timeoutMs);
  try {
    const res = await fetchFn(url, {
      signal: ctrl.signal,
      headers: { "User-Agent": "Zaara-AI-Assistant/1.0 (exoplanet TOI lookup)" },
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return await res.text();
  } finally {
    clearTimeout(timer);
  }
}

/**
 * Latest TOIs, live. Archive TAP first, ExoFOP download as fallback.
 * Never invents a row: total failure returns ok:false with the reason.
 */
export async function fetchLatestTois(
  limit = 8,
  fetchFn: FetchFn = fetch,
): Promise<ToiResult> {
  const fetchedAt = new Date().toISOString();
  const tapUrl = buildToiTapUrl(limit);
  try {
    const csv = await fetchText(tapUrl, fetchFn);
    const tois = rowsToTois(parseCsv(csv), limit);
    if (tois.length) {
      return {
        ok: true,
        source: "NASA Exoplanet Archive — TOI table (TAP), updated ~weekly from ExoFOP",
        sourceUrl: tapUrl,
        fetchedAt,
        tois,
      };
    }
    throw new Error("Archive returned no TOI rows");
  } catch (tapErr) {
    try {
      const csv = await fetchText(EXOFOP_TOI_DOWNLOAD_URL, fetchFn, 12000);
      const tois = rowsToTois(parseCsv(csv), limit);
      if (tois.length) {
        return {
          ok: true,
          source: "ExoFOP-TESS — TOI table download",
          sourceUrl: EXOFOP_TOI_DOWNLOAD_URL,
          fetchedAt,
          tois,
        };
      }
      throw new Error("ExoFOP returned no TOI rows");
    } catch (exofopErr) {
      return {
        ok: false,
        source: "NASA Exoplanet Archive TAP + ExoFOP-TESS",
        sourceUrl: tapUrl,
        fetchedAt,
        tois: [],
        error: `Archive: ${tapErr instanceof Error ? tapErr.message : "failed"}; ExoFOP: ${
          exofopErr instanceof Error ? exofopErr.message : "failed"
        }`,
      };
    }
  }
}

function fmt(v: number | null, digits: number, unit: string): string {
  return v === null ? "—" : `${v.toFixed(digits)} ${unit}`;
}

/** Warm, honest TOI list reply with real links and vetting rules. */
export function formatToiReply(result: ToiResult, locale: Locale): string {
  const hi = locale === "hi";
  if (!result.ok || !result.tois.length) {
    return hi
      ? `Abhi NASA ke TOI data tak pahunch nahi payi — ${result.error ?? "source ne jawab nahi diya"}. Main koi candidate man se nahi banaungi. Thodi der me phir "latest TOI dikhao" bolna, ya seedha ExoFOP par dekho: https://exofop.ipac.caltech.edu/tess/`
      : `I could not reach the NASA TOI data just now — ${result.error ?? "the source did not answer"}. I will not invent a candidate. Ask again in a little while, or look directly on ExoFOP: https://exofop.ipac.caltech.edu/tess/`;
  }
  const lines = result.tois.map((t, i) => {
    const disp = t.disposition
      ? `${t.disposition} (${TOI_DISPOSITIONS[t.disposition] ?? "see ExoFOP"})`
      : hi
        ? "disposition abhi nahi"
        : "no disposition yet";
    return [
      `${i + 1}. TOI-${t.toi} — TIC ${t.tic || "—"} — ${disp}`,
      `   Period ${fmt(t.periodDays, 3, "d")} · Depth ${fmt(t.depthPpm, 0, "ppm")} · Radius ${fmt(t.radiusEarth, 2, "R⊕")} · Tmag ${fmt(t.tmag, 1, "")} · ${hi ? "Bana" : "Created"} ${t.created || "—"}`,
      `   ${t.exofopUrl}`,
    ].join("\n");
  });
  const head = hi
    ? `Ye rahe sabse naye TESS candidate (TOI) — live data, ${result.fetchedAt.slice(0, 10)} ko liya:`
    : `Here are the newest TESS candidates (TOIs) — live data fetched ${result.fetchedAt.slice(0, 10)}:`;
  const tail = hi
    ? [
        "",
        "Yaad rakho: TOI matlab UMMEEDVAAR (candidate), khoj nahi. Pakka karne ke liye har sector me wahi dip, odd-even jaanch, centroid, aur zameen se photometry + radial velocity chahiye — starspots bhi transit jaisa dhokha dete hain.",
        `Source: ${result.source}`,
        result.sourceUrl,
        'Kisi ek TOI ki gehri jaanch chahiye to bolo — main uske liye Colab lightkurve script bana dungi, ya apna time/flux data bhejo, main yahin transit sandbox me scan kar dungi.',
      ].join("\n")
    : [
        "",
        "Remember: a TOI is a CANDIDATE, not a discovery. Confirmation needs the same dip in every sector, odd-even and centroid checks, then ground photometry + radial velocity — starspots can fake a transit.",
        `Source: ${result.source}`,
        result.sourceUrl,
        'Want a deep check on one TOI? I can generate a correct Colab lightkurve script for it, or paste time/flux data and I will scan it here in the transit sandbox.',
      ].join("\n");
  return `${head}\n\n${lines.join("\n")}\n${tail}`;
}

/* ------------------------------------------------------------------ */
/* Transit sandbox — BLS-like box scan in pure TypeScript              */
/* ------------------------------------------------------------------ */

export interface LightCurve {
  times: number[];
  flux: number[];
}

/**
 * Parse pasted light-curve data: "time, flux" (or space/tab) pairs,
 * one per line, optionally inside a code fence. Header lines and
 * prose are ignored. Returns empty arrays when no real pairs exist —
 * the sandbox never invents data to analyse.
 */
export function parseLightCurve(text: string): LightCurve {
  const pairs: [number, number][] = [];
  for (const rawLine of (text ?? "").split("\n")) {
    const line = rawLine.trim().replace(/^```\w*$/, "");
    if (!line || line.startsWith("#")) continue;
    const m = /^(-?\d+(?:\.\d+)?(?:[eE][+-]?\d+)?)[\s,;]+(-?\d+(?:\.\d+)?(?:[eE][+-]?\d+)?)\s*$/.exec(line);
    if (!m) continue;
    const t = Number(m[1]);
    const f = Number(m[2]);
    if (Number.isFinite(t) && Number.isFinite(f)) pairs.push([t, f]);
    if (pairs.length >= 5000) break;
  }
  pairs.sort((a, b) => a[0] - b[0]);
  const times: number[] = [];
  const flux: number[] = [];
  for (const [t, f] of pairs) {
    if (times.length && t === times[times.length - 1]) continue;
    times.push(t);
    flux.push(f);
  }
  return { times, flux };
}

/**
 * Deterministic SIMULATED light curve for demo/testing only — always
 * labelled simulated in the reply, never presented as real data.
 */
export function simulateLightCurve(opts?: {
  periodDays?: number;
  depthPpm?: number;
  days?: number;
  seed?: number;
}): LightCurve & { periodDays: number; depthPpm: number } {
  const periodDays = opts?.periodDays ?? 3.29;
  const depthPpm = opts?.depthPpm ?? 6000;
  const days = opts?.days ?? 27;
  let state = (opts?.seed ?? 1234567) >>> 0;
  const rand = () => {
    state = (state * 1664525 + 1013904223) >>> 0;
    return state / 4294967296;
  };
  const gauss = () => (rand() + rand() + rand() + rand() - 2) / 2;
  const times: number[] = [];
  const flux: number[] = [];
  const cadence = 0.5 / 24; // 30-minute cadence
  const duration = 0.15; // days
  const epoch = 1.2;
  for (let t = 0; t < days; t += cadence) {
    const phase = (((t - epoch) % periodDays) + periodDays) % periodDays;
    const inTransit = phase < duration / 2 || phase > periodDays - duration / 2;
    const dip = inTransit ? depthPpm / 1e6 : 0;
    times.push(Number(t.toFixed(6)));
    flux.push(1 - dip + gauss() * 0.0012);
  }
  return { times, flux, periodDays, depthPpm };
}

function median(values: number[]): number {
  const s = [...values].sort((a, b) => a - b);
  const mid = Math.floor(s.length / 2);
  return s.length % 2 ? s[mid] : (s[mid - 1] + s[mid]) / 2;
}

export interface TransitResult {
  ok: boolean;
  reason?: string;
  points: number;
  spanDays: number;
  periodDays: number;
  durationDays: number;
  depthPpm: number;
  snr: number;
  inTransitPoints: number;
  transitsSeen: number;
  oddDepthPpm: number | null;
  evenDepthPpm: number | null;
  secondaryDepthPpm: number | null;
  /** Folded bins: phase centre (-0.5..0.5), mean flux offset ppm. */
  foldedBins: { phase: number; ppm: number; count: number }[];
}

/**
 * BLS-like box least-squares scan: fold on a frequency grid, bin the
 * phase, slide box windows of several widths, score depth by SNR.
 * Honest scope: this is a first-look scan on already-flattened data,
 * not a lightkurve replacement (no detrending, no limb darkening,
 * no centroid/pixel checks).
 */
export function analyzeTransit(times: number[], flux: number[]): TransitResult {
  const empty: TransitResult = {
    ok: false, points: times.length, spanDays: 0, periodDays: 0, durationDays: 0,
    depthPpm: 0, snr: 0, inTransitPoints: 0, transitsSeen: 0,
    oddDepthPpm: null, evenDepthPpm: null, secondaryDepthPpm: null, foldedBins: [],
  };
  if (times.length < 50 || times.length !== flux.length) {
    return { ...empty, reason: "need at least 50 time/flux points" };
  }
  const span = times[times.length - 1] - times[0];
  if (!(span > 1)) return { ...empty, spanDays: span, reason: "time span must exceed 1 day" };
  const med = median(flux);
  if (!(med > 0)) return { ...empty, spanDays: span, reason: "flux median must be positive" };
  const y = flux.map((f) => f / med - 1);
  const mad = median(y.map((v) => Math.abs(v - median(y))));
  const sigma = Math.max(1.4826 * mad, 1e-6);

  const BINS = 200;
  const widths = [2, 3, 5, 8, 12, 20];
  const minPeriod = 0.5;
  const maxPeriod = Math.min(20, span / 2);
  if (maxPeriod <= minPeriod) return { ...empty, spanDays: span, reason: "span too short for a period scan" };
  const fMin = 1 / maxPeriod;
  const fMax = 1 / minPeriod;
  const df = 0.1 / span; // oversample so a real dip is not stepped over
  let best = { snr: -1, period: 0, startBin: 0, widthBins: 0, depth: 0, nIn: 0 };
  const binSum = new Float64Array(BINS);
  const binCount = new Float64Array(BINS);
  for (let f = fMin; f <= fMax; f += df) {
    const period = 1 / f;
    binSum.fill(0);
    binCount.fill(0);
    for (let i = 0; i < times.length; i++) {
      const phase = ((times[i] / period) % 1 + 1) % 1;
      const b = Math.min(BINS - 1, Math.floor(phase * BINS));
      binSum[b] += y[i];
      binCount[b] += 1;
    }
    // Cumulative sums over the doubled array for sliding windows.
    const cumSum = new Float64Array(BINS * 2 + 1);
    const cumCount = new Float64Array(BINS * 2 + 1);
    for (let b = 0; b < BINS * 2; b++) {
      cumSum[b + 1] = cumSum[b] + binSum[b % BINS];
      cumCount[b + 1] = cumCount[b] + binCount[b % BINS];
    }
    const totalSum = cumSum[BINS];
    const totalCount = cumCount[BINS];
    for (const w of widths) {
      for (let s = 0; s < BINS; s++) {
        const nIn = cumCount[s + w] - cumCount[s];
        if (nIn < 5 || nIn > totalCount - 5) continue;
        const sumIn = cumSum[s + w] - cumSum[s];
        const meanIn = sumIn / nIn;
        const meanOut = (totalSum - sumIn) / (totalCount - nIn);
        const depth = meanOut - meanIn;
        if (depth <= 0) continue;
        const snr = depth / (sigma * Math.sqrt(1 / nIn + 1 / (totalCount - nIn)));
        if (snr > best.snr) best = { snr, period, startBin: s, widthBins: w, depth, nIn };
      }
    }
  }
  if (best.period === 0) return { ...empty, spanDays: span, reason: "no dip-like signal found" };

  const period = best.period;
  const widthPhase = best.widthBins / BINS;
  const centerPhase = (best.startBin + best.widthBins / 2) / BINS;
  const epoch = times[0] + centerPhase * period;
  const phaseOf = (t: number) => {
    let p = ((t - epoch) / period) % 1;
    if (p > 0.5) p -= 1;
    if (p < -0.5) p += 1;
    return p;
  };
  const inY: number[] = [];
  const outY: number[] = [];
  const oddY: number[] = [];
  const evenY: number[] = [];
  const secondaryY: number[] = [];
  const cycles = new Set<number>();
  for (let i = 0; i < times.length; i++) {
    const p = phaseOf(times[i]);
    if (Math.abs(p) <= widthPhase / 2) {
      inY.push(y[i]);
      const cycle = Math.round((times[i] - epoch) / period);
      cycles.add(cycle);
      (Math.abs(cycle) % 2 === 1 ? oddY : evenY).push(y[i]);
    } else {
      outY.push(y[i]);
      if (Math.abs(Math.abs(p) - 0.5) <= widthPhase / 2) secondaryY.push(y[i]);
    }
  }
  const mean = (a: number[]) => (a.length ? a.reduce((x, z) => x + z, 0) / a.length : 0);
  const outMean = mean(outY);
  const depthOf = (a: number[]) => (a.length >= 3 ? (outMean - mean(a)) * 1e6 : null);

  const FOLD_BINS = 40;
  const foldSum = new Float64Array(FOLD_BINS);
  const foldCount = new Float64Array(FOLD_BINS);
  for (let i = 0; i < times.length; i++) {
    const p = phaseOf(times[i]);
    const b = Math.min(FOLD_BINS - 1, Math.max(0, Math.floor((p + 0.5) * FOLD_BINS)));
    foldSum[b] += y[i];
    foldCount[b] += 1;
  }
  const foldedBins = Array.from({ length: FOLD_BINS }, (_, b) => ({
    phase: (b + 0.5) / FOLD_BINS - 0.5,
    ppm: foldCount[b] ? (foldSum[b] / foldCount[b]) * 1e6 : 0,
    count: foldCount[b],
  }));

  return {
    ok: true,
    points: times.length,
    spanDays: span,
    periodDays: period,
    durationDays: widthPhase * period,
    depthPpm: best.depth * 1e6,
    snr: best.snr,
    inTransitPoints: inY.length,
    transitsSeen: cycles.size,
    oddDepthPpm: depthOf(oddY),
    evenDepthPpm: depthOf(evenY),
    secondaryDepthPpm: depthOf(secondaryY),
    foldedBins,
  };
}

/** ASCII folded light-curve plot (phase -0.5..0.5, dip at centre). */
export function asciiFoldedPlot(bins: { phase: number; ppm: number }[]): string {
  if (!bins.length) return "";
  const rows = 9;
  const values = bins.map((b) => b.ppm);
  const lo = Math.min(...values, 0);
  const hi = Math.max(...values, 0);
  const range = hi - lo || 1;
  const grid: string[][] = Array.from({ length: rows }, () => Array(bins.length).fill(" "));
  bins.forEach((b, x) => {
    const r = Math.round(((hi - b.ppm) / range) * (rows - 1));
    grid[r][x] = "*";
  });
  const zeroRow = Math.round((hi / range) * (rows - 1));
  for (let x = 0; x < bins.length; x++) if (grid[zeroRow][x] === " ") grid[zeroRow][x] = "-";
  return grid.map((r) => r.join("")).join("\n");
}

/** Small standalone SVG of the folded bins — graph data, no fake curve. */
export function svgFoldedPlot(
  bins: { phase: number; ppm: number }[],
  title = "Folded light curve (binned)",
): string {
  const W = 640;
  const H = 240;
  const pad = 36;
  const values = bins.map((b) => b.ppm);
  const lo = Math.min(...values, 0);
  const hi = Math.max(...values, 0);
  const range = hi - lo || 1;
  const x = (phase: number) => pad + ((phase + 0.5) / 1) * (W - pad * 2);
  const yy = (ppm: number) => pad + ((hi - ppm) / range) * (H - pad * 2);
  const points = bins.map((b) => `${x(b.phase).toFixed(1)},${yy(b.ppm).toFixed(1)}`).join(" ");
  const esc = title.replace(/&/g, "&amp;").replace(/</g, "&lt;");
  return (
    `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">` +
    `<rect width="${W}" height="${H}" fill="white"/>` +
    `<text x="${pad}" y="20" font-family="sans-serif" font-size="13">${esc}</text>` +
    `<line x1="${pad}" y1="${yy(0).toFixed(1)}" x2="${W - pad}" y2="${yy(0).toFixed(1)}" stroke="#999" stroke-dasharray="4 3"/>` +
    `<polyline fill="none" stroke="#6d28d9" stroke-width="2" points="${points}"/>` +
    `<text x="${pad}" y="${H - 8}" font-family="sans-serif" font-size="11">phase -0.5</text>` +
    `<text x="${W - pad - 52}" y="${H - 8}" font-family="sans-serif" font-size="11">phase +0.5</text>` +
    `<text x="4" y="${pad}" font-family="sans-serif" font-size="11">ppm</text></svg>`
  );
}

export function formatTransitReply(
  result: TransitResult,
  locale: Locale,
  opts?: { simulated?: boolean },
): string {
  const hi = locale === "hi";
  const simNote = opts?.simulated
    ? hi
      ? "⚠️ Ye SIMULATED (nakli demo) data hai — asli taara nahi. Sandbox ki jaanch ke liye banaya gaya hai.\n\n"
      : "⚠️ This is SIMULATED demo data — not a real star. It exists to test the sandbox.\n\n"
    : "";
  if (!result.ok) {
    return (
      simNote +
      (hi
        ? `Transit scan nahi chal paya — ${result.reason ?? "data kaafi nahi hai"}. Apna time/flux data bhejo (har line me "time, flux", kam se kam 50 points), main yahin BLS-like scan chala dungi. Ya "simulated transit test chalao" bolo, demo data par dikha dungi.`
        : `The transit scan could not run — ${result.reason ?? "not enough data"}. Paste time/flux data (one "time, flux" pair per line, at least 50 points) and I will run the BLS-like scan here. Or say "simulated transit test" for a demo.`)
    );
  }
  const oddEven =
    result.oddDepthPpm !== null && result.evenDepthPpm !== null
      ? `${result.oddDepthPpm.toFixed(0)} / ${result.evenDepthPpm.toFixed(0)} ppm`
      : hi
        ? "kaafi transit nahi"
        : "not enough transits";
  const secondary =
    result.secondaryDepthPpm !== null ? `${result.secondaryDepthPpm.toFixed(0)} ppm` : "—";
  const verdict =
    result.snr >= 7
      ? hi
        ? "Signal jaanch ke layak hai — par ye abhi bhi UMMEEDVAAR hai, khoj nahi."
        : "The signal is worth vetting — but it is still a CANDIDATE, not a discovery."
      : hi
        ? "Signal kamzor hai (SNR 7 se neeche) — isse grah ka daava bilkul nahi banta."
        : "The signal is weak (SNR below 7) — no planet claim can rest on this.";
  const head = hi
    ? `🔭 Transit sandbox scan ho gaya (${result.points} points, ${result.spanDays.toFixed(1)} din):`
    : `🔭 Transit sandbox scan done (${result.points} points over ${result.spanDays.toFixed(1)} days):`;
  const stats = [
    `Period ≈ ${result.periodDays.toFixed(4)} d · Duration ≈ ${(result.durationDays * 24).toFixed(2)} h · Depth ≈ ${result.depthPpm.toFixed(0)} ppm · SNR ≈ ${result.snr.toFixed(1)}`,
    `${hi ? "Transit dikhe" : "Transits seen"}: ${result.transitsSeen} (${result.inTransitPoints} in-transit points) · Odd/Even depth: ${oddEven} · Secondary (phase 0.5): ${secondary}`,
  ].join("\n");
  const scope = hi
    ? "Imaandaari: ye mera chhota BLS-like scan hai, pehle se saaf (flattened) data par. Asli lightkurve yahan Vercel par nahi chal sakta — uske liye main sahi Colab script bana dungi. Pakka karne se pehle: har sector me wahi dip, centroid jaanch, catalogue (TOI/Archive) check, phir zameen se photometry + radial velocity. Starspots bhi aisa dhokha dete hain."
    : "Honest scope: this is my small BLS-like scan on already-flattened data. Real lightkurve cannot run here on Vercel — for that I will generate a correct Colab script. Before any claim: same dip in every sector, centroid check, catalogue (TOI/Archive) check, then ground photometry + radial velocity. Starspots can fake exactly this.";
  return [
    simNote + head,
    stats,
    verdict,
    "",
    hi ? "Folded light curve (beech me dip):" : "Folded light curve (dip at centre):",
    "```",
    asciiFoldedPlot(result.foldedBins),
    "```",
    scope,
  ].join("\n");
}

/* ------------------------------------------------------------------ */
/* Correct Colab lightkurve script (full pipeline, runs in Colab)      */
/* ------------------------------------------------------------------ */

export function colabLightkurveScript(ticId?: string): string {
  const tic = ticId && /^\d+$/.test(ticId) ? ticId : "25155310";
  return [
    "# Zaara — TESS transit check (Google Colab me chalao)",
    "# Researcher: Sanni Thakur | Assisted by Zaara AI",
    "# Candidate != discovery: har sector me wahi dip, odd-even,",
    "# centroid, catalogue check — phir hi aage badho.",
    "!pip install -q lightkurve astroquery",
    "",
    "import numpy as np",
    "import lightkurve as lk",
    "import matplotlib.pyplot as plt",
    "",
    `TIC_ID = ${tic}  # apna target yahan badlo`,
    "",
    "# 1) MAST se SPOC light curves lao (sab sector)",
    'search = lk.search_lightcurve(f"TIC {TIC_ID}", mission="TESS", author="SPOC")',
    "print(search)",
    "lcs = search.download_all()",
    "lc = lcs.stitch().remove_nans().normalize()",
    "",
    "# 2) Flatten — sigma=10 rakho, sigma=5 asli transit ko kaat deta hai",
    "flat = lc.flatten(window_length=401, sigma=10)",
    "flat.plot()",
    "plt.show()",
    "",
    "# 3) BLS period scan — period grid np.arange se banta hai,",
    "#    range() me float step kabhi mat likho",
    "periods = np.arange(0.5, 15.0, 0.001)",
    'bls = flat.to_periodogram(method="bls", period=periods,',
    "                          duration=np.linspace(0.05, 0.3, 6))",
    "best_period = bls.period_at_max_power.value",
    "best_t0 = bls.transit_time_at_max_power.value",
    "best_duration = bls.duration_at_max_power.value",
    "print(f\"Best period  : {best_period:.5f} d\")",
    "print(f\"Transit time : {best_t0:.5f}\")",
    "print(f\"Duration     : {best_duration:.3f} d\")",
    "print(bls.compute_stats(best_period, best_duration, best_t0))",
    "",
    "# 4) Transit-masked dobara flatten (gehrai sahi milegi)",
    "mask = bls.get_transit_mask(best_period, best_duration, best_t0)",
    "flat2 = lc.flatten(window_length=401, sigma=10, mask=mask)",
    "folded = flat2.fold(period=best_period, epoch_time=best_t0)",
    "folded.scatter()",
    "plt.show()",
    "",
    "# 5) Odd-even jaanch — dono gehrai kareeb honi chahiye,",
    "#    warna eclipsing binary ka dhokha ho sakta hai",
    "phase = ((flat2.time.value - best_t0) / best_period) % 1.0",
    "cycle = np.round((flat2.time.value - best_t0) / best_period).astype(int)",
    "in_transit = (phase < best_duration / best_period / 2) | \\",
    "             (phase > 1 - best_duration / best_period / 2)",
    "for label, sel in [(\"odd\", in_transit & (cycle % 2 == 1)),",
    "                   (\"even\", in_transit & (cycle % 2 == 0))]:",
    "    depth_ppm = (1 - np.median(flat2.flux.value[sel])) * 1e6",
    "    print(f\"{label} depth: {depth_ppm:.0f} ppm ({sel.sum()} points)\")",
    "",
    "# 6) Har sector alag jaancho — ek sector ka signal grah nahi hota",
    "for single in lcs:",
    "    f = single.remove_nans().normalize().flatten(window_length=401, sigma=10)",
    "    p = f.to_periodogram(method=\"bls\", period=periods)",
    "    print(single.sector, f\"{p.period_at_max_power.value:.4f} d\",",
    "          f\"power {p.max_power.value:.1f}\")",
  ].join("\n");
}

export function formatColabReply(locale: Locale, ticId?: string): string {
  const hi = locale === "hi";
  const head = hi
    ? "Ye lo sahi Colab script — asli lightkurve yahan Vercel par nahi chal sakta (Python/FITS wala kaam hai), isliye poora pipeline Colab ke liye taiyaar kiya hai. Copy karke Colab me chalao:"
    : "Here is a correct Colab script — real lightkurve cannot run here on Vercel (it needs Python + FITS downloads), so the full pipeline is ready for Colab. Copy and run it there:";
  return `${head}\n\n\`\`\`python\n${colabLightkurveScript(ticId)}\n\`\`\``;
}
