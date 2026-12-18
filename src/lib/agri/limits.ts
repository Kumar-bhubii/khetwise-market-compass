import type { FeatureKey } from "./types";

/** Hard validity limits; identical to ml-service/app/schema.py */
export const LIMITS: Record<FeatureKey, [number, number]> = {
  N: [0, 300],
  P: [0, 300],
  K: [0, 400],
  temperature: [-10, 60],
  humidity: [0, 100],
  ph: [0, 14],
  rainfall: [0, 5000],
};

/** Range each feature covers in the training dataset (min, 33rd, 66th percentile, max). */
export const DATASET_BANDS: Record<FeatureKey, { min: number; p20: number; p33: number; p66: number; p80: number; max: number }> = {
  N: { min: 0, p20: 17, p33: 26, p66: 67, p80: 91, max: 140 },
  P: { min: 5, p20: 24, p33: 37, p66: 60, p80: 73, max: 145 },
  K: { min: 5, p20: 19, p33: 23, p66: 44, p80: 52, max: 205 },
  temperature: { min: 8.8, p20: 21.8, p33: 23.8, p66: 27.5, p80: 29.1, max: 43.7 },
  humidity: { min: 14.3, p20: 54.3, p33: 65.1, p66: 84.7, p80: 91, max: 100 },
  ph: { min: 3.5, p20: 5.9, p33: 6.1, p66: 6.7, p80: 7, max: 9.9 },
  rainfall: { min: 20.2, p20: 57.2, p33: 70.9, p66: 110.2, p80: 147.8, max: 298.6 },
};

export const FEATURE_LABELS: Record<FeatureKey, { label: string; unit: string }> = {
  N: { label: "Nitrogen", unit: "kg/ha" },
  P: { label: "Phosphorus", unit: "kg/ha" },
  K: { label: "Potassium", unit: "kg/ha" },
  temperature: { label: "Temperature", unit: "°C" },
  humidity: { label: "Humidity", unit: "%" },
  ph: { label: "Soil pH", unit: "" },
  rainfall: { label: "Rainfall", unit: "mm" },
};

/** Median of each feature over the training dataset; the "typical value" used to explain predictions. */
export const DATASET_MEDIAN: Record<FeatureKey, number> = {
  N: 37,
  P: 51,
  K: 32,
  temperature: 25.6,
  humidity: 80.47,
  ph: 6.43,
  rainfall: 94.87,
};
