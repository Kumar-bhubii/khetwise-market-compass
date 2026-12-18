import { explainCrops } from "@/lib/agri/explain";
import { FEATURE_KEYS, type Contribution, type Features } from "@/lib/agri/types";
import { predictProba, type Forest } from "./forest";

export interface Prediction {
  crop: string;
  probability: number;
}
export interface PredictionOutcome {
  source: "ml-api" | "built-in";
  note: string;
  /** remote = hosted service answered, fallback = it failed, builtin = no service configured */
  mode: "remote" | "fallback" | "builtin";
  predictions: Prediction[];
}

async function predictRemote(url: string, features: Features): Promise<Prediction[]> {
  const headers: Record<string, string> = { "content-type": "application/json" };
  const key = process.env["ML_API_KEY"];
  if (key) headers["x-api-key"] = key;
  const res = await fetch(`${url.replace(/\/+$/, "")}/predict`, {
    method: "POST",
    headers,
    body: JSON.stringify({ ...features, top_k: 22 }),
    signal: AbortSignal.timeout(8000),
  });
  if (!res.ok) throw new Error(`ML API responded ${res.status}`);
  const body = (await res.json()) as { predictions?: unknown };
  if (!Array.isArray(body.predictions)) throw new Error("ML API returned no predictions");
  const out: Prediction[] = [];
  for (const p of body.predictions as { crop?: unknown; probability?: unknown }[]) {
    if (typeof p.crop === "string" && typeof p.probability === "number") {
      out.push({ crop: p.crop, probability: p.probability });
    }
  }
  if (out.length === 0) throw new Error("ML API returned no usable predictions");
  return out;
}

async function predictBuiltIn(features: Features): Promise<Prediction[]> {
  const mod = await import("./forest.json");
  const forest = mod.default as unknown as Forest;
  const probs = predictProba(
    forest,
    FEATURE_KEYS.map((k) => features[k]),
  );
  return forest.classes
    .map((crop, i) => ({ crop, probability: probs[i] ?? 0 }))
    .sort((a, b) => b.probability - a.probability);
}

/**
 * Uses the separately hosted FastAPI service when ML_API_URL is set, and
 * otherwise (or when it cannot be reached) the exported copy of the same
 * trained Random Forest that ships with the app.
 */
export async function predictCrops(features: Features): Promise<PredictionOutcome> {
  const url = process.env["ML_API_URL"] ?? process.env["VITE_ML_API_URL"];
  if (url) {
    try {
      return {
        source: "ml-api",
        mode: "remote",
        note: "Predicted by the hosted Python ML service (FastAPI + scikit-learn Random Forest).",
        predictions: await predictRemote(url, features),
      };
    } catch (error) {
      console.error("[ml] remote prediction failed, using built-in model", error);
      return {
        source: "built-in",
        mode: "fallback",
        note: "The hosted ML service could not be reached, so the built-in copy of the same trained Random Forest was used.",
        predictions: await predictBuiltIn(features),
      };
    }
  }
  return {
    source: "built-in",
    mode: "builtin",
    note: "Predicted by the built-in copy of the trained Random Forest. No hosted ML service address is configured yet.",
    predictions: await predictBuiltIn(features),
  };
}

/**
 * Per-input contributions for the listed crops, computed on the built-in copy of the forest.
 * The hosted service runs the same trained model, so the explanation holds for both.
 */
export async function explainPredictions(features: Features, crops: string[]): Promise<Record<string, Contribution[]>> {
  const mod = await import("./forest.json");
  return explainCrops(mod.default as unknown as Forest, features, crops);
}
