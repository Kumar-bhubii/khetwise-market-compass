import { CROPS, cropName } from "./crops";
import { financeDefaults, profitScore } from "./finance";
import { assessGeo } from "./geo";
import { DATASET_BANDS, FEATURE_LABELS } from "./limits";
import { buildInsight } from "./market-insight";
import { combine, DEFAULT_WEIGHTS } from "./scoring";
import { assessSoil } from "./soil-advice";
import { assessWeather } from "./weather-risk";
import { msg, type Contribution, type CropResult, type FeatureKey, type Features, type MarketCrop, type Msg, type RecommendationInput, type Scores, type WeatherData, type Weights } from "./types";

export interface FeatureProfile {
  min: number;
  p10: number;
  mean: number;
  p90: number;
  max: number;
}
export type CropProfiles = Record<string, Record<FeatureKey, FeatureProfile>>;

export const SOIL_FEATURES: FeatureKey[] = ["N", "P", "K", "ph"];
export const CLIMATE_FEATURES: FeatureKey[] = ["temperature", "humidity", "rainfall"];

/** A crop is listed only if at least this share of the forest's trees voted for it. */
export const MIN_ML_PROBABILITY = 0.01;
export const MAX_RESULTS = 5;

/**
 * 0-100 agreement between one value and the range a crop had in the training data.
 * 100 inside the middle 80% of samples, 60 at the observed edge, 0 one full range beyond it.
 */
export function featureFit(value: number, p: FeatureProfile): number {
  if (value >= p.p10 && value <= p.p90) return 100;
  const span = Math.max(p.max - p.min, 1e-6);
  if (value < p.p10) {
    if (value >= p.min) {
      const w = Math.max(p.p10 - p.min, 1e-6);
      return 60 + (40 * (value - p.min)) / w;
    }
    return Math.max(0, 60 * (1 - (p.min - value) / span));
  }
  if (value <= p.max) {
    const w = Math.max(p.max - p.p90, 1e-6);
    return 60 + (40 * (p.max - value)) / w;
  }
  return Math.max(0, 60 * (1 - (value - p.max) / span));
}

function groupScore(features: Features, profile: Record<FeatureKey, FeatureProfile>, keys: FeatureKey[]): number {
  let total = 0;
  for (const k of keys) total += featureFit(features[k], profile[k]);
  return Math.round(total / keys.length);
}

export interface RankArgs {
  input: RecommendationInput;
  features: Features;
  predictions: { crop: string; probability: number }[];
  profiles: CropProfiles;
  market: MarketCrop[];
  /** Live weather for the place; null when it could not be fetched */
  weather: WeatherData | null;
  contributions: Record<string, Contribution[]>;
  /** Calendar month (1-12) the recommendation is made in */
  month: number;
  weights?: Weights;
}

/**
 * Turns model probabilities into the final explainable list. The model decides which crops
 * are candidates; the regional, weather, soil, market and profit layers only re-order those
 * candidates and never add a crop. A layer with no data is left out of that crop's score.
 */
export function rankCrops({ input, features, predictions, profiles, market, weather, contributions, month, weights = DEFAULT_WEIGHTS }: RankArgs): CropResult[] {
  const results: CropResult[] = [];
  for (const p of predictions) {
    if (p.probability < MIN_ML_PROBABILITY) continue;
    const profile = profiles[p.crop];
    if (!profile) continue;
    const info = CROPS[p.crop];
    const cropKey = `@crop.${p.crop}`;
    const m = market.find((x) => x.crop === p.crop) ?? null;
    const insight = m ? buildInsight(m, input.location.district) : null;
    const soil = assessSoil(p.crop, info, profile, input.soil);
    const geo = info ? assessGeo({ crop: p.crop, info, state: input.location.state, climate: weather?.climate ?? null, elevation: weather?.elevation ?? null }) : null;
    const wx = info && weather ? assessWeather(p.crop, info, weather, month) : null;
    const finance = financeDefaults(p.crop, m);

    const benefits: Msg[] = [];
    const risks: Msg[] = [];
    if (info) benefits.push(msg(`benefit.${p.crop}`));
    if (soil.soilTypeMatch === true) benefits.push(msg("eng.soilTypeOk", { soil: `@soil.${input.soil.soilType}` }));
    if (info && info.waterMm[1] <= 500) benefits.push(msg("eng.lowWater"));

    const matched: string[] = [];
    for (const k of [...SOIL_FEATURES, ...CLIMATE_FEATURES]) {
      const fp = profile[k];
      const v = features[k];
      if (v >= fp.p10 && v <= fp.p90) matched.push(`@feature.${k}`);
      else if (v < fp.min || v > fp.max) {
        risks.push(msg(v < fp.min ? "eng.below" : "eng.above", { feature: `@feature.${k}`, value: Math.round(v * 10) / 10, lo: Math.round(fp.min * 10) / 10, hi: Math.round(fp.max * 10) / 10 }));
      }
    }
    if (info && features.rainfall * 4 < info.waterMm[0] * 0.5) risks.push(msg("eng.irrigation", { lo: info.waterMm[0], hi: info.waterMm[1] }));
    if (info && info.windows.length === 0) risks.push(msg("eng.perennial"));
    if (m) {
      if (m.demand === "high") benefits.push(msg("eng.demandHigh"));
      if (m.demand === "low") risks.push(msg("eng.demandLow"));
      if (m.trendPct !== null && m.trendPct >= 3) benefits.push(msg("eng.trendUp", { pct: m.trendPct }));
      if (m.trendPct !== null && m.trendPct <= -3) risks.push(msg("eng.trendDown", { pct: Math.abs(m.trendPct) }));
    } else {
      risks.push(msg("eng.noMarket"));
    }
    if (p.probability < 0.3) risks.push(msg("eng.lowVotes"));

    const scores: Scores = {
      ml: Math.round(p.probability * 1000) / 10,
      geo: geo?.score ?? null,
      weather: wx?.score ?? null,
      soil: soil.score,
      market: insight?.score ?? null,
      profit: profitScore(finance),
    };
    const own = contributions[p.crop] ?? [];
    const driver = own.find((c) => c.delta > 0);
    const explanation: Msg[] = [msg("eng.exp.votes", { pct: Math.round(p.probability * 100), crop: cropKey })];
    if (matched.length > 0) explanation.push(msg("eng.exp.matched", { features: matched.join(",") }));
    if (driver) explanation.push(msg("eng.exp.driver", { feature: `@feature.${driver.feature}`, delta: driver.delta }));
    if (geo && geo.score !== null) explanation.push(geo.summary);

    results.push({
      crop: p.crop,
      mlProbability: p.probability,
      scores,
      finalScore: combine(scores, weights).score,
      geo,
      weather: wx,
      soil,
      market: insight,
      finance,
      contributions: own,
      benefits,
      risks,
      explanation,
    });
  }
  return results.sort((a, b) => b.finalScore - a.finalScore).slice(0, MAX_RESULTS);
}

// Soil analysis -----------------------------------------------------------

export type NutrientLevel = "low" | "moderate" | "high";

/** Level relative to the 2,200 samples in the training dataset (below 20th / above 80th percentile). */
export function nutrientLevel(key: "N" | "P" | "K", value: number): NutrientLevel {
  const b = DATASET_BANDS[key];
  if (value < b.p20) return "low";
  if (value > b.p80) return "high";
  return "moderate";
}

export type PhId = "strongAcid" | "slightAcid" | "neutral" | "alkaline" | "strongAlkaline";
export function phClass(ph: number): { id: PhId; label: string; tone: "good" | "warn" | "bad"; note: string } {
  if (ph < 5.5) return { id: "strongAcid", label: "Strongly acidic", tone: "bad", note: "Many crops struggle below pH 5.5; liming is commonly advised after a lab test." };
  if (ph < 6.5) return { id: "slightAcid", label: "Slightly acidic", tone: "good", note: "Suits most crops; nutrients are generally available." };
  if (ph <= 7.5) return { id: "neutral", label: "Neutral", tone: "good", note: "Suits the widest range of crops." };
  if (ph <= 8.5) return { id: "alkaline", label: "Alkaline", tone: "warn", note: "Iron, zinc and phosphorus can become less available above pH 7.5." };
  return { id: "strongAlkaline", label: "Strongly alkaline", tone: "bad", note: "Few crops do well above pH 8.5; gypsum is commonly advised after a lab test." };
}

export interface SoilAnalysis {
  nutrients: { key: "N" | "P" | "K"; label: string; value: number; level: NutrientLevel; datasetMax: number }[];
  ph: ReturnType<typeof phClass>;
  warnings: string[];
  /** The same warnings as translatable messages */
  notes: Msg[];
  overall: "Balanced" | "Needs attention" | "Poor";
}

export function analyzeSoil(soil: { N: number; P: number; K: number; ph: number; moisture: number | null }): SoilAnalysis {
  const keys = ["N", "P", "K"] as const;
  const nutrients = keys.map((key) => ({
    key,
    label: FEATURE_LABELS[key].label,
    value: soil[key],
    level: nutrientLevel(key, soil[key]),
    datasetMax: DATASET_BANDS[key].max,
  }));
  const warnings: string[] = [];
  const notes: Msg[] = [];
  for (const n of nutrients) {
    if (n.level === "low") {
      notes.push(msg("soil.note.low", { feature: `@feature.${n.key}`, limit: DATASET_BANDS[n.key].p20 }));
      warnings.push(`${n.label} is low compared with the farms in the training data (below ${DATASET_BANDS[n.key].p20} kg/ha).`);
    }
  }
  const ph = phClass(soil.ph);
  if (ph.tone !== "good") notes.push(msg("soil.note.ph", { ph: soil.ph, label: `@ph.${ph.id}` }));
  if (soil.moisture !== null && soil.moisture < 20) notes.push(msg("soil.note.dry"));
  if (soil.moisture !== null && soil.moisture > 80) notes.push(msg("soil.note.wet"));
  if (ph.tone !== "good") warnings.push(`Soil pH ${soil.ph} is ${ph.label.toLowerCase()}. ${ph.note}`);
  if (soil.moisture !== null && soil.moisture < 20) warnings.push("Soil moisture is low; the soil is dry.");
  if (soil.moisture !== null && soil.moisture > 80) warnings.push("Soil moisture is very high; check for waterlogging.");
  const overall = warnings.length === 0 ? "Balanced" : warnings.length <= 2 ? "Needs attention" : "Poor";
  return { nutrients, ph, warnings, notes, overall };
}

/** Crops whose training-data soil range best matches the given soil values. */
export function soilMatches(soil: { N: number; P: number; K: number; ph: number }, profiles: CropProfiles, count = 5): { crop: string; name: string; score: number }[] {
  const features: Features = { ...soil, temperature: 0, humidity: 0, rainfall: 0 };
  return Object.entries(profiles)
    .map(([crop, profile]) => ({ crop, name: cropName(crop), score: groupScore(features, profile, SOIL_FEATURES) }))
    .sort((a, b) => b.score - a.score)
    .slice(0, count);
}
