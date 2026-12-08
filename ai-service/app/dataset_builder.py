from datetime import date, timedelta
import numpy as np
import pandas as pd
from .config import DATASET_PATH

# Synthetic demo baseline aligned strictly with Part 1 trains & stations
CORRIDOR_TEMPLATES = [
    ("22101", "BPL", "ET", 0.52),
    ("22101", "ET", "NGP", 0.74),
    ("22101", "NGP", "R", 0.68),
    ("22101", "BPL", "R", 0.85),
    ("22101", "BPL", "BSP", 0.79),
    ("12061", "BPL", "ET", 0.48),
    ("12061", "ET", "NGP", 0.63),
    ("12061", "BPL", "R", 0.71),
    ("12952", "NDLS", "BPL", 0.88),
    ("12952", "BPL", "NGP", 0.76),
    ("12952", "NDLS", "NGP", 0.91),
    ("11078", "NDLS", "BPL", 0.72),
    ("11078", "BPL", "PUNE", 0.81),
    ("11078", "PUNE", "CSMT", 0.69),
    ("12608", "SBC", "MAS", 0.84),
    ("12608", "MAS", "NGP", 0.73),
    ("12608", "NGP", "BPL", 0.62),
]

CLASSES_BY_TRAIN = {
    "22101": ["2A", "3A", "SL"],
    "12061": ["1A", "2A", "CC"],
    "12952": ["1A", "2A", "3A"],
    "11078": ["2A", "3A", "SL"],
    "12608": ["2A", "3A", "CC", "SL"],
}

CLASS_CANCEL_BASE = {
    "SL": 0.19,
    "3A": 0.16,
    "CC": 0.15,
    "2A": 0.12,
    "1A": 0.08,
}


def generate_synthetic_historical_dataset(num_rows: int = 2600, seed: int = 42) -> pd.DataFrame:
    """
    Generates a structured synthetic railway booking & waiting-list dataset.
    Explicitly marked as synthetic demo data used to train Part 2 ML models.
    """
    rng = np.random.default_rng(seed)
    start_day = date(2026, 6, 1)

    records = []
    for i in range(num_rows):
        train_no, src, dst, base_demand = CORRIDOR_TEMPLATES[i % len(CORRIDOR_TEMPLATES)]
        cls = rng.choice(CLASSES_BY_TRAIN[train_no])

        day_offset = int(rng.integers(0, 185))
        j_date = start_day + timedelta(days=day_offset)
        dow = j_date.weekday()  # 0=Mon .. 6=Sun
        is_weekend = 1 if dow >= 4 else 0
        is_peak = 1 if j_date.month in (10, 11, 12) else 0

        days_before_departure = int(rng.integers(1, 46))
        initial_wl = int(rng.integers(1, 56))

        # Historical route/class cancellation tendencies
        hist_cancel_rate = float(
            np.clip(
                CLASS_CANCEL_BASE[cls]
                + rng.normal(0.0, 0.03)
                - (0.04 if is_weekend else 0.0)
                - (0.03 if is_peak else 0.0),
                0.03,
                0.38,
            )
        )

        # Booking volume & occupancy at prediction time (train-wide class pool)
        booking_count = int(
            np.clip(
                round(130 * base_demand + (25 if is_weekend else 0) + (20 if is_peak else 0) + rng.normal(0, 12)),
                55,
                240,
            )
        )
        occupancy_ratio = float(
            np.clip(
                0.70 + 0.22 * base_demand + (0.04 if is_weekend else 0.0) - (days_before_departure * 0.003) + rng.normal(0, 0.04),
                0.50,
                1.0,
            )
        )

        # Observable recent WL movement velocity prior to prediction timestamp (seats/day)
        prev_wl_movement = float(
            np.clip(
                (hist_cancel_rate * booking_count * 0.16) + rng.normal(0.5, 0.7),
                0.3,
                7.5,
            )
        )

        # True latent cancellation count over remaining horizon (used for outcome simulation)
        expected_cancels = (
            hist_cancel_rate * booking_count * (0.55 + 0.025 * min(days_before_departure, 35))
            + prev_wl_movement * 1.8
            - (3.5 if is_weekend else 0.0)
            - (3.0 if is_peak else 0.0)
        )
        cancellation_count = int(max(0, round(expected_cancels + rng.normal(0, 3.5))))
        final_wl = max(0, initial_wl - cancellation_count)

        # Logistic outcome probability with realistic noise
        logit = (
            1.8
            + 0.16 * (cancellation_count - initial_wl)
            + 0.05 * days_before_departure
            + 0.22 * prev_wl_movement
            - 1.2 * (occupancy_ratio - 0.82)
            - 0.35 * is_weekend
        )
        prob_confirm = 1.0 / (1.0 + np.exp(-np.clip(logit, -8, 8)))
        confirmed = 1 if (final_wl == 0 or rng.random() < prob_confirm * 0.88) and initial_wl <= cancellation_count + 5 else 0
        if final_wl == 0:
            confirmed = 1

        # Introduce ~2% realistic missing values in non-key historical features to test imputation
        hist_cancel_rate_val = np.nan if rng.random() < 0.02 else round(hist_cancel_rate, 4)
        prev_wl_mov_val = np.nan if rng.random() < 0.02 else round(prev_wl_movement, 2)

        records.append(
            {
                "train_number": train_no,
                "source_station": src,
                "destination_station": dst,
                "journey_date": j_date.isoformat(),
                "booking_class": cls,
                "initial_wl_position": initial_wl,
                "final_wl_position": final_wl,
                "cancellation_count": cancellation_count,
                "booking_count": booking_count,
                "confirmation_outcome": confirmed,
                "days_before_departure": days_before_departure,
                "day_of_week": j_date.strftime("%a").upper(),
                "is_weekend": is_weekend,
                "is_peak_season": is_peak,
                "historical_cancel_rate": hist_cancel_rate_val,
                "previous_wl_movement": prev_wl_mov_val,
                "occupancy_ratio": round(occupancy_ratio, 4),
                "data_origin": "SYNTHETIC_DEMO",
            }
        )

    df = pd.DataFrame(records)
    df.to_csv(DATASET_PATH, index=False)
    return df


def load_or_create_dataset() -> pd.DataFrame:
    if DATASET_PATH.exists():
        return pd.read_csv(DATASET_PATH)
    return generate_synthetic_historical_dataset()
