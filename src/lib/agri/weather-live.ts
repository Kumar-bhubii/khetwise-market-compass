/**
 * Live weather from Open-Meteo (open data, no API key needed). Uses only fetch, so the same
 * lookup runs on the server and, when the server cannot reach the service, in the browser.
 */
import type { ClimateMonth, WeatherDay, WeatherHour, WeatherResult } from "./types";

export type { WeatherData, WeatherDay, WeatherResult } from "./types";

export interface WeatherQuery {
  state: string;
  district: string;
  village: string;
  latitude: number | null;
  longitude: number | null;
}

interface GeoHit {
  name?: string;
  latitude?: number;
  longitude?: number;
  admin1?: string;
  admin2?: string;
}

/** One retry on a network error, a timeout, 429 or a 5xx answer: the usual short-lived failures. */
async function getJson(url: string, timeoutMs: number, init?: RequestInit): Promise<unknown> {
  let last: unknown;
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      const res = await fetch(url, { ...init, signal: AbortSignal.timeout(timeoutMs) });
      if (res.ok) return await res.json();
      last = new Error(`${new URL(url).hostname} responded ${res.status}`);
      if (res.status !== 429 && res.status < 500) break;
    } catch (error) {
      last = error;
    }
    if (attempt === 0) await new Promise((resolve) => setTimeout(resolve, 400));
  }
  throw last;
}

// Browsers do not allow a User-Agent header; the server sends one as OpenStreetMap asks.
const OSM_INIT: RequestInit = typeof window === "undefined" ? { headers: { "User-Agent": "AgriSmart crop advisor", "Accept-Language": "en" } } : {};

async function geocode(name: string): Promise<GeoHit[]> {
  const url = `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(name)}&count=10&countryCode=IN&language=en`;
  const body = (await getJson(url, 8000)) as { results?: GeoHit[] };
  return body.results ?? [];
}

/** The town or district at a GPS point, from OpenStreetMap; null when it cannot be named. */
async function reverse(lat: number, lon: number): Promise<string | null> {
  try {
    const url = `https://nominatim.openstreetmap.org/reverse?lat=${lat}&lon=${lon}&format=jsonv2&zoom=10&accept-language=en`;
    const body = (await getJson(url, 6000, OSM_INIT)) as { address?: Record<string, string | undefined> };
    const a = body.address;
    if (!a) return null;
    const town = a["village"] ?? a["town"] ?? a["city"] ?? a["county"] ?? a["state_district"];
    const district = a["state_district"] ?? a["county"];
    const parts = [town, district !== town ? district : undefined, a["state"]].filter(Boolean);
    return parts.length > 0 ? parts.join(", ") : null;
  } catch (error) {
    console.error("[weather] place name lookup failed", error);
    return null;
  }
}

async function locate(q: WeatherQuery): Promise<{ lat: number; lon: number; place: string } | null> {
  if (q.latitude !== null && q.longitude !== null) {
    // A GPS point with no typed place is named from the map, so the screen shows where it really is.
    const label = [q.village, q.district, q.state].filter(Boolean).join(", ") || (await reverse(q.latitude, q.longitude));
    return { lat: q.latitude, lon: q.longitude, place: label || `${q.latitude.toFixed(3)}, ${q.longitude.toFixed(3)}` };
  }
  const state = q.state.toLowerCase();
  for (const name of [q.village, q.district]) {
    if (!name) continue;
    const hits = await geocode(name);
    const usable = hits.filter((h) => typeof h.latitude === "number" && typeof h.longitude === "number");
    const hit = usable.find((h) => !state || (h.admin1 ?? "").toLowerCase() === state) ?? (state ? undefined : usable[0]);
    if (hit && hit.latitude !== undefined && hit.longitude !== undefined) {
      return {
        lat: hit.latitude,
        lon: hit.longitude,
        place: [hit.name, hit.admin2 !== hit.name ? hit.admin2 : null, hit.admin1].filter(Boolean).join(", "),
      };
    }
  }
  // Open-Meteo's search knows towns better than districts, so a district that is not also a
  // town is looked up in OpenStreetMap (Nominatim) as "village, district, state, India".
  for (const parts of [[q.village, q.district, q.state], [q.district, q.state]]) {
    const names = parts.filter(Boolean);
    if (names.length < 2) continue;
    try {
      const url = `https://nominatim.openstreetmap.org/search?q=${encodeURIComponent([...names, "India"].join(", "))}&format=jsonv2&limit=1&countrycodes=in`;
      const hits = (await getJson(url, 8000, OSM_INIT)) as { lat?: string; lon?: string }[];
      const lat = Number(hits[0]?.lat);
      const lon = Number(hits[0]?.lon);
      if (hits.length > 0 && Number.isFinite(lat) && Number.isFinite(lon)) return { lat, lon, place: names.join(", ") };
    } catch (error) {
      console.error("[weather] district lookup failed", error);
    }
  }
  return null;
}

function mean(values: (number | null)[]): number | null {
  const v = values.filter((x): x is number => typeof x === "number");
  if (v.length === 0) return null;
  return v.reduce((a, b) => a + b, 0) / v.length;
}
const round1 = (n: number) => Math.round(n * 10) / 10;

const CLIMATE_YEARS = 3;

/**
 * Twelve monthly averages from the last three years of recorded weather (Open-Meteo archive,
 * ERA5 reanalysis). A long-term picture of the place, not a forecast. Null when unavailable.
 */
async function fetchClimate(lat: number, lon: number): Promise<ClimateMonth[] | null> {
  try {
    const end = new Date(Date.now() - 7 * 86400000);
    const start = new Date(Date.UTC(end.getUTCFullYear() - CLIMATE_YEARS, end.getUTCMonth(), end.getUTCDate() + 1));
    const iso = (d: Date) => d.toISOString().slice(0, 10);
    const url =
      `https://archive-api.open-meteo.com/v1/archive?latitude=${lat}&longitude=${lon}` +
      `&start_date=${iso(start)}&end_date=${iso(end)}&daily=temperature_2m_mean,precipitation_sum&timezone=auto`;
    const body = (await getJson(url, 12000)) as { daily?: { time?: string[]; temperature_2m_mean?: (number | null)[]; precipitation_sum?: (number | null)[] } };
    const d = body.daily;
    if (!d?.time || d.time.length < 300) throw new Error("incomplete archive response");
    const temps = Array.from({ length: 12 }, () => ({ sum: 0, n: 0 }));
    const rains = Array.from({ length: 12 }, () => ({ sum: 0, n: 0 }));
    d.time.forEach((date, i) => {
      const m = Number(date.slice(5, 7)) - 1;
      const t = d.temperature_2m_mean?.[i];
      const r = d.precipitation_sum?.[i];
      const tb = temps[m];
      const rb = rains[m];
      if (typeof t === "number" && tb) {
        tb.sum += t;
        tb.n += 1;
      }
      if (typeof r === "number" && rb) {
        rb.sum += r;
        rb.n += 1;
      }
    });
    const out: ClimateMonth[] = [];
    for (let m = 0; m < 12; m++) {
      const tb = temps[m];
      const rb = rains[m];
      if (!tb || !rb || tb.n === 0 || rb.n === 0) return null;
      // Mean daily rain of that calendar month times its length gives a typical monthly total.
      const days = new Date(Date.UTC(2023, m + 1, 0)).getUTCDate();
      out.push({ month: m + 1, temp: round1(tb.sum / tb.n), rain: round1((rb.sum / rb.n) * days) });
    }
    return out;
  } catch (error) {
    console.error("[weather] climate archive failed", error);
    return null;
  }
}

const num = (v: unknown): number | null => (typeof v === "number" && Number.isFinite(v) ? v : null);

interface ForecastBody {
  elevation?: number;
  timezone?: string;
  current?: Record<string, number | string | undefined>;
  hourly?: { time?: string[] } & Record<string, (number | null)[] | string[] | undefined>;
  daily?: { time?: string[]; sunrise?: (string | null)[]; sunset?: (string | null)[] } & Record<string, (number | null)[] | (string | null)[] | undefined>;
}

export async function fetchWeather(q: WeatherQuery): Promise<WeatherResult> {
  let spot: Awaited<ReturnType<typeof locate>>;
  try {
    spot = await locate(q);
  } catch (error) {
    console.error("[weather] place lookup failed", error);
    return { ok: false, reason: "unreachable", error: "The place lookup service could not be reached right now." };
  }
  if (!spot) {
    return { ok: false, reason: "not-found", error: "We could not find this place. Check the district and state, add latitude and longitude, or enter the weather by hand." };
  }
  try {
    const url =
      `https://api.open-meteo.com/v1/forecast?latitude=${spot.lat}&longitude=${spot.lon}` +
      "&current=temperature_2m,relative_humidity_2m,apparent_temperature,is_day,precipitation,weather_code,cloud_cover,wind_speed_10m,wind_direction_10m,wind_gusts_10m" +
      "&hourly=temperature_2m,precipitation_probability,precipitation,weather_code,is_day&forecast_hours=26" +
      "&daily=temperature_2m_max,temperature_2m_min,precipitation_sum,weather_code,precipitation_probability_max,sunrise,sunset" +
      "&timezone=auto&forecast_days=7&past_days=90";
    // The climate archive is slower and optional; the forecast never waits on its failure.
    const [raw, climate] = await Promise.all([getJson(url, 10000), fetchClimate(spot.lat, spot.lon)]);
    const body = raw as ForecastBody;
    const c = body.current;
    const d = body.daily;
    const temperature = num(c?.["temperature_2m"]);
    const humidity = num(c?.["relative_humidity_2m"]);
    if (!c || temperature === null || humidity === null || !d?.time) {
      throw new Error("incomplete weather response");
    }
    const col = (name: string, i: number) => num((d[name] as (number | null)[] | undefined)?.[i]);
    const days: WeatherDay[] = d.time.map((date, i) => ({
      date,
      tMax: col("temperature_2m_max", i),
      tMin: col("temperature_2m_min", i),
      rain: col("precipitation_sum", i),
      code: col("weather_code", i),
      rainProb: col("precipitation_probability_max", i),
      sunrise: d.sunrise?.[i] ?? null,
      sunset: d.sunset?.[i] ?? null,
    }));
    const past = days.slice(0, Math.max(0, days.length - 7));
    const last30 = past.slice(-30);
    const avgT = mean(last30.flatMap((x) => [x.tMax, x.tMin]));
    const rainValues = past.map((x) => x.rain).filter((x): x is number => typeof x === "number");
    const rain90 = rainValues.length >= 60 ? rainValues.reduce((a, b) => a + b, 0) : null;
    const forecast = days.slice(-7);
    const observedAt = typeof c["time"] === "string" ? c["time"] : "";

    // Hours from the current one onward, in the place's own clock time.
    const h = body.hourly;
    const hcol = (name: string, i: number) => num((h?.[name] as (number | null)[] | undefined)?.[i]);
    const thisHour = observedAt.slice(0, 13);
    const hourly: WeatherHour[] = (h?.time ?? [])
      .map((time, i) => ({ time, temp: hcol("temperature_2m", i), rainProb: hcol("precipitation_probability", i), rain: hcol("precipitation", i), code: hcol("weather_code", i), isDay: hcol("is_day", i) !== 0 }))
      .filter((x) => x.time.slice(0, 13) >= thisHour)
      .slice(0, 24);
    const today = forecast[0];

    return {
      ok: true,
      place: spot.place,
      latitude: spot.lat,
      longitude: spot.lon,
      elevation: typeof body.elevation === "number" ? body.elevation : null,
      observedAt,
      current: {
        temperature,
        humidity,
        precipitation: num(c["precipitation"]) ?? 0,
        wind: num(c["wind_speed_10m"]),
        code: num(c["weather_code"]),
      },
      avgTemperature30: avgT === null ? null : round1(avgT),
      monthlyRainfall: rain90 === null ? null : round1(rain90 / 3),
      rainfall90: rain90 === null ? null : round1(rain90),
      forecast,
      climate,
      climateYears: CLIMATE_YEARS,
      detail: {
        feelsLike: num(c["apparent_temperature"]),
        windDirection: num(c["wind_direction_10m"]),
        gusts: num(c["wind_gusts_10m"]),
        cloudCover: num(c["cloud_cover"]),
        isDay: num(c["is_day"]) !== 0,
        rainProbToday: today?.rainProb ?? null,
        sunrise: today?.sunrise ?? null,
        sunset: today?.sunset ?? null,
        hourly,
        fetchedAt: new Date().toISOString(),
        timezone: typeof body.timezone === "string" ? body.timezone : null,
      },
    };
  } catch (error) {
    console.error("[weather] lookup failed", error);
    return { ok: false, reason: "unreachable", error: "The weather service could not be reached right now. You can enter the weather by hand." };
  }
}
