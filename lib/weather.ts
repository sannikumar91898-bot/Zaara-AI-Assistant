/**
 * Real weather via Open-Meteo — keyless, free (2026-12-13).
 *
 * Powers the Live-call get_weather tool and can serve chat too.
 * Geocoding + forecast are public APIs with no key, so nothing
 * secret exists here at all. Honest failure: unknown city or a
 * dead upstream returns ok:false with a plain reason — Zaara
 * never invents a temperature.
 */

export interface WeatherResult {
  ok: boolean;
  /** Spoken-friendly summary the model answers from. */
  summary: string;
  city?: string;
  source?: string;
}

const GEO_URL = "https://geocoding-api.open-meteo.com/v1/search";
const FORECAST_URL = "https://api.open-meteo.com/v1/forecast";
const TIMEOUT_MS = 8_000;

/** WMO weather codes -> plain words (Hinglish-friendly English). */
export function weatherCodeWords(code: number): string {
  if (code === 0) return "saaf aasmaan, dhoop";
  if (code <= 2) return "halke badal";
  if (code === 3) return "badal chhaye hue";
  if (code === 45 || code === 48) return "kohra (fog)";
  if (code >= 51 && code <= 57) return "halki boonda-baandi";
  if (code >= 61 && code <= 67) return "baarish";
  if (code >= 71 && code <= 77) return "barf (snow)";
  if (code >= 80 && code <= 82) return "tez baarish ke jhonke";
  if (code === 85 || code === 86) return "barf ke jhonke";
  if (code >= 95) return "garaj ke saath baarish (thunderstorm)";
  return "mausam mila-jula";
}

async function fetchJson(url: string): Promise<any | null> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
  try {
    const res = await fetch(url, { signal: controller.signal });
    if (!res.ok) return null;
    return await res.json().catch(() => null);
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

/** Normalise an Open-Meteo forecast payload into a summary. */
export function formatWeather(
  place: { name: string; admin1?: string; country?: string },
  forecast: any,
): WeatherResult | null {
  const cur = forecast?.current;
  if (!cur || typeof cur.temperature_2m !== "number") return null;
  const where = [place.name, place.admin1, place.country]
    .filter(Boolean)
    .join(", ");
  const parts = [
    `${where} me abhi ${Math.round(cur.temperature_2m)}°C hai, ${weatherCodeWords(Number(cur.weather_code ?? -1))}.`,
  ];
  if (typeof cur.apparent_temperature === "number") {
    parts.push(`Mehsoos ${Math.round(cur.apparent_temperature)}°C jaisa ho raha hai.`);
  }
  if (typeof cur.relative_humidity_2m === "number") {
    parts.push(`Nami (humidity) ${Math.round(cur.relative_humidity_2m)}%.`);
  }
  const daily = forecast?.daily;
  const rainChance = daily?.precipitation_probability_max?.[0];
  if (typeof rainChance === "number") {
    parts.push(`Aaj baarish ki sambhavna ${Math.round(rainChance)}%.`);
  }
  const tMax = daily?.temperature_2m_max?.[0];
  const tMin = daily?.temperature_2m_min?.[0];
  if (typeof tMax === "number" && typeof tMin === "number") {
    parts.push(
      `Aaj ka zyada-se-zyada ${Math.round(tMax)}°C, kam-se-kam ${Math.round(tMin)}°C.`,
    );
  }
  return {
    ok: true,
    summary: parts.join(" "),
    city: where,
    source: "Open-Meteo (open-meteo.com)",
  };
}

export async function fetchWeather(cityRaw: string): Promise<WeatherResult> {
  const city = cityRaw.trim().slice(0, 80);
  if (!city) {
    return { ok: false, summary: "City ka naam nahi mila — user se sheher poochho." };
  }
  const geo = await fetchJson(
    `${GEO_URL}?name=${encodeURIComponent(city)}&count=1&language=en&format=json`,
  );
  const place = geo?.results?.[0];
  if (!place || typeof place.latitude !== "number") {
    return {
      ok: false,
      summary: `"${city}" naam ka sheher nahi mila — user se sheher ka sahi naam ya paas ka bada sheher poochho, andaza mat lagao.`,
    };
  }
  const forecast = await fetchJson(
    `${FORECAST_URL}?latitude=${place.latitude}&longitude=${place.longitude}` +
      `&current=temperature_2m,apparent_temperature,relative_humidity_2m,weather_code` +
      `&daily=temperature_2m_max,temperature_2m_min,precipitation_probability_max` +
      `&timezone=auto&forecast_days=1`,
  );
  const formatted = forecast ? formatWeather(place, forecast) : null;
  if (!formatted) {
    return {
      ok: false,
      summary:
        "Weather service se abhi jawab nahi aaya — imaandaari se kaho aur chat me \"<sheher> ka mausam batao\" likhne ko kaho, temperature man se mat banao.",
    };
  }
  return formatted;
}
