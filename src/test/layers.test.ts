import { describe, expect, it } from "vitest";
import { CROPS } from "@/lib/agri/crops";
import { explainCrops } from "@/lib/agri/explain";
import { computeFinance, defaultCosts, profitScore, totalCost } from "@/lib/agri/finance";
import { assessGeo } from "@/lib/agri/geo";
import { bestMandi, buildInsight, forecastPrice, marketRisk, marketScore, MIN_LIVE_POINTS } from "@/lib/agri/market-insight";
import { isoDate, summarizeLive } from "@/lib/agri/market-live";
import { combine, DEFAULT_WEIGHTS } from "@/lib/agri/scoring";
import { assessSoil } from "@/lib/agri/soil-advice";
import { assessWeather } from "@/lib/agri/weather-risk";
import type { ClimateMonth, Features, MarketCrop, WeatherData } from "@/lib/agri/types";
import { predictProba, type Forest } from "@/lib/ml/forest";
import forestJson from "@/lib/ml/forest.json";
import profilesJson from "@/lib/ml/crop-profiles.json";
import type { CropProfiles } from "@/lib/agri/engine";

const profiles = profilesJson as unknown as CropProfiles;
const rice = CROPS["rice"]!;
const apple = CROPS["apple"]!;
const chickpea = CROPS["chickpea"]!;

function climate(temp: number, rain: number): ClimateMonth[] {
  return Array.from({ length: 12 }, (_, i) => ({ month: i + 1, temp, rain }));
}

function weather(over: Partial<WeatherData> = {}): WeatherData {
  return {
    ok: true,
    place: "Test",
    latitude: 0,
    longitude: 0,
    elevation: 200,
    observedAt: "",
    current: { temperature: 28, humidity: 60, precipitation: 0, wind: null, code: null },
    avgTemperature30: 28,
    monthlyRainfall: 250,
    rainfall90: 750,
    forecast: Array.from({ length: 7 }, (_, i) => ({ date: `2026-07-0${i + 1}`, tMax: 32, tMin: 24, rain: 5, code: null })),
    climate: null,
    climateYears: 3,
    ...over,
  };
}

const base: MarketCrop = {
  crop: "rice", price: 2000, demand: "high", trendPct: 0, history: [], source: "sample", referencePrice: 2000,
  liveDate: null, liveMarkets: null, liveScope: null, liveMin: null, liveMax: null, liveHistory: [], mandis: [],
};

describe("combined score", () => {
  it("uses 40% model, 20% region and 10% each for weather, soil, market and profit", () => {
    expect(DEFAULT_WEIGHTS).toEqual({ ml: 40, geo: 20, weather: 10, soil: 10, market: 10, profit: 10 });
    expect(combine({ ml: 80, geo: 60, weather: 50, soil: 100, market: 40, profit: 70 }, DEFAULT_WEIGHTS).score).toBe(70);
  });
  it("leaves a layer without data out instead of counting it as zero", () => {
    const c = combine({ ml: 80, geo: null, weather: null, soil: 100, market: null, profit: null }, DEFAULT_WEIGHTS);
    expect(c.score).toBe(84);
    expect(c.missing).toEqual(["geo", "weather", "market", "profit"]);
  });
});

describe("regional layer", () => {
  it("scores the same crop differently in different states", () => {
    const args = { crop: "rice", info: rice, climate: climate(27, 220), elevation: 100 };
    const bengal = assessGeo({ ...args, state: "West Bengal" });
    const rajasthan = assessGeo({ ...args, state: "Rajasthan", climate: climate(31, 25) });
    expect(bengal.score!).toBeGreaterThan(90);
    expect(rajasthan.score).not.toBeNull();
    expect(rajasthan.score!).toBeLessThan(bengal.score! - 15);
    expect(rajasthan.limitations.some((l) => l.k === "geo.lim.rainLow")).toBe(true);
  });
  it("flags apple below its usual elevation", () => {
    const low = assessGeo({ crop: "apple", info: apple, state: "Punjab", climate: null, elevation: 250 });
    expect(low.limitations.some((l) => l.k === "geo.lim.elevLow")).toBe(true);
    const high = assessGeo({ crop: "apple", info: apple, state: "Himachal Pradesh", climate: null, elevation: 2000 });
    expect(high.parts.elevation).toBe(100);
  });
  it("reports missing climate instead of scoring it", () => {
    const g = assessGeo({ crop: "rice", info: rice, state: "Punjab", climate: null, elevation: null });
    expect(g.parts.temperature).toBeNull();
    expect(g.missing.map((m) => m.k)).toContain("geo.missing.climate");
  });
});

describe("weather risk layer", () => {
  it("is low risk in mild, wet-enough weather", () => {
    const a = assessWeather("rice", rice, weather(), 6);
    expect([a.drought, a.excessRain, a.heat, a.cold]).toEqual(["low", "low", "low", "low"]);
    expect(a.sowing.k).toBe("wx.sow.now");
  });
  it("raises heat stress when the forecast passes the crop's limit", () => {
    const hot = weather({ forecast: Array.from({ length: 7 }, () => ({ date: "", tMax: 41, tMin: 28, rain: 0, code: null })) });
    expect(assessWeather("chickpea", chickpea, hot, 5).heat).toBe("high");
  });
  it("raises drought risk after a dry spell with a dry forecast", () => {
    const dry = weather({ monthlyRainfall: 10, forecast: Array.from({ length: 7 }, () => ({ date: "", tMax: 32, tMin: 24, rain: 0, code: null })) });
    expect(assessWeather("rice", rice, dry, 6).drought).toBe("high");
  });
  it("raises excess rain risk for a crop that dislikes standing water, less for rice", () => {
    const wet = weather({ forecast: Array.from({ length: 7 }, () => ({ date: "", tMax: 30, tMin: 24, rain: 30, code: null })) });
    expect(assessWeather("chickpea", chickpea, wet, 10).excessRain).toBe("high");
    expect(assessWeather("rice", rice, wet, 6).excessRain).toBe("moderate");
  });
});

describe("soil layer", () => {
  const soil = { N: 80, P: 45, K: 40, ph: 6.4, soilType: "Alluvial", moisture: null, soilTemperature: null };
  it("marks rice soil suitable and says moisture was not given", () => {
    const a = assessSoil("rice", rice, profiles["rice"]!, soil);
    expect(a.verdict).toBe("suitable");
    expect(a.water.map((w) => w.k)).toContain("water.moistureMissing");
  });
  it("names the low nutrient and never suggests a dose", () => {
    const a = assessSoil("rice", rice, profiles["rice"]!, { ...soil, N: 5 });
    expect(a.nutrients[0]?.status).toBe("low");
    expect(a.improvements[0]?.k).toBe("soil.imp.N.low");
    expect(a.improvements.at(-1)?.k).toBe("soil.imp.test");
  });
});

describe("profit", () => {
  const costs = defaultCosts("rice");
  it("subtracts total cultivation cost from gross revenue", () => {
    const r = computeFinance(16, 2000, costs);
    expect(r.revenue).toBe(32000);
    expect(r.cost).toBe(totalCost(costs));
    expect(r.netProfit).toBe(32000 - totalCost(costs));
    expect(r.breakEven).toBe(Math.round(totalCost(costs) / 16));
  });
  it("orders conservative below expected below best case", () => {
    const [c, e, b] = (["conservative", "expected", "best"] as const).map((s) => computeFinance(16, 2000, costs, s).netProfit);
    expect(c!).toBeLessThan(e!);
    expect(e!).toBeLessThan(b!);
  });
  it("has no profit score without a price", () => {
    expect(profitScore({ yieldPerAcre: 16, price: null, priceSource: null, costs, perennial: false })).toBeNull();
  });
});

describe("market layer", () => {
  it("forecasts from sample months and labels the basis", () => {
    const f = forecastPrice({ ...base, history: [1000, 1100, 1200, 1300].map((price, i) => ({ month: `2026-0${i + 1}-01`, price })) });
    expect(f).toMatchObject({ price: 1400, basis: "sample", horizon: "1 month" });
  });
  it("uses recorded live history once enough days exist", () => {
    const liveHistory = Array.from({ length: MIN_LIVE_POINTS }, (_, i) => ({ date: `2026-12-${String(i + 1).padStart(2, "0")}`, price: 2000 }));
    expect(forecastPrice({ ...base, liveHistory })?.basis).toBe("live-history");
  });
  it("does not pair a live price with a forecast made from sample months", () => {
    const history = [1000, 1100, 1200, 1300].map((price, i) => ({ month: `2026-0${i + 1}-01`, price }));
    expect(buildInsight({ ...base, history }, "").forecast?.basis).toBe("sample");
    expect(buildInsight({ ...base, history, source: "live", price: 4000 }, "").forecast).toBeNull();
  });
  it("gives no forecast without a series", () => {
    expect(forecastPrice(base)).toBeNull();
  });
  it("prefers the farmer's own district for the nearby mandi", () => {
    const mandis = [
      { market: "A", district: "Patiala", price: 2600, min: null, max: null, date: null },
      { market: "B", district: "Ludhiana", price: 2400, min: null, max: null, date: null },
    ];
    expect(bestMandi(mandis, "ludhiana")).toMatchObject({ local: true, quote: { market: "B" } });
    expect(bestMandi(mandis, "Amritsar")).toMatchObject({ local: false, quote: { market: "A" } });
  });
  it("calls widely swinging prices high risk and has no risk without data", () => {
    const swing = { ...base, history: [1000, 1500, 900, 1600].map((price, i) => ({ month: `m${i}`, price })) };
    expect(marketRisk(swing).risk).toBe("high");
    expect(marketRisk({ ...base, trendPct: null }).risk).toBeNull();
    expect(marketScore({ ...base, demand: null, trendPct: null }, null)).toBeNull();
  });
  it("keeps the best market per district from the live feed", () => {
    const [p] = summarizeLive([
      { commodity: "Rice", district: "Ludhiana", market: "Khanna", modal_price: "3000", arrival_date: "18/12/2026" },
      { commodity: "Rice", district: "Ludhiana", market: "Jagraon", modal_price: "2800", arrival_date: "18/12/2026" },
    ]);
    expect(p?.mandis).toHaveLength(1);
    expect(p?.mandis[0]?.market).toBe("Khanna");
    expect(isoDate("18/12/2026")).toBe("2026-12-18");
  });
});

describe("prediction explanation", () => {
  it("reports how much each input moved the model's vote, on the real forest", () => {
    const forest = forestJson as unknown as Forest;
    const features: Features = { N: 90, P: 42, K: 43, temperature: 21, humidity: 82, ph: 6.5, rainfall: 200 };
    const top = predictProba(forest, [90, 42, 43, 21, 82, 6.5, 200]);
    const best = forest.classes[top.indexOf(Math.max(...top))]!;
    const list = explainCrops(forest, features, [best])[best]!;
    expect(list).toHaveLength(7);
    expect(Math.abs(list[0]!.delta)).toBeGreaterThanOrEqual(Math.abs(list[6]!.delta));
    expect(list.some((c) => c.delta > 0)).toBe(true);
  });
});
