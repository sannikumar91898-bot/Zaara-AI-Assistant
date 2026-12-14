#!/usr/bin/env node
/**
 * check-live-weather.mjs — Live-call weather/search tools (2026-12-13).
 * SANNI transcript: Live call par "Mausam ka haal" par Zaara ne kaha
 * live search nahi kar sakti. Ye check pakka karta hai: call par
 * get_weather + search_web tools hain, server route imaandaar hai,
 * chat gate "mausam ka haal" pakadta hai, mana kabhi nahi.
 * No network, no secrets. Run: node scripts/check-live-weather.mjs
 */
import { readFileSync } from "node:fs";
import { join } from "node:path";

const ROOT = new URL("..", import.meta.url).pathname;
const read = (p) => readFileSync(join(ROOT, p), "utf-8");
const tools = read("lib/live-tools.ts");
const weather = read("lib/weather.ts");
const route = read("app/api/live-tools/route.ts");
const liveCore = read("lib/gemini-live-core.ts");
const live = read("lib/gemini-live.ts");
const persona = read("lib/persona.ts");
const search = read("lib/search.ts");

let pass = 0, fail = 0;
const check = (name, cond) => { if (cond) { pass++; console.log(`PASS ${name}`); } else { fail++; console.log(`FAIL ${name}`); } };

/* ---- tool declarations + live line ---- */
for (const needle of [
  "WEATHER_SEARCH_LIVE_LINE",
  "LIVE_TOOL_DECLARATIONS",
  'name: "get_weather"',
  'name: "search_web"',
  'name: "get_nasa_data"',
  "call get_nasa_data",
  "you HAVE tools here, use them, never refuse",
  'never say \\"live search main nahi kar sakti\\"',
  "never invent a temperature, price, score or headline",
  "warmly ask which city",
  "Patna ka mausam batao",
  "aaj ki khabar batao",
  "General, emotional and creative questions need no tool",
]) check(`live-tools: ${needle.slice(0, 46)}`, tools.includes(needle));

/* ---- pure protocol helpers ---- */
for (const name of ["parseLiveToolCall", "parseLiveToolCancellation", "buildLiveToolResponse", "cleanToolArg"]) {
  check(`exports ${name}`, tools.includes(`export function ${name}`));
}
check("toolResponse shape", tools.includes("toolResponse: {") && tools.includes("functionResponses:"));
check("snake_case accepted", tools.includes("msg.tool_call") && tools.includes("function_calls"));

/* ---- weather: keyless Open-Meteo, honest fail ---- */
for (const needle of [
  "geocoding-api.open-meteo.com",
  "api.open-meteo.com/v1/forecast",
  "weatherCodeWords",
  "formatWeather",
  "fetchWeather",
  "andaza mat lagao",
  "temperature man se mat banao",
  "Open-Meteo (open-meteo.com)",
]) check(`weather: ${needle.slice(0, 46)}`, weather.includes(needle));
check("weather has no key/env", !/process\.env|API_KEY/.test(weather));

/* ---- server route guards ---- */
for (const needle of [
  "fetchWeather(city)",
  "needsWebSearch(query)",
  "searchWithRealSources(query",
  "process.env.TAVILY_API_KEY",
  "CALL_LIMIT",
  "Unknown tool.",
  'name === "get_nasa_data"',
  "fetchNasa(kind as NasaKind",
  "man se mat banao",
]) check(`route: ${needle.slice(0, 46)}`, route.includes(needle));

/* ---- wiring: setup tools, parse events, execute + respond ---- */
check("setup sends functionDeclarations", liveCore.includes("tools: [{ functionDeclarations: LIVE_TOOL_DECLARATIONS }]"));
check("instruction carries weather line", liveCore.includes("${WEATHER_SEARCH_LIVE_LINE}"));
check("core parses toolCall events", liveCore.includes('kind: "toolCall"') && liveCore.includes("parseLiveToolCall(msg)"));
check("core parses cancellation", liveCore.includes('kind: "toolCallCancellation"'));
check("client runs tool on server", live.includes('fetch("/api/live-tools"'));
check("client returns toolResponse", live.includes("buildLiveToolResponse(call, result)"));
check("cancelled results dropped", live.includes("cancelledToolIds"));

/* ---- chat persona EN+HI ---- */
for (const needle of [
  "Weather and real-time search: you CAN check these",
  "get_weather, search_web and get_nasa_data tools",
  "Mausam aur real-time search: tum ye check KAR sakti ho",
  "temperature, khabar, price ya score man se kabhi mat banao",
]) check(`persona: ${needle.slice(0, 46)}`, persona.includes(needle));

/* ---- search gate catches the transcript phrasing ---- */
check("gate: mausam any phrasing", search.includes("|mausam|मौसम|"));
check("gate: khabar kya", search.includes("khabar kya"));
check("gate: score/price/latest kept", search.includes("\\bscore\\b") && search.includes("\\bprice\\b") && search.includes("\\blatest\\b"));

console.log(`\n${pass} pass, ${fail} fail`);
process.exit(fail ? 1 : 0);
