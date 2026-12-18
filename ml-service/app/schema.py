"""Shared feature definitions for training and serving."""

FEATURES = ["N", "P", "K", "temperature", "humidity", "ph", "rainfall"]
TARGET = "label"

# Hard validity limits (physical plausibility), used for both dataset
# validation and API input validation.
LIMITS = {
    "N": (0.0, 300.0),            # kg/ha
    "P": (0.0, 300.0),            # kg/ha
    "K": (0.0, 400.0),            # kg/ha
    "temperature": (-10.0, 60.0),  # deg C
    "humidity": (0.0, 100.0),      # %
    "ph": (0.0, 14.0),
    "rainfall": (0.0, 5000.0),     # mm
}
