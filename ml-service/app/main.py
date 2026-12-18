"""AgriSmart ML prediction API (FastAPI).

Run locally:
    uvicorn app.main:app --reload --port 8000
"""
from __future__ import annotations

import os
from pathlib import Path

import joblib
import numpy as np
from fastapi import Depends, FastAPI, Header, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field

from app.schema import FEATURES, LIMITS

MODEL_PATH = Path(os.getenv("MODEL_PATH", Path(__file__).parent.parent / "model" / "crop_model.joblib"))
API_KEY = os.getenv("ML_API_KEY")  # optional shared key
ALLOWED_ORIGINS = [o.strip() for o in os.getenv("ALLOWED_ORIGINS", "*").split(",") if o.strip()]

app = FastAPI(title="AgriSmart Crop Recommendation API", version="1.0.0")
app.add_middleware(
    CORSMiddleware,
    allow_origins=ALLOWED_ORIGINS,
    allow_methods=["GET", "POST"],
    allow_headers=["*"],
)

_bundle: dict | None = None


def get_bundle() -> dict:
    """Load the trained model once. Fails clearly if it has not been trained."""
    global _bundle
    if _bundle is None:
        if not MODEL_PATH.exists():
            raise HTTPException(
                status_code=503,
                detail="Model file not found. Run `python train.py` first.",
            )
        _bundle = joblib.load(MODEL_PATH)
    return _bundle


def check_key(x_api_key: str | None = Header(default=None)) -> None:
    if API_KEY and x_api_key != API_KEY:
        raise HTTPException(status_code=401, detail="Invalid or missing API key.")


def _field(name: str, description: str):
    lo, hi = LIMITS[name]
    return Field(..., ge=lo, le=hi, description=description, allow_inf_nan=False)


class PredictRequest(BaseModel):
    N: float = _field("N", "Nitrogen content of soil (kg/ha)")
    P: float = _field("P", "Phosphorus content of soil (kg/ha)")
    K: float = _field("K", "Potassium content of soil (kg/ha)")
    temperature: float = _field("temperature", "Temperature (deg C)")
    humidity: float = _field("humidity", "Relative humidity (%)")
    ph: float = _field("ph", "Soil pH")
    rainfall: float = _field("rainfall", "Rainfall (mm)")
    top_k: int = Field(5, ge=1, le=22)


class CropProbability(BaseModel):
    crop: str
    probability: float


class PredictResponse(BaseModel):
    predicted_crop: str
    predictions: list[CropProbability]
    model: str
    trained_at: str | None


@app.get("/health")
def health() -> dict:
    return {"status": "ok", "model_loaded": MODEL_PATH.exists()}


@app.get("/model-info", dependencies=[Depends(check_key)])
def model_info() -> dict:
    bundle = get_bundle()
    return {
        "features": bundle["features"],
        "classes": [str(c) for c in bundle["model"].classes_],
        "metrics": bundle["metrics"],
    }


@app.post("/predict", response_model=PredictResponse, dependencies=[Depends(check_key)])
def predict(body: PredictRequest) -> PredictResponse:
    bundle = get_bundle()
    model = bundle["model"]
    row = np.array([[getattr(body, f) for f in FEATURES]], dtype=np.float64)
    probabilities = model.predict_proba(row)[0]
    order = np.argsort(probabilities)[::-1][: body.top_k]
    predictions = [
        CropProbability(crop=str(model.classes_[i]), probability=round(float(probabilities[i]), 6))
        for i in order
    ]
    return PredictResponse(
        predicted_crop=predictions[0].crop,
        predictions=predictions,
        model="RandomForestClassifier",
        trained_at=bundle["metrics"].get("trained_at"),
    )
