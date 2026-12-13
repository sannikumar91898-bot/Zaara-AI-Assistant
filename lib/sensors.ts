/**
 * Phase 4 — Sensors/IoT doors (2026-12-13).
 * Honest doors, no fake readings: device slots exist with
 * not-connected / manual / future-connect states. Today only
 * MANUAL readings the user types are stored, on this device,
 * true-deletion covered. No device is claimed connected and
 * no reading is ever invented. Medical guardrails: trend
 * summary only, no diagnosis, danger values route to doctor/112.
 */
export const SENSOR_READINGS_KEY = "zaara.sensor-readings.v1";
export const SENSORS_NOTE =
  "No health device is connected yet. Readings here are only the ones you type yourself, kept on this device. Device connect (watch, BP monitor, oximeter) is a future door — Zaara never invents a reading.";

export type SensorMetric = "bp" | "sugar" | "spo2" | "heart-rate" | "steps" | "weight" | "sleep";
export interface SensorReading {
  id: string; metric: SensorMetric; value: number; value2?: number;
  unit: string; source: "manual"; measuredAt: number; note?: string;
}
export interface SensorDoor { id: string; label: string; metrics: SensorMetric[]; state: "not-connected" | "manual-only" | "future"; hint: string; }
export const SENSOR_DOORS: SensorDoor[] = [
  { id: "smartwatch", label: "Smartwatch", metrics: ["heart-rate", "steps", "sleep", "spo2"], state: "future", hint: "Connect door ready — device link comes with the app." },
  { id: "bp-monitor", label: "BP monitor", metrics: ["bp"], state: "manual-only", hint: "Type your BP reading; Zaara keeps the trend." },
  { id: "oximeter", label: "Oximeter", metrics: ["spo2", "heart-rate"], state: "manual-only", hint: "Type SpO2 from your oximeter." },
  { id: "glucometer", label: "Glucometer", metrics: ["sugar"], state: "manual-only", hint: "Type sugar readings; doctor decides meaning." },
  { id: "scale", label: "Weight scale", metrics: ["weight"], state: "manual-only", hint: "Type weight in kg." },
];
const RANGES: Record<SensorMetric, { min: number; max: number; unit: string }> = {
  bp: { min: 60, max: 260, unit: "mmHg" }, sugar: { min: 20, max: 800, unit: "mg/dL" },
  spo2: { min: 50, max: 100, unit: "%" }, "heart-rate": { min: 25, max: 240, unit: "bpm" },
  steps: { min: 0, max: 100000, unit: "steps" }, weight: { min: 10, max: 400, unit: "kg" },
  sleep: { min: 0, max: 24, unit: "hours" },
};
function read(): SensorReading[] {
  if (typeof window === "undefined") return [];
  try { const r = JSON.parse(window.localStorage.getItem(SENSOR_READINGS_KEY) ?? "[]"); return Array.isArray(r) ? r : []; } catch { return []; }
}
function write(list: SensorReading[]): void {
  try {
    if (!list.length) window.localStorage.removeItem(SENSOR_READINGS_KEY);
    else window.localStorage.setItem(SENSOR_READINGS_KEY, JSON.stringify(list.slice(-500)));
  } catch { /* full */ }
}
export function loadSensorReadings(): SensorReading[] { return read(); }
export function validateReading(metric: SensorMetric, value: number, value2?: number): string | null {
  const r = RANGES[metric];
  if (!Number.isFinite(value) || value < r.min || value > r.max) return `value-out-of-range`;
  if (metric === "bp" && (value2 === undefined || value2 < 30 || value2 > 180 || value2 >= value)) return "bp-pair-invalid";
  return null;
}
export function addManualReading(metric: SensorMetric, value: number, value2?: number, note?: string): SensorReading | null {
  if (validateReading(metric, value, value2)) return null;
  const rec: SensorReading = { id: `sr-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`, metric, value, value2, unit: RANGES[metric].unit, source: "manual", measuredAt: Date.now(), note: note?.slice(0, 120) };
  write([...read(), rec]); return rec;
}
export function deleteSensorReading(id: string): void { write(read().filter((r) => r.id !== id)); }
export function clearSensorReadings(): void { write([]); }
export function scrubSensorReadings(needle: string): number {
  const n = needle.trim().toLowerCase(); if (!n) return 0;
  const before = read(); const after = before.filter((r) => !JSON.stringify(r).toLowerCase().includes(n));
  if (after.length !== before.length) write(after); return before.length - after.length;
}
/** Danger routing only — never a diagnosis. */
export function readingAlert(r: SensorReading): "emergency" | "doctor-soon" | null {
  if (r.metric === "spo2" && r.value < 90) return "emergency";
  if (r.metric === "bp" && (r.value >= 180 || (r.value2 ?? 0) >= 120)) return "emergency";
  if (r.metric === "sugar" && (r.value < 54 || r.value > 400)) return "doctor-soon";
  if (r.metric === "heart-rate" && (r.value > 150 || r.value < 40)) return "doctor-soon";
  return null;
}
export function formatReading(r: SensorReading): string {
  return r.metric === "bp" ? `BP ${r.value}/${r.value2} mmHg` : `${r.metric} ${r.value} ${r.unit}`;
}
export function readingsSummaryReply(locale: "hi" | "en"): string {
  const list = read();
  if (!list.length) return locale === "hi"
    ? "Abhi koi reading save nahi hai, aur koi device connected bhi nahi hai — main andaze se reading nahi banaungi. Tum khud bata sakte ho, jaise \"mera BP 120/80 note karo\" ya \"sugar 110 note karo\"."
    : "No readings saved yet, and no device is connected — I will not invent one. You can tell me, e.g. \"note my BP 120/80\" or \"note sugar 110\".";
  const byMetric = new Map<SensorMetric, SensorReading[]>();
  for (const r of list) byMetric.set(r.metric, [...(byMetric.get(r.metric) ?? []), r]);
  const lines: string[] = [];
  for (const [m, rs] of byMetric) {
    const last = rs[rs.length - 1]; const avg = Math.round(rs.reduce((s, x) => s + x.value, 0) / rs.length);
    lines.push(`• ${formatReading(last)} (${rs.length} readings, average ${m === "bp" ? avg + "/" + Math.round(rs.reduce((s, x) => s + (x.value2 ?? 0), 0) / rs.length) : avg + " " + last.unit})`);
  }
  return (locale === "hi" ? "Tumhari khud batayi readings (device connected nahi hai):\n" : "Your own typed readings (no device connected):\n")
    + lines.join("\n")
    + (locale === "hi" ? "\nNote: Main doctor nahi hoon, ye sirf trend hai — matlab doctor se confirm karo." : "\nNote: I am not a doctor, this is only a trend — confirm meaning with your doctor.");
}
export type SensorCommand =
  | { kind: "add"; metric: SensorMetric; value: number; value2?: number }
  | { kind: "summary" } | { kind: "status" };
export function detectSensorCommand(text: string): SensorCommand | null {
  const t = text.toLowerCase().trim();
  if (/(sensor|device).*(status|connected|juda|connect)|meri readings|readings dikhao|health readings|show (my )?readings/.test(t)) {
    return /status|connected|juda/.test(t) ? { kind: "status" } : { kind: "summary" };
  }
  const bp = t.match(/\bbp\b[^0-9]{0,12}(\d{2,3})\s*\/\s*(\d{2,3})/);
  if (bp && /(note|save|likh|record|mera|my|hai)/.test(t)) return { kind: "add", metric: "bp", value: +bp[1], value2: +bp[2] };
  const patterns: [RegExp, SensorMetric][] = [
    [/(sugar|glucose)[^0-9]{0,12}(\d{2,3})/, "sugar"],
    [/(spo2|oxygen)[^0-9]{0,12}(\d{2,3})/, "spo2"],
    [/(heart ?rate|pulse|dhadkan)[^0-9]{0,12}(\d{2,3})/, "heart-rate"],
    [/(steps|kadam)[^0-9]{0,12}(\d{3,6})/, "steps"],
    [/(weight|vajan|wazan)[^0-9]{0,12}(\d{2,3}(?:\.\d)?)/, "weight"],
    [/(sleep|neend)[^0-9]{0,12}(\d{1,2}(?:\.\d)?)\s*(hour|ghante|hr)/, "sleep"],
  ];
  for (const [re, metric] of patterns) {
    const m = t.match(re);
    if (m && /(note|save|likh|record|mera|meri|my|hai|aaya)/.test(t)) return { kind: "add", metric, value: parseFloat(m[2]) };
  }
  return null;
}
export function sensorStatusReply(locale: "hi" | "en"): string {
  const doors = SENSOR_DOORS.map((d) => `• ${d.label}: ${d.state === "future" ? "future connect" : "manual entry"}`).join("\n");
  return (locale === "hi"
    ? "Sach ye hai: abhi koi health device connected nahi hai. Darwaze taiyaar hain:\n"
    : "Honestly: no health device is connected yet. The doors are ready:\n") + doors
    + (locale === "hi" ? "\nTab tak tum reading khud bata sakte ho — main trend yaad rakhungi, nakli reading kabhi nahi." : "\nUntil then you can type readings yourself — I keep the trend, never a fake reading.");
}
export function addedReadingReply(r: SensorReading, locale: "hi" | "en"): string {
  const alert = readingAlert(r);
  const base = locale === "hi" ? `Note kar liya: ${formatReading(r)} — tumhari batayi reading, is device par save.` : `Noted: ${formatReading(r)} — your typed reading, saved on this device.`;
  if (alert === "emergency") return base + (locale === "hi" ? "\nYe value khatarnak taraf hai — turant 112 par call karo ya najdeeki hospital jao. Main doctor nahi hoon." : "\nThis value is in a danger range — call 112 now or go to the nearest hospital. I am not a doctor.");
  if (alert === "doctor-soon") return base + (locale === "hi" ? "\nYe value aam se bahut alag hai — jald doctor ko dikhao. Main doctor nahi hoon." : "\nThis value is far from usual — see a doctor soon. I am not a doctor.");
  return base;
}
export const SENSORS_GUIDANCE_EN = `Sensors/IoT (Phase 4): no health device is connected unless the user connected one and a real reading arrived — never invent watch/BP/SpO2 readings. Manual readings the user types are kept on-device; give trend only, no diagnosis; danger values route to 112/doctor. Kids: never save health readings.`;
export const SENSORS_GUIDANCE_HI = `Sensors/IoT (Phase 4): koi health device connected nahi hai jab tak user ne joda na ho aur asli reading aayi na ho — watch/BP/SpO2 reading kabhi mat banao. User ki khud batayi reading device par rehti hai; sirf trend, diagnosis nahi; khatarnak value par 112/doctor. Bachchon ki health reading save kabhi nahi.`;
