import { SCORE_KEYS, type ScoreKey, type Scores, type Weights } from "./types";

/**
 * Share of the final score each layer gets. The model already reads N, P, K, pH, temperature,
 * humidity and rainfall, so the soil and weather layers stay small and only add what the model
 * cannot see (soil type, forecast, recent rain). Market counts demand, trend and stability;
 * money is counted once, in profit.
 */
export const DEFAULT_WEIGHTS: Weights = { ml: 40, geo: 20, weather: 10, soil: 10, market: 10, profit: 10 };

export interface Combined {
  /** 0-100, one decimal */
  score: number;
  used: ScoreKey[];
  missing: ScoreKey[];
}

/**
 * Weighted mean over the layers that have a score. A layer without data is left out and the
 * remaining weights are scaled up, so missing data never counts as zero or as a full mark.
 */
export function combine(scores: Scores, weights: Weights): Combined {
  let total = 0;
  let weight = 0;
  const used: ScoreKey[] = [];
  const missing: ScoreKey[] = [];
  for (const key of SCORE_KEYS) {
    const s = scores[key];
    const w = Math.max(0, weights[key]);
    if (s === null) {
      if (w > 0) missing.push(key);
      continue;
    }
    if (w === 0) continue;
    used.push(key);
    total += s * w;
    weight += w;
  }
  return { score: weight > 0 ? Math.round((total / weight) * 10) / 10 : 0, used, missing };
}

/** 100 between lo and hi, falling to 30 at the tolerated limits and to 0 five units beyond them. */
export function rangeFit(value: number, [min, lo, hi, max]: [number, number, number, number]): number {
  if (value >= lo && value <= hi) return 100;
  if (value < lo) {
    if (value >= min) return Math.round(30 + (70 * (value - min)) / Math.max(lo - min, 1e-6));
    return Math.round(Math.max(0, 30 * (1 - (min - value) / 5)));
  }
  if (value <= max) return Math.round(30 + (70 * (max - value)) / Math.max(max - hi, 1e-6));
  return Math.round(Math.max(0, 30 * (1 - (value - max) / 5)));
}
