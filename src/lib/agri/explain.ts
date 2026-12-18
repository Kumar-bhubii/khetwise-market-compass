import { predictProba, type Forest } from "@/lib/ml/forest";
import { DATASET_MEDIAN } from "./limits";
import { FEATURE_KEYS, type Contribution, type Features } from "./types";

/**
 * Explains one prediction by asking the same forest again with one input at a time replaced
 * by its typical (median) value in the training data. The change in the crop's vote share is
 * what that input contributed for this farm. It is a what-if on the real model, not a guess.
 */
export function explainCrops(forest: Forest, features: Features, crops: string[]): Record<string, Contribution[]> {
  const row = FEATURE_KEYS.map((k) => features[k]);
  const base = predictProba(forest, row);
  const index = new Map(forest.classes.map((c, i) => [c, i]));
  const out: Record<string, Contribution[]> = {};
  for (const crop of crops) out[crop] = [];
  FEATURE_KEYS.forEach((feature, f) => {
    const changed = [...row];
    changed[f] = DATASET_MEDIAN[feature];
    const probs = predictProba(forest, changed);
    for (const crop of crops) {
      const i = index.get(crop);
      if (i === undefined) continue;
      out[crop]?.push({ feature, value: features[feature], delta: Math.round(((base[i] ?? 0) - (probs[i] ?? 0)) * 1000) / 10 });
    }
  });
  for (const crop of crops) out[crop]?.sort((a, b) => Math.abs(b.delta) - Math.abs(a.delta));
  return out;
}
