"""Train the AgriSmart crop recommendation model.

Usage:
    python train.py                       # trains from data/crop_recommendation.csv
    python train.py --data path/to.csv    # custom dataset location
    python train.py --export-json out.json --export-profiles profiles.json

Outputs (in ./model):
    crop_model.joblib   trained RandomForestClassifier + metadata
    metrics.json        evaluation on the held-out test split
    crop_profiles.json  per-crop feature statistics from the dataset
"""
from __future__ import annotations

import argparse
import json
import sys
from datetime import datetime, timezone
from pathlib import Path

import joblib
import numpy as np
import pandas as pd
import sklearn
from sklearn.ensemble import RandomForestClassifier
from sklearn.metrics import (
    accuracy_score,
    classification_report,
    precision_recall_fscore_support,
)
from sklearn.model_selection import StratifiedKFold, cross_val_score, train_test_split

from app.schema import FEATURES, LIMITS, TARGET

ROOT = Path(__file__).parent
DEFAULT_DATA = ROOT / "data" / "crop_recommendation.csv"
MODEL_DIR = ROOT / "model"
RANDOM_STATE = 42


def load_and_validate(path: Path) -> pd.DataFrame:
    if not path.exists():
        sys.exit(
            f"Dataset not found at {path}.\n"
            "Place a CSV with the columns "
            f"{', '.join(FEATURES + [TARGET])} there, or pass --data <file>."
        )
    df = pd.read_csv(path)
    missing = [c for c in FEATURES + [TARGET] if c not in df.columns]
    if missing:
        sys.exit(f"Dataset is missing required columns: {missing}")

    before = len(df)
    df = df[FEATURES + [TARGET]].copy()
    for col in FEATURES:
        df[col] = pd.to_numeric(df[col], errors="coerce")
    df[TARGET] = df[TARGET].astype(str).str.strip().str.lower()
    df = df.dropna()
    df = df[df[TARGET] != ""]
    for col, (lo, hi) in LIMITS.items():
        df = df[(df[col] >= lo) & (df[col] <= hi)]
    df = df.drop_duplicates()
    dropped = before - len(df)
    print(f"Loaded {before} rows, kept {len(df)} after validation ({dropped} dropped).")

    counts = df[TARGET].value_counts()
    too_small = counts[counts < 5]
    if len(too_small):
        sys.exit(f"These classes have fewer than 5 samples: {too_small.to_dict()}")
    return df.reset_index(drop=True)


def crop_profiles(df: pd.DataFrame) -> dict:
    profiles: dict[str, dict] = {}
    for crop, group in df.groupby(TARGET):
        profiles[str(crop)] = {
            feature: {
                "min": round(float(group[feature].min()), 3),
                "p10": round(float(group[feature].quantile(0.10)), 3),
                "mean": round(float(group[feature].mean()), 3),
                "p90": round(float(group[feature].quantile(0.90)), 3),
                "max": round(float(group[feature].max()), 3),
            }
            for feature in FEATURES
        }
    return profiles


def export_forest_json(model: RandomForestClassifier, path: Path) -> None:
    """Compact, dependency-free export of the fitted forest.

    Each tree stores parallel arrays. For a split node, feature >= 0 and
    left/right are child indices. For a leaf, feature == -1 and `leaf`
    holds [class_index, probability, ...] pairs (only non-zero classes).
    Prediction = mean of leaf probability vectors over all trees, which is
    exactly what RandomForestClassifier.predict_proba computes.
    """
    trees = []
    for est in model.estimators_:
        t = est.tree_
        feature, threshold, left, right, leaf = [], [], [], [], []
        for i in range(t.node_count):
            is_leaf = t.children_left[i] == -1
            feature.append(-1 if is_leaf else int(t.feature[i]))
            # float64 repr keeps the split exact
            threshold.append(0 if is_leaf else float(t.threshold[i]))
            left.append(int(t.children_left[i]))
            right.append(int(t.children_right[i]))
            if is_leaf:
                values = t.value[i][0]
                probs = values / values.sum()
                pairs: list[float] = []
                for cls, p in enumerate(probs):
                    if p > 0:
                        pairs.extend([cls, round(float(p), 6)])
                leaf.append(pairs)
            else:
                leaf.append(0)
        trees.append({"f": feature, "t": threshold, "l": left, "r": right, "v": leaf})
    payload = {
        "features": FEATURES,
        "classes": [str(c) for c in model.classes_],
        "trees": trees,
    }
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(json.dumps(payload, separators=(",", ":")))
    print(f"Exported forest to {path} ({path.stat().st_size / 1024:.0f} KB)")


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("--data", type=Path, default=DEFAULT_DATA)
    parser.add_argument("--trees", type=int, default=100)
    parser.add_argument("--test-size", type=float, default=0.2)
    parser.add_argument("--export-json", type=Path, default=None)
    parser.add_argument("--export-profiles", type=Path, default=None)
    args = parser.parse_args()

    df = load_and_validate(args.data)
    X = df[FEATURES].to_numpy(dtype=np.float64)
    y = df[TARGET].to_numpy()

    X_train, X_test, y_train, y_test = train_test_split(
        X, y, test_size=args.test_size, stratify=y, random_state=RANDOM_STATE
    )

    model = RandomForestClassifier(
        n_estimators=args.trees, random_state=RANDOM_STATE, n_jobs=-1
    )
    model.fit(X_train, y_train)

    y_pred = model.predict(X_test)
    accuracy = accuracy_score(y_test, y_pred)
    precision, recall, f1, _ = precision_recall_fscore_support(
        y_test, y_pred, average="macro", zero_division=0
    )
    cv = cross_val_score(
        RandomForestClassifier(
            n_estimators=args.trees, random_state=RANDOM_STATE, n_jobs=-1
        ),
        X_train,
        y_train,
        cv=StratifiedKFold(n_splits=5, shuffle=True, random_state=RANDOM_STATE),
        scoring="accuracy",
    )
    report = classification_report(y_test, y_pred, output_dict=True, zero_division=0)

    metrics = {
        "model": "RandomForestClassifier",
        "n_estimators": args.trees,
        "random_state": RANDOM_STATE,
        "sklearn_version": sklearn.__version__,
        "trained_at": datetime.now(timezone.utc).isoformat(timespec="seconds"),
        "dataset": {
            "file": args.data.name,
            "rows_used": int(len(df)),
            "train_rows": int(len(X_train)),
            "test_rows": int(len(X_test)),
            "classes": int(len(model.classes_)),
        },
        "test": {
            "accuracy": round(float(accuracy), 4),
            "precision_macro": round(float(precision), 4),
            "recall_macro": round(float(recall), 4),
            "f1_macro": round(float(f1), 4),
        },
        "cross_validation": {
            "folds": 5,
            "accuracy_mean": round(float(cv.mean()), 4),
            "accuracy_std": round(float(cv.std()), 4),
        },
        "feature_importance": {
            f: round(float(v), 4) for f, v in zip(FEATURES, model.feature_importances_)
        },
        "per_class": {
            k: {m: round(float(v[m]), 4) for m in ("precision", "recall", "f1-score")}
            for k, v in report.items()
            if k in set(model.classes_)
        },
    }

    MODEL_DIR.mkdir(exist_ok=True)
    joblib.dump(
        {"model": model, "features": FEATURES, "metrics": metrics},
        MODEL_DIR / "crop_model.joblib",
    )
    (MODEL_DIR / "metrics.json").write_text(json.dumps(metrics, indent=2))
    profiles = crop_profiles(df)
    (MODEL_DIR / "crop_profiles.json").write_text(json.dumps(profiles, indent=2))

    print(json.dumps(metrics["test"], indent=2))
    print(f"5-fold CV accuracy: {cv.mean():.4f} +/- {cv.std():.4f}")
    print(f"Saved model to {MODEL_DIR / 'crop_model.joblib'}")

    if args.export_json:
        export_forest_json(model, args.export_json)
    if args.export_profiles:
        args.export_profiles.parent.mkdir(parents=True, exist_ok=True)
        args.export_profiles.write_text(json.dumps(profiles, separators=(",", ":")))


if __name__ == "__main__":
    main()
