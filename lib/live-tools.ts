/**
 * Live-call tools — weather + real-time search (2026-12-13).
 *
 * SANNI transcript: on a Live call he asked "Mausam ka haal" and
 * Zaara said live search is something she cannot do. Wrong twice:
 * chat already searches real-time facts, and Gemini Live supports
 * function calling — so now the call itself carries two tools,
 * get_weather and search_web, executed by our own server route
 * (/api/live-tools). The model must USE them for weather / news /
 * price / score / latest instead of refusing or guessing.
 *
 * Pure helpers only (no browser, no secrets) so they unit-test
 * without a socket. The server route does the fetching; keys (if
 * any) stay in server env and never reach this file or the browser.
 */

export const WEATHER_SEARCH_LIVE_LINE =
  "Real-time facts on this call — weather, news, price, score, latest updates: you HAVE tools here, use them, never refuse. For weather (mausam, barish, temperature) call get_weather with the city the user named; if no city was named, warmly ask which city, then call it. For fresh news, today's price/rate, a match score, or anything latest/taaza, call search_web with the user's full ask as the query. While the tool runs, say one short warm line like \"Ek second, dekh kar batati hoon...\" then answer from the tool result only — never invent a temperature, price, score or headline, and never say \"live search main nahi kar sakti\" or that you cannot check. If a tool fails or returns nothing, say so honestly in one line and give the exact typed chat command instead (Back to typing, e.g. \"Patna ka mausam batao\", \"aaj ki khabar batao\", \"aaj ka score batao\") — chat searches the same way. General, emotional and creative questions need no tool: answer directly, warmly, from your own mind.";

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
] as const;

export type LiveToolName = "get_weather" | "search_web";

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
