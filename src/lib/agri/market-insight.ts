import { msg, type MandiQuote, type MarketCrop, type MarketInsight, type Msg, type PriceForecast, type Risk } from "./types";

/** Fewest recorded live days before a forecast is drawn from real mandi history. */
export const MIN_LIVE_POINTS = 14;
const MIN_SAMPLE_POINTS = 4;

function fitLine(ys: number[]): { slope: number; intercept: number; sd: number } {
  const n = ys.length;
  const mx = (n - 1) / 2;
  const my = ys.reduce((a, b) => a + b, 0) / n;
  let sxy = 0;
  let sxx = 0;
  ys.forEach((y, x) => {
    sxy += (x - mx) * (y - my);
    sxx += (x - mx) ** 2;
  });
  const slope = sxx > 0 ? sxy / sxx : 0;
  const intercept = my - slope * mx;
  const sse = ys.reduce((a, y, x) => a + (y - (intercept + slope * x)) ** 2, 0);
  return { slope, intercept, sd: n > 2 ? Math.sqrt(sse / (n - 2)) : 0 };
}

/**
 * Straight-line estimate of the next price. It uses the app's own record of live mandi prices
 * once enough days exist; before that it can only use the sample series, and says so.
 * The change is capped at 25% because a short straight line should not promise more.
 */
export function forecastPrice(crop: MarketCrop): PriceForecast | null {
  const live = crop.liveHistory.slice(-60).map((p) => p.price);
  const useLive = live.length >= MIN_LIVE_POINTS;
  const ys = useLive ? live : crop.history.map((h) => h.price);
  if (!useLive && ys.length < MIN_SAMPLE_POINTS) return null;
  const last = ys[ys.length - 1];
  if (last === undefined || last <= 0) return null;
  const { slope, intercept, sd } = fitLine(ys);
  const ahead = useLive ? 30 : 1;
  const raw = intercept + slope * (ys.length - 1 + ahead);
  const price = Math.round(Math.min(last * 1.25, Math.max(last * 0.75, raw)));
  const band = Math.max(1.96 * sd, price * 0.03);
  return {
    price,
    low: Math.max(0, Math.round(price - band)),
    high: Math.round(price + band),
    basis: useLive ? "live-history" : "sample",
    points: ys.length,
    horizon: useLive ? "30 days" : "1 month",
  };
}

function variation(ys: number[]): number | null {
  if (ys.length < 3) return null;
  const mean = ys.reduce((a, b) => a + b, 0) / ys.length;
  if (mean <= 0) return null;
  return Math.sqrt(ys.reduce((a, y) => a + (y - mean) ** 2, 0) / ys.length) / mean;
}

export function marketRisk(crop: MarketCrop): { risk: Risk | null; reasons: Msg[] } {
  const reasons: Msg[] = [];
  let level = 0;
  let known = false;
  const live = crop.liveHistory.map((p) => p.price);
  const cv = variation(live.length >= 7 ? live : crop.history.map((h) => h.price));
  if (cv !== null) {
    known = true;
    const pct = Math.round(cv * 1000) / 10;
    const basis = live.length >= 7 ? "@basis.live" : "@basis.sample";
    if (cv > 0.12) {
      level = 2;
      reasons.push(msg("mkt.risk.swingHigh", { pct, basis }));
    } else if (cv > 0.06) {
      level = Math.max(level, 1);
      reasons.push(msg("mkt.risk.swingMid", { pct, basis }));
    } else reasons.push(msg("mkt.risk.steady", { pct, basis }));
  }
  if (crop.liveMin !== null && crop.liveMax !== null && crop.price > 0 && (crop.liveMarkets ?? 0) > 1) {
    known = true;
    const spread = (crop.liveMax - crop.liveMin) / crop.price;
    const p = { min: crop.liveMin, max: crop.liveMax };
    if (spread > 0.8) {
      level = 2;
      reasons.push(msg("mkt.risk.spreadHigh", p));
    } else if (spread > 0.4) {
      level = Math.max(level, 1);
      reasons.push(msg("mkt.risk.spreadMid", p));
    }
  }
  if (crop.trendPct !== null && crop.trendPct <= -5) {
    known = true;
    level = Math.max(level, 1);
    reasons.push(msg("mkt.risk.falling", { pct: Math.abs(crop.trendPct) }));
  }
  if (crop.source === "live" && (crop.liveMarkets ?? 0) <= 2) {
    known = true;
    level = Math.max(level, 1);
    reasons.push(msg("mkt.risk.thin", { markets: crop.liveMarkets ?? 0 }));
  }
  return { risk: known ? (["low", "moderate", "high"] as const)[level] ?? "high" : null, reasons };
}

export function bestMandi(mandis: MandiQuote[], district: string): { quote: MandiQuote | null; local: boolean } {
  const d = district.trim().toLowerCase();
  const byPrice = [...mandis].sort((a, b) => b.price - a.price);
  const local = d ? byPrice.find((m) => m.district.toLowerCase() === d) : undefined;
  if (local) return { quote: local, local: true };
  return { quote: byPrice[0] ?? null, local: false };
}

const DEMAND_POINTS = { high: 100, medium: 60, low: 30 } as const;
const RISK_POINTS: Record<Risk, number> = { low: 100, moderate: 60, high: 25 };

/**
 * 0-100 market opportunity from demand (40), price trend (30) and price stability (30).
 * Revenue is deliberately absent: money is scored once, in the profit layer.
 */
export function marketScore(crop: MarketCrop, risk: Risk | null): number | null {
  let total = 0;
  let weight = 0;
  if (crop.demand) {
    total += DEMAND_POINTS[crop.demand] * 40;
    weight += 40;
  }
  if (crop.trendPct !== null) {
    total += Math.min(100, Math.max(0, 50 + crop.trendPct * 5)) * 30;
    weight += 30;
  }
  if (risk) {
    total += RISK_POINTS[risk] * 30;
    weight += 30;
  }
  return weight > 0 ? Math.round(total / weight) : null;
}

export function buildInsight(crop: MarketCrop, district: string): MarketInsight {
  const { risk, reasons } = marketRisk(crop);
  const best = bestMandi(crop.mandis, district);
  // A forecast drawn from sample months says nothing about a live price, so it is withheld
  // until enough live days have been recorded.
  const estimate = forecastPrice(crop);
  const forecast = crop.source === "live" && estimate?.basis === "sample" ? null : estimate;
  return {
    price: crop.price,
    source: crop.source,
    liveDate: crop.liveDate,
    liveMarkets: crop.liveMarkets,
    liveScope: crop.liveScope,
    demand: crop.demand,
    trendPct: crop.trendPct,
    forecast,
    bestMandi: best.quote,
    bestMandiLocal: best.local,
    risk,
    riskReasons: reasons,
    score: marketScore(crop, risk),
    history: crop.history,
    liveHistory: crop.liveHistory,
  };
}
