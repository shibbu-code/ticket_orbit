import os
from pathlib import Path

BASE_DIR = Path(__file__).resolve().parent.parent
DATA_DIR = BASE_DIR / "data"
ARTIFACTS_DIR = BASE_DIR / "artifacts"

DATA_DIR.mkdir(parents=True, exist_ok=True)
ARTIFACTS_DIR.mkdir(parents=True, exist_ok=True)

AI_INTERNAL_KEY = os.getenv("AI_INTERNAL_KEY", "ticket_orbit_internal_ai_key_2026")
MODEL_VERSION = os.getenv("MODEL_VERSION", "2.1.0")
DATASET_PATH = DATA_DIR / "historical_railway_bookings.csv"
MODEL_ARTIFACT_PATH = ARTIFACTS_DIR / "ticket_orbit_ml_bundle.joblib"
