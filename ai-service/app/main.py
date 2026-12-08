from fastapi import Depends, FastAPI, Header, HTTPException, status
from .config import AI_INTERNAL_KEY
from .ml_pipeline import load_or_train_bundle, train_and_evaluate_models
from .predictor import (
    compute_historical_analytics,
    forecast_seat_availability,
    predict_confirmation,
    predict_demand,
    predict_waitlist_trend,
)
from .schemas import (
    AvailabilityForecastRequest,
    ConfirmationPredictRequest,
    DemandPredictRequest,
    HistoricalAnalyticsRequest,
    WaitlistTrendRequest,
)

ml_state = {"bundle": None}


def get_bundle() -> dict:
    if ml_state["bundle"] is None:
        ml_state["bundle"] = load_or_train_bundle()
    return ml_state["bundle"]


def verify_internal_key(x_internal_service_key: str = Header(default="")):
    if x_internal_service_key != AI_INTERNAL_KEY:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid or missing X-Internal-Service-Key.",
        )


app = FastAPI(
    title="Ticket Orbit Part 2 — AI & Intelligent Prediction Service",
    version="2.1.0",
)


@app.on_event("startup")
def startup_warm_model():
    get_bundle()


@app.get("/health")
def health():
    bundle = get_bundle()
    return {
        "status": "UP",
        "service": "ticket-orbit-ai-ml",
        "model_version": bundle["model_version"],
        "active_classifier": bundle["active_classifier_name"],
        "trained_at": bundle["trained_at"],
    }


@app.post("/predict/confirmation", dependencies=[Depends(verify_internal_key)])
def api_predict_confirmation(req: ConfirmationPredictRequest):
    return predict_confirmation(get_bundle(), req)


@app.post("/predict/waitlist-trend", dependencies=[Depends(verify_internal_key)])
def api_predict_waitlist_trend(req: WaitlistTrendRequest):
    return predict_waitlist_trend(get_bundle(), req)


@app.post("/predict/demand", dependencies=[Depends(verify_internal_key)])
def api_predict_demand(req: DemandPredictRequest):
    return predict_demand(get_bundle(), req)


@app.post("/predict/availability-forecast", dependencies=[Depends(verify_internal_key)])
def api_forecast_availability(req: AvailabilityForecastRequest):
    return forecast_seat_availability(get_bundle(), req)


@app.post("/analytics/historical", dependencies=[Depends(verify_internal_key)])
def api_historical_analytics(req: HistoricalAnalyticsRequest):
    return compute_historical_analytics(req)


@app.get("/models/metrics", dependencies=[Depends(verify_internal_key)])
def api_model_metrics():
    bundle = get_bundle()
    return {
        "model_version": bundle["model_version"],
        "trained_at": bundle["trained_at"],
        "active_classifier_name": bundle["active_classifier_name"],
        "dataset_summary": bundle["dataset_summary"],
        "classification_metrics": bundle["classification_metrics"],
        "regression_metrics": bundle["regression_metrics"],
        "data_disclosure": bundle["data_disclosure"],
    }


@app.post("/models/retrain", dependencies=[Depends(verify_internal_key)])
def api_retrain_models():
    bundle = train_and_evaluate_models(force_regenerate_data=False)
    ml_state["bundle"] = bundle
    return {
        "status": "retrained",
        "model_version": bundle["model_version"],
        "trained_at": bundle["trained_at"],
        "active_classifier_name": bundle["active_classifier_name"],
        "classification_metrics": bundle["classification_metrics"],
        "regression_metrics": bundle["regression_metrics"],
    }
