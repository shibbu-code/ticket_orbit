import sys
from pathlib import Path
import pytest
from fastapi import HTTPException
from pydantic import ValidationError

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))

from app.config import AI_INTERNAL_KEY
from app.dataset_builder import generate_synthetic_historical_dataset
from app.main import (
    api_forecast_availability,
    api_historical_analytics,
    api_model_metrics,
    api_predict_confirmation,
    api_predict_demand,
    api_predict_waitlist_trend,
    verify_internal_key,
)
from app.ml_pipeline import CLASSIFIER_ALL_FEATURES, load_or_train_bundle
from app.schemas import (
    AvailabilityForecastRequest,
    ConfirmationPredictRequest,
    DemandPredictRequest,
    HistoricalAnalyticsRequest,
    WaitlistTrendRequest,
)


def test_dataset_preprocessing_and_no_leakage():
    df = generate_synthetic_historical_dataset(num_rows=600, seed=7)
    assert len(df) == 600
    assert df["historical_cancel_rate"].isna().sum() >= 0
    for forbidden in ("final_wl_position", "confirmation_outcome", "cancellation_count"):
        assert forbidden not in CLASSIFIER_ALL_FEATURES

    bundle = load_or_train_bundle()
    for model_name in ("gradient_boosting", "random_forest", "logistic_regression"):
        m = bundle["classification_metrics"][model_name]
        assert 0.5 <= m["accuracy"] <= 1.0
        assert 0.0 <= m["precision"] <= 1.0
        assert 0.0 <= m["recall"] <= 1.0
        assert 0.0 <= m["f1_score"] <= 1.0
        assert 0.5 <= m["roc_auc"] <= 1.0


def test_confirmation_prediction_and_monotonic_sensitivity():
    d1 = api_predict_confirmation(
        ConfirmationPredictRequest(
            train_number="22101",
            journey_date="2026-12-20",
            source_station="BPL",
            destination_station="R",
            booking_class="3A",
            current_wl_position=2,
            days_before_departure=18,
        )
    )
    assert 1 <= d1["confirmation_probability"] <= 99
    assert d1["category"] in ("High", "Medium", "Low")
    assert "not a guarantee" in d1["disclaimer"].lower()

    d2 = api_predict_confirmation(
        ConfirmationPredictRequest(
            train_number="22101",
            journey_date="2026-12-20",
            source_station="BPL",
            destination_station="R",
            booking_class="3A",
            current_wl_position=50,
            days_before_departure=1,
        )
    )
    assert d1["confirmation_probability"] >= d2["confirmation_probability"]


def test_waitlist_trend_demand_forecast_analytics_and_metrics():
    wl_res = api_predict_waitlist_trend(
        WaitlistTrendRequest(
            train_number="22101",
            journey_date="2026-12-22",
            source_station="ET",
            destination_station="NGP",
            booking_class="3A",
            current_wl_position=12,
            days_before_departure=7,
        )
    )
    assert len(wl_res["trajectory"]) >= 4

    dem_res = api_predict_demand(
        DemandPredictRequest(
            train_number="22101",
            source_station="BPL",
            destination_station="NGP",
            start_date="2026-12-15",
            days_ahead=7,
            booking_class="3A",
        )
    )
    assert len(dem_res["forecasts"]) == 7

    avail_res = api_forecast_availability(
        AvailabilityForecastRequest(
            train_number="22101",
            source_station="BPL",
            destination_station="R",
            booking_class="3A",
            total_seats_in_class=32,
            current_occupied_seats=10,
            start_date="2026-12-15",
            days_ahead=5,
        )
    )
    assert len(avail_res["forecasts"]) == 5

    hist_res = api_historical_analytics(HistoricalAnalyticsRequest())
    assert len(hist_res["popular_routes"]) > 0

    metrics_res = api_model_metrics()
    assert "gradient_boosting" in metrics_res["classification_metrics"]


def test_security_and_invalid_inputs():
    with pytest.raises(HTTPException) as exc_info:
        verify_internal_key("wrong_key")
    assert exc_info.value.status_code == 401

    # Valid key passes cleanly
    verify_internal_key(AI_INTERNAL_KEY)

    with pytest.raises(ValidationError):
        ConfirmationPredictRequest(
            train_number="22101",
            journey_date="2026-12-20",
            source_station="BPL",
            destination_station="R",
            booking_class="INVALID",
            current_wl_position=5,
        )

    with pytest.raises(ValidationError):
        ConfirmationPredictRequest(
            train_number="22101",
            journey_date="2026-12-20",
            source_station="BPL",
            destination_station="R",
            booking_class="3A",
            current_wl_position=0,
        )
