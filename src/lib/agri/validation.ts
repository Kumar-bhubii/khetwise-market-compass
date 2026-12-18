import { z } from "zod";
import { LIMITS, FEATURE_LABELS } from "./limits";
import type { FeatureKey } from "./types";

function bounded(key: FeatureKey) {
  const [lo, hi] = LIMITS[key];
  const label = FEATURE_LABELS[key].label;
  return z
    .number({ error: `${label} is required` })
    .refine((v) => Number.isFinite(v), `${label} must be a number`)
    .refine((v) => v >= lo && v <= hi, `${label} must be between ${lo} and ${hi}`);
}

export const locationSchema = z.object({
  farmName: z.string().trim().max(80),
  state: z.string().trim().min(1, "State is required").max(60),
  district: z.string().trim().min(1, "District is required").max(60),
  village: z.string().trim().max(80),
  latitude: z.number().min(-90).max(90).nullable(),
  longitude: z.number().min(-180).max(180).nullable(),
});

export const soilSchema = z.object({
  N: bounded("N"),
  P: bounded("P"),
  K: bounded("K"),
  ph: bounded("ph"),
  soilType: z.string().trim().max(30),
  moisture: z.number().min(0).max(100).nullable(),
  soilTemperature: z.number().min(-10).max(60).nullable(),
});

export const climateSchema = z.object({
  temperature: bounded("temperature"),
  humidity: bounded("humidity"),
  rainfall: bounded("rainfall"),
  source: z.enum(["live", "manual"]),
});

export const recommendationInputSchema = z.object({
  location: locationSchema,
  soil: soilSchema,
  climate: climateSchema,
});

export const weatherQuerySchema = z.object({
  state: z.string().trim().max(60),
  district: z.string().trim().max(60),
  village: z.string().trim().max(80),
  latitude: z.number().min(-90).max(90).nullable(),
  longitude: z.number().min(-180).max(180).nullable(),
});

/** Parses a form text field into a number, or null when blank or not numeric. */
export function toNumber(text: string): number | null {
  const t = text.trim();
  if (t === "") return null;
  const n = Number(t);
  return Number.isFinite(n) ? n : null;
}
