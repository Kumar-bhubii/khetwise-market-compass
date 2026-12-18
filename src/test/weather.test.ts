import { beforeEach, describe, expect, it, vi } from "vitest";
import type { WeatherData, WeatherResult } from "@/lib/agri/types";
import { compassPoint, weatherKind } from "@/lib/agri/weather-codes";
import { weatherAlerts } from "@/lib/agri/weather-risk";

const browserLookup = vi.fn<() => Promise<WeatherResult>>();
vi.mock("@/lib/agri/weather-live", () => ({ fetchWeather: () => browserLookup() }));
const { loadWeather } = await import("@/lib/agri/weather-client");

function reading(over: Partial<WeatherData> = {}): WeatherData {
  return {
    ok: true,
    place: "Ludhiana, Punjab",
    latitude: 30.9,
    longitude: 75.85,
    elevation: 250,
    observedAt: "2026-12-18T15:00",
    current: { temperature: 20, humidity: 60, precipitation: 0, wind: 8, code: 1 },
    avgTemperature30: 18,
    monthlyRainfall: 40,
    rainfall90: 120,
    forecast: Array.from({ length: 7 }, (_, i) => ({ date: `2026-12-${18 + i}`, tMax: 24, tMin: 12, rain: 3, code: 2, rainProb: 20 })),
    climate: null,
    climateYears: 3,
    detail: { feelsLike: 19, windDirection: 290, gusts: 15, cloudCover: 40, isDay: true, rainProbToday: 20, sunrise: "2026-12-18T07:18", sunset: "2026-12-18T17:28", hourly: [], fetchedAt: "2026-12-18T09:30:00.000Z", timezone: "Asia/Kolkata" },
    ...over,
  };
}
const query = { state: "Punjab", district: "Ludhiana", village: "", latitude: null, longitude: null };
const down: WeatherResult = { ok: false, reason: "unreachable", error: "down" };
const keys = (w: WeatherData) => weatherAlerts(w).map((a) => a.message.k);

describe("weather codes", () => {
  it("maps Open-Meteo's WMO codes to conditions", () => {
    expect(weatherKind(0)).toBe("clear");
    expect(weatherKind(3)).toBe("overcast");
    expect(weatherKind(48)).toBe("fog");
    expect(weatherKind(65)).toBe("rainHeavy");
    expect(weatherKind(82)).toBe("showersHeavy");
    expect(weatherKind(99)).toBe("thunderHail");
    expect(weatherKind(null)).toBe("unknown");
  });
  it("names the wind direction on an eight-point compass", () => {
    expect(compassPoint(0)).toBe("N");
    expect(compassPoint(291)).toBe("W");
    expect(compassPoint(350)).toBe("N");
    expect(compassPoint(135)).toBe("SE");
  });
});

describe("farm warnings", () => {
  it("reports calm when nothing in the forecast stands out", () => {
    expect(keys(reading())).toEqual(["wxa.calm"]);
  });
  it("warns of a heavy-rain day and of rain in the next two days", () => {
    const w = reading();
    w.forecast[1] = { date: "2026-12-19", tMax: 22, tMin: 14, rain: 62, code: 65, rainProb: 90 };
    const alerts = weatherAlerts(w);
    expect(alerts.map((a) => a.message.k)).toEqual(["wxa.heavyRain", "wxa.rainSoon"]);
    expect(alerts[0]?.message.p).toMatchObject({ mm: 62, day: 19, month: "@monthShort.12" });
  });
  it("tells the farmer to plan irrigation in a week with no rain", () => {
    const w = reading({ forecast: reading().forecast.map((d) => ({ ...d, rain: 0, rainProb: 0 })) });
    expect(keys(w)).toEqual(["wxa.dryWeek"]);
  });
  it("warns of heat, cold nights and strong wind", () => {
    const w = reading({ current: { temperature: 20, humidity: 60, precipitation: 0, wind: 34, code: 1 } });
    w.forecast[3] = { date: "2026-12-21", tMax: 41, tMin: 4, rain: 3, code: 0, rainProb: 0 };
    expect(keys(w)).toEqual(["wxa.heat", "wxa.cold", "wxa.wind"]);
  });
});

describe("live weather with fallbacks", () => {
  beforeEach(() => {
    window.localStorage.clear();
    browserLookup.mockReset();
  });

  it("returns the server's reading as live without calling the browser lookup", async () => {
    const result = await loadWeather(async () => reading(), query);
    expect(result).toMatchObject({ ok: true, status: "live" });
    expect(browserLookup).not.toHaveBeenCalled();
  });
  it("falls back to the browser lookup when the server cannot reach the service", async () => {
    browserLookup.mockResolvedValue(reading({ place: "from browser" }));
    const result = await loadWeather(async () => down, query);
    expect(result).toMatchObject({ ok: true, status: "live", data: { place: "from browser" } });
  });
  it("labels an earlier reading as cached, never live, when both lookups fail", async () => {
    await loadWeather(async () => reading(), query);
    browserLookup.mockResolvedValue(down);
    const result = await loadWeather(async () => { throw new Error("offline"); }, query);
    expect(result).toMatchObject({ ok: true, status: "cached", data: { detail: { fetchedAt: "2026-12-18T09:30:00.000Z" } } });
  });
  it("shows nothing when both lookups fail and no reading was stored", async () => {
    browserLookup.mockResolvedValue(down);
    expect(await loadWeather(async () => down, query)).toEqual({ ok: false, reason: "unreachable" });
  });
  it("does not use a stored reading when the caller needs live values", async () => {
    await loadWeather(async () => reading(), query);
    browserLookup.mockResolvedValue(down);
    expect(await loadWeather(async () => down, query, { allowCached: false })).toEqual({ ok: false, reason: "unreachable" });
  });
  it("reports an unknown place without trying the cache", async () => {
    await loadWeather(async () => reading(), query);
    const result = await loadWeather(async () => ({ ok: false, reason: "not-found", error: "no such place" }), query);
    expect(result).toEqual({ ok: false, reason: "not-found" });
    expect(browserLookup).not.toHaveBeenCalled();
  });
});
