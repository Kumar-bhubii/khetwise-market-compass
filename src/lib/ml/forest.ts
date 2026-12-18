/**
 * Inference for the exported scikit-learn RandomForestClassifier
 * (see ml-service/train.py --export-json). Pure and dependency-free.
 */
export interface ForestTree {
  f: number[];
  t: number[];
  l: number[];
  r: number[];
  v: (number[] | 0)[];
}
export interface Forest {
  features: string[];
  classes: string[];
  trees: ForestTree[];
}

/** Mean of the per-tree leaf class distributions, the same as predict_proba. */
export function predictProba(forest: Forest, x: number[]): number[] {
  const out = new Array<number>(forest.classes.length).fill(0);
  // scikit-learn casts inputs to float32 before comparing with thresholds.
  const row = x.map((v) => Math.fround(v));
  for (const tree of forest.trees) {
    let node = 0;
    for (;;) {
      const feature = tree.f[node] ?? -1;
      if (feature < 0) break;
      const value = row[feature] ?? 0;
      node = value <= (tree.t[node] ?? 0) ? (tree.l[node] ?? 0) : (tree.r[node] ?? 0);
    }
    const leaf = tree.v[node];
    if (Array.isArray(leaf)) {
      for (let i = 0; i < leaf.length; i += 2) {
        const cls = leaf[i] ?? 0;
        out[cls] = (out[cls] ?? 0) + (leaf[i + 1] ?? 0);
      }
    }
  }
  return out.map((v) => v / forest.trees.length);
}
