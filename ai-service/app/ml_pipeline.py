from datetime import datetime, timezone
import joblib
import numpy as np
import pandas as pd
from sklearn.compose import ColumnTransformer
from sklearn.ensemble import (
    GradientBoostingClassifier,
    GradientBoostingRegressor,
    RandomForestClassifier,
    RandomForestRegressor,
)
from sklearn.impute import SimpleImputer
from sklearn.linear_model import LogisticRegression
from sklearn.metrics import (
    accuracy_score,
    confusion_matrix,
    f1_score,
    mean_absolute_error,
    precision_score,
    r2_score,
    recall_score,
    roc_auc_score,
    root_mean_squared_error,
)
from sklearn.model_selection import train_test_split
from sklearn.pipeline import Pipeline
from sklearn.preprocessing import OneHotEncoder, StandardScaler

from .config import MODEL_ARTIFACT_PATH, MODEL_VERSION
from .dataset_builder import generate_synthetic_historical_dataset, load_or_create_dataset

# Strictly pre-prediction observable features (NO final_wl_position, NO cancellation_count outcome, NO confirmation_outcome)
CLASSIFIER_NUMERIC_FEATURES = [
    "initial_wl_position",
    "days_before_departure",
    "booking_count",
    "occupancy_ratio",
    "historical_cancel_rate",
    "previous_wl_movement",
    "is_weekend",
    "is_peak_season",
]
CLASSIFIER_CATEGORICAL_FEATURES = [
    "train_number",
    "source_station",
    "destination_station",
    "booking_class",
    "day_of_week",
]
CLASSIFIER_ALL_FEATURES = CLASSIFIER_NUMERIC_FEATURES + CLASSIFIER_CATEGORICAL_FEATURES

REGRESSOR_NUMERIC_FEATURES = [
    "days_before_departure",
    "is_weekend",
    "is_peak_season",
    "historical_cancel_rate",
]
REGRESSOR_CATEGORICAL_FEATURES = [
    "train_number",
    "source_station",
    "destination_station",
    "booking_class",
    "day_of_week",
]
REGRESSOR_ALL_FEATURES = REGRESSOR_NUMERIC_FEATURES + REGRESSOR_CATEGORICAL_FEATURES


def _build_preprocessor(numeric_cols, categorical_cols):
    return ColumnTransformer(
        transformers=[
            (
                "num",
                Pipeline(
                    steps=[
                        ("imputer", SimpleImputer(strategy="median")),
                        ("scaler", StandardScaler()),
                    ]
                ),
                numeric_cols,
            ),
            (
                "cat",
                Pipeline(
                    steps=[
                        ("imputer", SimpleImputer(strategy="most_frequent")),
                        ("encoder", OneHotEncoder(handle_unknown="ignore", sparse_output=False)),
                    ]
                ),
                categorical_cols,
            ),
        ]
    )


def train_and_evaluate_models(force_regenerate_data: bool = False) -> dict:
    df = (
        generate_synthetic_historical_dataset()
        if force_regenerate_data
        else load_or_create_dataset()
    )

    # Guard against accidental leakage columns ever entering X
    for forbidden in ("final_wl_position", "confirmation_outcome", "cancellation_count"):
        assert forbidden not in CLASSIFIER_ALL_FEATURES, f"Data leakage detected: {forbidden}"

    X_cls = df[CLASSIFIER_ALL_FEATURES].copy()
    y_cls = df["confirmation_outcome"].astype(int)

    X_train, X_test, y_train, y_test = train_test_split(
        X_cls, y_cls, test_size=0.2, stratify=y_cls, random_state=42
    )

    candidates = {
        "gradient_boosting": GradientBoostingClassifier(
            n_estimators=120, learning_rate=0.08, max_depth=4, random_state=42
        ),
        "random_forest": RandomForestClassifier(
            n_estimators=150, max_depth=10, min_samples_leaf=3, random_state=42
        ),
        "logistic_regression": LogisticRegression(max_iter=1000, random_state=42),
    }

    trained_classifiers = {}
    classification_metrics = {}
    best_model_name = None
    best_roc_auc = -1.0

    for name, estimator in candidates.items():
        pipe = Pipeline(
            steps=[
                ("prep", _build_preprocessor(CLASSIFIER_NUMERIC_FEATURES, CLASSIFIER_CATEGORICAL_FEATURES)),
                ("model", estimator),
            ]
        )
        pipe.fit(X_train, y_train)
        y_pred = pipe.predict(X_test)
        y_prob = pipe.predict_proba(X_test)[:, 1]

        cm = confusion_matrix(y_test, y_pred).tolist()
        metrics = {
            "model_name": name,
            "accuracy": round(float(accuracy_score(y_test, y_pred)), 4),
            "precision": round(float(precision_score(y_test, y_pred, zero_division=0)), 4),
            "recall": round(float(recall_score(y_test, y_pred, zero_division=0)), 4),
            "f1_score": round(float(f1_score(y_test, y_pred, zero_division=0)), 4),
            "roc_auc": round(float(roc_auc_score(y_test, y_prob)), 4),
            "confusion_matrix": cm,
        }
        trained_classifiers[name] = pipe
        classification_metrics[name] = metrics

        if metrics["roc_auc"] > best_roc_auc:
            best_roc_auc = metrics["roc_auc"]
            best_model_name = name

    # Train Passenger Demand Regressor & Seat Occupancy Regressor
    X_reg = df[REGRESSOR_ALL_FEATURES].copy()
    y_demand = df["booking_count"].astype(float)
    y_occ = df["occupancy_ratio"].astype(float)

    Xr_train, Xr_test, yd_train, yd_test, yo_train, yo_test = train_test_split(
        X_reg, y_demand, y_occ, test_size=0.2, random_state=42
    )

    demand_pipe = Pipeline(
        steps=[
            ("prep", _build_preprocessor(REGRESSOR_NUMERIC_FEATURES, REGRESSOR_CATEGORICAL_FEATURES)),
            ("model", GradientBoostingRegressor(n_estimators=110, learning_rate=0.08, random_state=42)),
        ]
    )
    demand_pipe.fit(Xr_train, yd_train)
    yd_pred = demand_pipe.predict(Xr_test)

    occupancy_pipe = Pipeline(
        steps=[
            ("prep", _build_preprocessor(REGRESSOR_NUMERIC_FEATURES, REGRESSOR_CATEGORICAL_FEATURES)),
            ("model", RandomForestRegressor(n_estimators=120, max_depth=9, random_state=42)),
        ]
    )
    occupancy_pipe.fit(Xr_train, yo_train)
    yo_pred = occupancy_pipe.predict(Xr_test)

    regression_metrics = {
        "demand_regressor": {
            "model_name": "gradient_boosting_regressor",
            "mae": round(float(mean_absolute_error(yd_test, yd_pred)), 4),
            "rmse": round(float(root_mean_squared_error(yd_test, yd_pred)), 4),
            "r2_score": round(float(r2_score(yd_test, yd_pred)), 4),
        },
        "occupancy_regressor": {
            "model_name": "random_forest_regressor",
            "mae": round(float(mean_absolute_error(yo_test, yo_pred)), 4),
            "rmse": round(float(root_mean_squared_error(yo_test, yo_pred)), 4),
            "r2_score": round(float(r2_score(yo_test, yo_pred)), 4),
        },
    }

    bundle = {
        "model_version": MODEL_VERSION,
        "trained_at": datetime.now(timezone.utc).isoformat(),
        "data_disclosure": "Trained on structured synthetic historical railway baseline (2,600 records) merged with live operational inputs. Predictions are probabilistic estimates, never guarantees.",
        "dataset_summary": {
            "total_records": int(len(df)),
            "train_split_size": int(len(X_train)),
            "test_split_size": int(len(X_test)),
            "confirmation_rate": round(float(y_cls.mean()), 4),
            "missing_values_imputed": int(df[CLASSIFIER_ALL_FEATURES].isna().sum().sum()),
        },
        "active_classifier_name": best_model_name,
        "classifiers": trained_classifiers,
        "demand_regressor": demand_pipe,
        "occupancy_regressor": occupancy_pipe,
        "classification_metrics": classification_metrics,
        "regression_metrics": regression_metrics,
    }

    joblib.dump(bundle, MODEL_ARTIFACT_PATH)
    return bundle


def load_or_train_bundle() -> dict:
    if MODEL_ARTIFACT_PATH.exists():
        return joblib.load(MODEL_ARTIFACT_PATH)
    return train_and_evaluate_models()
