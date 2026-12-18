import type { CropInfo } from "./crops";
import { REGIONS } from "./regions";
import { rangeFit } from "./scoring";
import { msg, type ClimateMonth, type GeoAssessment, type Msg } from "./types";

/** Share of the regional score each part gets when it is known. */
export const GEO_WEIGHTS = { pattern: 35, temperature: 25, water: 20, elevation: 10, soil: 10 } as const;

export function windowMonths(start: number, length: number): number[] {
  return Array.from({ length }, (_, i) => ((start - 1 + i) % 12) + 1);
}

const round = (n: number) => Math.round(n * 10) / 10;

function waterFit(rain: number, info: CropInfo): number {
  const [lo, hi] = info.waterMm;
  if (rain < lo) return Math.round(35 + (65 * rain) / lo);
  if (rain <= hi * 1.5) return 100;
  return info.wetTolerant ? 90 : 75;
}

export interface GeoArgs {
  crop: string;
  info: CropInfo;
  state: string;
  climate: ClimateMonth[] | null;
  elevation: number | null;
}

/**
 * Regional layer: is the crop established in the state, does the long-term climate of the place
 * suit its growing months, does the elevation fit, and do the state's main soils suit it.
 * It never feeds the ML model; it is a separate score with its own explanation.
 */
export function assessGeo({ crop, info, state, climate, elevation }: GeoArgs): GeoAssessment {
  const advantages: Msg[] = [];
  const limitations: Msg[] = [];
  const missing: Msg[] = [];
  const cropKey = `@crop.${crop}`;
  const stateKey = `@state.${state}`;
  const parts: GeoAssessment["parts"] = { pattern: null, temperature: null, water: null, elevation: null, soil: null };

  const region = REGIONS[state];
  if (region) {
    if (region.major.includes(crop)) {
      parts.pattern = 100;
      advantages.push(msg("geo.adv.major", { crop: cropKey, state: stateKey }));
    } else if (region.grown.includes(crop)) {
      parts.pattern = 75;
      advantages.push(msg("geo.adv.grown", { crop: cropKey, state: stateKey }));
    } else {
      parts.pattern = 35;
      limitations.push(msg("geo.lim.notCommon", { crop: cropKey, state: stateKey }));
    }
    const shared = info.soils.filter((s) => region.soils.includes(s));
    if (shared.length > 0) {
      parts.soil = shared.length > 1 ? 100 : 80;
      advantages.push(msg("geo.adv.soil", { soils: shared.map((s) => `@soil.${s}`).join(","), state: stateKey }));
    } else {
      parts.soil = 40;
      limitations.push(msg("geo.lim.soil", { soils: region.soils.map((s) => `@soil.${s}`).join(","), needs: info.soils.map((s) => `@soil.${s}`).join(","), state: stateKey }));
    }
  } else {
    missing.push(msg("geo.missing.state"));
  }

  let seasonMonths: number[] = info.windows.length === 0 ? windowMonths(1, 12) : windowMonths(info.windows[0]?.[0] ?? 6, info.windows[0]?.[1] ?? 4);
  let seasonTemp: number | null = null;
  let seasonRain: number | null = null;
  if (climate && climate.length === 12) {
    const byMonth = new Map(climate.map((c) => [c.month, c]));
    const candidates = info.windows.length === 0 ? [windowMonths(1, 12)] : info.windows.map(([s, l]) => windowMonths(s, l));
    let best = -1;
    for (const months of candidates) {
      const rows = months.map((m) => byMonth.get(m)).filter((r): r is ClimateMonth => r !== undefined);
      if (rows.length !== months.length) continue;
      const temp = rows.reduce((a, r) => a + r.temp, 0) / rows.length;
      const rain = rows.reduce((a, r) => a + r.rain, 0);
      const t = rangeFit(temp, info.temp);
      const w = waterFit(rain, info);
      if ((t + w) / 2 > best) {
        best = (t + w) / 2;
        seasonMonths = months;
        seasonTemp = round(temp);
        seasonRain = Math.round(rain);
        parts.temperature = t;
        parts.water = w;
      }
    }
    if (seasonTemp !== null && seasonRain !== null) {
      const tp = { temp: seasonTemp, lo: info.temp[1], hi: info.temp[2] };
      if (parts.temperature === 100) advantages.push(msg("geo.adv.temp", tp));
      else limitations.push(msg(seasonTemp < info.temp[1] ? "geo.lim.tempLow" : "geo.lim.tempHigh", tp));
      const rp = { rain: seasonRain, lo: info.waterMm[0], hi: info.waterMm[1] };
      if (seasonRain < info.waterMm[0]) limitations.push(msg("geo.lim.rainLow", rp));
      else if (parts.water === 100) advantages.push(msg("geo.adv.rain", rp));
      else limitations.push(msg("geo.lim.rainHigh", rp));
    }
  } else {
    missing.push(msg("geo.missing.climate"));
  }

  if (info.elevation) {
    if (elevation === null) {
      missing.push(msg("geo.missing.elevation"));
    } else {
      const [lo, hi] = info.elevation;
      const p = { elev: Math.round(elevation), lo, hi };
      if (elevation < lo) {
        parts.elevation = Math.round(Math.max(0, 100 - ((lo - elevation) / Math.max(lo, 300)) * 100));
        limitations.push(msg("geo.lim.elevLow", p));
      } else if (elevation > hi) {
        parts.elevation = Math.round(Math.max(0, 100 - ((elevation - hi) / 500) * 100));
        limitations.push(msg("geo.lim.elevHigh", p));
      } else {
        parts.elevation = 100;
        advantages.push(msg("geo.adv.elev", p));
      }
    }
  }

  let total = 0;
  let weight = 0;
  for (const key of Object.keys(GEO_WEIGHTS) as (keyof typeof GEO_WEIGHTS)[]) {
    const value = parts[key];
    if (value === null) continue;
    total += value * GEO_WEIGHTS[key];
    weight += GEO_WEIGHTS[key];
  }
  const score = weight > 0 ? Math.round(total / weight) : null;
  const summary =
    score === null
      ? msg("geo.sum.none", { crop: cropKey })
      : msg(score >= 75 ? "geo.sum.good" : score >= 50 ? "geo.sum.fair" : "geo.sum.poor", { crop: cropKey, state: stateKey, score });
  return { score, parts, seasonMonths, seasonTemp, seasonRain, elevation: elevation === null ? null : Math.round(elevation), advantages, limitations, summary, missing };
}
