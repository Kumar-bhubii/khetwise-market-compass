import type { CropInfo } from "./crops";
import { msg, type FeatureKey, type Msg, type NutrientStatus, type SoilAssessment, type SoilInput } from "./types";

interface Band {
  min: number;
  p10: number;
  mean: number;
  p90: number;
  max: number;
}

function fit(value: number, p: Band): number {
  if (value >= p.p10 && value <= p.p90) return 100;
  const span = Math.max(p.max - p.min, 1e-6);
  if (value < p.p10) {
    if (value >= p.min) return 60 + (40 * (value - p.min)) / Math.max(p.p10 - p.min, 1e-6);
    return Math.max(0, 60 * (1 - (p.min - value) / span));
  }
  if (value <= p.max) return 60 + (40 * (p.max - value)) / Math.max(p.max - p.p90, 1e-6);
  return Math.max(0, 60 * (1 - (value - p.max) / span));
}

function status(value: number, p: Band): NutrientStatus {
  return value < p.p10 ? "low" : value > p.p90 ? "high" : "ok";
}

function preparation(crop: string, info: CropInfo): Msg[] {
  if (crop === "rice") return [msg("prep.rice")];
  if (crop === "maize") return [msg("prep.maize")];
  if (crop === "cotton") return [msg("prep.cotton")];
  if (crop === "jute") return [msg("prep.jute")];
  if (crop === "watermelon" || crop === "muskmelon") return [msg("prep.melon")];
  if (info.category === "Pulse") return [msg("prep.pulse")];
  return [msg("prep.orchard")];
}

/**
 * Soil layer for one crop. Compares the farmer's own readings with the range the crop had in
 * the training data. A reading that was not given stays "not given"; it is never treated as 0.
 * Suggestions are general and carry no fertiliser dose.
 */
export function assessSoil(crop: string, info: CropInfo | undefined, profile: Record<FeatureKey, Band>, soil: SoilInput): SoilAssessment {
  const keys = ["N", "P", "K"] as const;
  const nutrients = keys.map((key) => ({ key, value: soil[key], status: status(soil[key], profile[key]), lo: profile[key].p10, hi: profile[key].p90 }));
  const ph = { value: soil.ph, status: status(soil.ph, profile.ph), lo: profile.ph.p10, hi: profile.ph.p90 };
  const profileFit = (fit(soil.N, profile.N) + fit(soil.P, profile.P) + fit(soil.K, profile.K) + fit(soil.ph, profile.ph)) / 4;
  const soilTypeMatch = info && soil.soilType ? info.soils.includes(soil.soilType) : null;
  const score = Math.round(soilTypeMatch === null ? profileFit : 0.7 * profileFit + 0.3 * (soilTypeMatch ? 100 : 40));

  const improvements: Msg[] = [];
  for (const n of nutrients) {
    if (n.status !== "ok") improvements.push(msg(`soil.imp.${n.key}.${n.status}`, { value: n.value, lo: Math.round(n.lo), hi: Math.round(n.hi) }));
  }
  if (ph.status !== "ok") improvements.push(msg(`soil.imp.ph.${ph.status}`, { value: ph.value, lo: ph.lo.toFixed(1), hi: ph.hi.toFixed(1) }));
  if (soilTypeMatch === false && info) improvements.push(msg("soil.imp.type", { soil: `@soil.${soil.soilType}`, soils: info.soils.map((s) => `@soil.${s}`).join(",") }));
  if (improvements.length === 0) improvements.push(msg("soil.imp.none"));
  improvements.push(msg("soil.imp.test"));

  const water: Msg[] = [];
  if (info) water.push(msg(info.waterMm[0] >= 900 ? "water.high" : info.waterMm[1] <= 500 ? "water.low" : "water.medium", { lo: info.waterMm[0], hi: info.waterMm[1] }));
  if (soil.soilType === "Sandy") water.push(msg("water.sandy"));
  else if (soil.soilType === "Clay" || soil.soilType === "Black") water.push(msg("water.clay"));
  else if (soil.soilType) water.push(msg("water.loam"));
  if (soil.moisture === null) water.push(msg("water.moistureMissing"));
  else if (soil.moisture < 20) water.push(msg("water.dry", { value: soil.moisture }));
  else if (soil.moisture > 80) water.push(msg("water.wet", { value: soil.moisture }));
  else water.push(msg("water.moistureOk", { value: soil.moisture }));

  return {
    score,
    verdict: score >= 75 ? "suitable" : score >= 50 ? "manageable" : "unsuitable",
    nutrients,
    ph,
    soilTypeMatch,
    improvements,
    preparation: info ? preparation(crop, info) : [],
    water,
  };
}
