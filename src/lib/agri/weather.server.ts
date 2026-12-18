/** Live weather from Open-Meteo (open data, no API key needed). */
import type { ClimateMonth, WeatherDay, WeatherResult } from "./types";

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

async function geocode(name: string): Promise<GeoHit[]> {
  const url = `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(name)}&count=10&countryCode=IN&language=en`;
  const res = await fetch(url, { signal: AbortSignal.timeout(8000) });
  if (!res.ok) throw new Error(`geocoding ${res.status}`);
  const body = (await res.json()) as { results?: GeoHit[] };
  return body.results ?? [];
}

async function locate(q: WeatherQuery): Promise<{ lat: number; lon: number; place: string } | null> {
  if (q.latitude !== null && q.longitude !== null) {
    const label = [q.village, q.district, q.state].filter(Boolean).join(", ");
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
      const res = await fetch(url, { headers: { "User-Agent": "AgriSmart crop advisor", "Accept-Language": "en" }, signal: AbortSignal.timeout(8000) });
      if (!res.ok) continue;
      const hits = (await res.json()) as { lat?: string; lon?: string }[];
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
    const res = await fetch(url, { signal: AbortSignal.timeout(12000) });
    if (!res.ok) throw new Error(`archive ${res.status}`);
    const body = (await res.json()) as { daily?: { time?: string[]; temperature_2m_mean?: (number | null)[]; precipitation_sum?: (number | null)[] } };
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

export async function fetchWeather(q: WeatherQuery): Promise<WeatherResult> {
  try {
    const spot = await locate(q);
    if (!spot) {
      return { ok: false, error: "We could not find this place. Check the district and state, add latitude and longitude, or enter the weather by hand." };
    }
    const url =
      `https://api.open-meteo.com/v1/forecast?latitude=${spot.lat}&longitude=${spot.lon}` +
      "&current=temperature_2m,relative_humidity_2m,precipitation,weather_code,wind_speed_10m" +
      "&daily=temperature_2m_max,temperature_2m_min,precipitation_sum,weather_code" +
      "&timezone=auto&forecast_days=7&past_days=90";
    const [res, climate] = await Promise.all([fetch(url, { signal: AbortSignal.timeout(10000) }), fetchClimate(spot.lat, spot.lon)]);
    if (!res.ok) throw new Error(`forecast ${res.status}`);
    const body = (await res.json()) as {
      elevation?: number;
      current?: { time?: string; temperature_2m?: number; relative_humidity_2m?: number; precipitation?: number; weather_code?: number; wind_speed_10m?: number };
      daily?: { time?: string[]; temperature_2m_max?: (number | null)[]; temperature_2m_min?: (number | null)[]; precipitation_sum?: (number | null)[]; weather_code?: (number | null)[] };
    };
    const c = body.current;
    const d = body.daily;
    if (!c || typeof c.temperature_2m !== "number" || typeof c.relative_humidity_2m !== "number" || !d?.time) {
      throw new Error("incomplete weather response");
    }
    const days: WeatherDay[] = d.time.map((date, i) => ({
      date,
      tMax: d.temperature_2m_max?.[i] ?? null,
      tMin: d.temperature_2m_min?.[i] ?? null,
      rain: d.precipitation_sum?.[i] ?? null,
      code: d.weather_code?.[i] ?? null,
    }));
    const past = days.slice(0, Math.max(0, days.length - 7));
    const last30 = past.slice(-30);
    const avgT = mean(last30.flatMap((x) => [x.tMax, x.tMin]));
    const rainValues = past.map((x) => x.rain).filter((x): x is number => typeof x === "number");
    const rain90 = rainValues.length >= 60 ? rainValues.reduce((a, b) => a + b, 0) : null;
    return {
      ok: true,
      place: spot.place,
      latitude: spot.lat,
      longitude: spot.lon,
      elevation: typeof body.elevation === "number" ? body.elevation : null,
      observedAt: c.time ?? "",
      current: {
        temperature: c.temperature_2m,
        humidity: c.relative_humidity_2m,
        precipitation: c.precipitation ?? 0,
        wind: c.wind_speed_10m ?? null,
        code: c.weather_code ?? null,
      },
      avgTemperature30: avgT === null ? null : round1(avgT),
      monthlyRainfall: rain90 === null ? null : round1(rain90 / 3),
      rainfall90: rain90 === null ? null : round1(rain90),
      forecast: days.slice(-7),
      climate,
      climateYears: CLIMATE_YEARS,
    };
  } catch (error) {
    console.error("[weather] lookup failed", error);
    return { ok: false, error: "The weather service could not be reached right now. You can enter the weather by hand." };
  }
}
