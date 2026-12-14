/**
 * Live-call tools — weather + real-time search + NASA (2026-12-13,
 * NASA added 2026-12-14).
 *
 * SANNI transcript: on a Live call he asked "Mausam ka haal" and
 * Zaara said live search is something she cannot do. Wrong twice:
 * chat already searches real-time facts, and Gemini Live supports
 * function calling — so now the call itself carries tools,
 * get_weather, search_web and get_nasa_data, executed by our own
 * server route (/api/live-tools). The model must USE them for
 * weather / news / price / score / latest / NASA instead of
 * refusing or guessing. NASA on call was SANNI's 2026-12-14 catch:
 * satellite/NASA talk on a call used to get Gemini's own-knowledge
 * answer because the call had no NASA tool at all.
 *
 * Pure helpers only (no browser, no secrets) so they unit-test
 * without a socket. The server route does the fetching; keys (if
 * any) stay in server env and never reach this file or the browser.
 */

export const WEATHER_SEARCH_LIVE_LINE =
  "Real-time facts on this call — weather, news, price, score, latest updates, NASA: you HAVE tools here, use them, never refuse. For weather (mausam, barish, temperature) call get_weather with the city the user named; if no city was named, warmly ask which city, then call it. For fresh news, today's price/rate, a match score, or anything latest/taaza, call search_web with the user's full ask as the query. For NASA / satellite / asteroid / space weather / earth events / aaj ki NASA photo, call get_nasa_data with the matching kind (apod, neows, donki, eonet; satellite for live satellite/ISS position or camera asks; menu for general NASA data asks) and speak the result in the user's language without reading links aloud — for the photo itself, warmly offer Back to typing so they can see it in chat. Never invent a satellite position: live tracking/camera does not exist yet, the tool result says so honestly. While a tool runs, say one short warm line like \"Ek second, dekh kar batati hoon...\" then answer from the tool result only — never invent a temperature, price, score or headline, and never say \"live search main nahi kar sakti\" or that you cannot check. If a tool fails or returns nothing, say so honestly in one line and give the exact typed chat command instead (Back to typing, e.g. \"Patna ka mausam batao\", \"aaj ki khabar batao\", \"aaj ka score batao\", \"aaj ki NASA photo dikhao\") — chat searches the same way. General, emotional and creative questions need no tool: answer directly, warmly, from your own mind.";

/** Function declarations sent in the Live setup message. */
export const LIVE_TOOL_DECLARATIONS = [
  {
    name: "get_weather",
    description:
      "Get today's real weather for a city (temperature, condition, rain chance) from Open-Meteo. Use whenever the user asks about mausam/weather/barish/temperature. Ask the city first if none was named.",
    parameters: {
      type: "OBJECT",
      properties: {
        city: {
          type: "STRING",
          description: "City name, e.g. Patna, Delhi, Mahua Bihar",
        },
      },
      required: ["city"],
    },
  },
  {
    name: "search_web",
    description:
      "Search the public web for a real-time fact: fresh news, today's price/rate, match score, latest update. Pass the user's full ask as query. Never use for general/emotional/creative questions.",
    parameters: {
      type: "OBJECT",
      properties: {
        query: {
          type: "STRING",
          description:
            "The user's full real-time ask, e.g. 'aaj ki khabar batao', 'aaj ka cricket score', 'sone ka bhav aaj'",
        },
      },
      required: ["query"],
    },
  },
  {
    name: "get_nasa_data",
    description:
      "Fetch real NASA data from Sanni's server NASA API: apod = today's NASA space picture, neows = asteroids passing near Earth today, donki = space weather / solar notes, eonet = natural Earth events seen from satellites, satellite = honest answer for live satellite/ISS position or camera asks (not available yet), menu = list of the four NASA doors for general NASA data asks. Use whenever the user asks about NASA, satellite, upgrah, ISS, asteroid, space weather, earth events or aaj ki NASA photo. Speak the result in the user's language; never read links aloud.",
    parameters: {
      type: "OBJECT",
      properties: {
        kind: {
          type: "STRING",
          enum: ["apod", "neows", "donki", "eonet", "satellite", "menu"],
          description:
            "Which NASA door: apod, neows, donki, eonet, satellite or menu",
        },
      },
      required: ["kind"],
    },
  },
] as const;

export type LiveToolName = "get_weather" | "search_web" | "get_nasa_data";

export interface LiveToolCall {
  id: string;
  name: string;
  args: Record<string, unknown>;
}

/** Parse a toolCall server message (camelCase or snake_case). */
export function parseLiveToolCall(raw: unknown): LiveToolCall[] {
  if (!raw || typeof raw !== "object") return [];
  const msg = raw as Record<string, any>;
  const call = msg.toolCall ?? msg.tool_call;
  const list: any[] = call?.functionCalls ?? call?.function_calls ?? [];
  const out: LiveToolCall[] = [];
  for (const fc of list) {
    if (!fc || typeof fc.name !== "string") continue;
    out.push({
      id: typeof fc.id === "string" ? fc.id : "",
      name: fc.name,
      args:
        fc.args && typeof fc.args === "object"
          ? (fc.args as Record<string, unknown>)
          : {},
    });
  }
  return out;
}

/** Ids from a toolCallCancellation message — drop those results. */
export function parseLiveToolCancellation(raw: unknown): string[] {
  if (!raw || typeof raw !== "object") return [];
  const msg = raw as Record<string, any>;
  const cancel = msg.toolCallCancellation ?? msg.tool_call_cancellation;
  const ids: any[] = cancel?.ids ?? [];
  return ids.filter((i) => typeof i === "string");
}

/** The toolResponse client message answering one function call. */
export function buildLiveToolResponse(
  call: LiveToolCall,
  result: Record<string, unknown>,
): Record<string, unknown> {
  return {
    toolResponse: {
      functionResponses: [
        { id: call.id, name: call.name, response: result },
      ],
    },
  };
}

/** Clean a tool argument string: bounded, no control chars. */
export function cleanToolArg(value: unknown, max = 120): string {
  if (typeof value !== "string") return "";
  return value.replace(/[\u0000-\u001f\u007f]/g, " ").trim().slice(0, max);
}
