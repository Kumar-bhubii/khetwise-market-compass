/**
 * Browser side of the live weather lookup: asks the server first, falls back to calling
 * Open-Meteo directly from the browser, and only then to the last successful reading kept on
 * this device, which is always returned as "cached" with its own time.
 */
import { fetchWeather, type WeatherQuery } from "./weather-live";
import type { WeatherData, WeatherResult } from "./types";

export type WeatherLoad =
  | { ok: true; status: "live" | "cached"; data: WeatherData }
  | { ok: false; reason: "not-found" | "unreachable" };

const CACHE_KEY = "agrismart.weather.cache.v1";
const MAX_PLACES = 6;

function placeKey(q: WeatherQuery): string {
  if (q.latitude !== null && q.longitude !== null && !q.district) return `gps:${q.latitude.toFixed(2)},${q.longitude.toFixed(2)}`;
  return [q.state, q.district, q.village].map((s) => s.trim().toLowerCase()).join("|");
}

function readCache(): Record<string, WeatherData> {
  try {
    const parsed: unknown = JSON.parse(window.localStorage.getItem(CACHE_KEY) ?? "{}");
    return parsed && typeof parsed === "object" ? (parsed as Record<string, WeatherData>) : {};
  } catch {
    return {};
  }
}

function remember(key: string, data: WeatherData) {
  try {
    const all = { ...readCache(), [key]: data };
    const newest = Object.entries(all)
      .sort((a, b) => (b[1].detail?.fetchedAt ?? "").localeCompare(a[1].detail?.fetchedAt ?? ""))
      .slice(0, MAX_PLACES);
    window.localStorage.setItem(CACHE_KEY, JSON.stringify(Object.fromEntries(newest)));
  } catch {
    // Storage can be full or blocked; the live reading is still shown.
  }
}

export async function loadWeather(
  askServer: (q: WeatherQuery) => Promise<WeatherResult>,
  query: WeatherQuery,
  options: { allowCached: boolean } = { allowCached: true },
): Promise<WeatherLoad> {
  const key = placeKey(query);
  let result: WeatherResult | null = null;
  try {
    result = await askServer(query);
  } catch (error) {
    console.error("[weather] server lookup failed, trying from the browser", error);
  }
  if (!result || (!result.ok && result.reason === "unreachable")) {
    try {
      result = await fetchWeather(query);
    } catch (error) {
      console.error("[weather] browser lookup failed", error);
      result = null;
    }
  }
  if (result?.ok) {
    remember(key, result);
    return { ok: true, status: "live", data: result };
  }
  if (result && result.reason === "not-found") return { ok: false, reason: "not-found" };
  const cached = options.allowCached ? readCache()[key] : undefined;
  // Only a reading that carries its own retrieval time may be shown as cached.
  if (cached?.detail?.fetchedAt) return { ok: true, status: "cached", data: cached };
  return { ok: false, reason: "unreachable" };
}
