from datetime import date, datetime, timedelta, timezone
import numpy as np
import pandas as pd
from .dataset_builder import CLASS_CANCEL_BASE, load_or_create_dataset
from .schemas import (
    AvailabilityForecastRequest,
    ConfirmationPredictRequest,
    DemandPredictRequest,
    HistoricalAnalyticsRequest,
    WaitlistTrendRequest,
)

DISCLAIMER = (
    "Probabilistic ML estimate based on synthetic historical baseline and live occupancy signals. "
    "This is NOT a guarantee of ticket confirmation or official railway seat inventory."
)


def _compute_date_features(journey_date_str: str, override_days: int | None = None):
    j_date = date.fromisoformat(journey_date_str)
    today = date.today()
    days_to = override_days if override_days is not None else max(1, (j_date - today).days)
    dow = j_date.strftime("%a").upper()
    is_weekend = 1 if j_date.weekday() >= 4 else 0
    is_peak = 1 if j_date.month in (10, 11, 12) else 0
    return days_to, dow, is_weekend, is_peak


def _historical_baseline_stats(df: pd.DataFrame, train_number: str, src: str, dst: str, cls: str):
    subset = df[
        (df["train_number"].astype(str) == str(train_number))
        & (df["source_station"] == src)
        & (df["destination_station"] == dst)
        & (df["booking_class"] == cls)
    ]
    if len(subset) < 10:
        subset = df[(df["train_number"].astype(str) == str(train_number)) & (df["booking_class"] == cls)]
    if len(subset) < 5:
        subset = df[df["booking_class"] == cls]

    cancel_rate = float(subset["historical_cancel_rate"].median()) if len(subset) else CLASS_CANCEL_BASE.get(cls, 0.15)
    if np.isnan(cancel_rate):
        cancel_rate = CLASS_CANCEL_BASE.get(cls, 0.15)

    avg_booking_count = int(round(float(subset["booking_count"].median()))) if len(subset) else 65
    avg_occ = float(subset["occupancy_ratio"].median()) if len(subset) else 0.82
    avg_wl_mov = float(subset["previous_wl_movement"].median()) if len(subset) else 1.8
    if np.isnan(avg_wl_mov):
        avg_wl_mov = 1.8

    return {
        "sample_count": int(len(subset)),
        "historical_cancel_rate": round(cancel_rate, 4),
        "avg_booking_count": avg_booking_count,
        "avg_occupancy_ratio": round(avg_occ, 4),
        "avg_wl_movement": round(avg_wl_mov, 2),
    }


def predict_confirmation(bundle: dict, req: ConfirmationPredictRequest) -> dict:
    df = load_or_create_dataset()
    src = req.source_station.upper()
    dst = req.destination_station.upper()
    cls = req.booking_class.upper()

    days_to, dow, is_weekend, is_peak = _compute_date_features(req.journey_date, req.days_before_departure)
    base = _historical_baseline_stats(df, req.train_number, src, dst, cls)

    hist_cancel_rate = base["historical_cancel_rate"]
    if req.historical_cancellation_count is not None and req.booking_count:
        hist_cancel_rate = float(np.clip(req.historical_cancellation_count / max(1, req.booking_count), 0.02, 0.45))

    booking_count = req.booking_count if req.booking_count is not None else base["avg_booking_count"]
    occupancy_ratio = req.occupancy_ratio if req.occupancy_ratio is not None else base["avg_occupancy_ratio"]
    prev_wl_mov = req.previous_wl_movement if req.previous_wl_movement is not None else base["avg_wl_movement"]

    features = pd.DataFrame(
        [
            {
                "initial_wl_position": req.current_wl_position,
                "days_before_departure": days_to,
                "booking_count": booking_count,
                "occupancy_ratio": occupancy_ratio,
                "historical_cancel_rate": hist_cancel_rate,
                "previous_wl_movement": prev_wl_mov,
                "is_weekend": is_weekend,
                "is_peak_season": is_peak,
                "train_number": str(req.train_number),
                "source_station": src,
                "destination_station": dst,
                "booking_class": cls,
                "day_of_week": dow,
            }
        ]
    )

    clf_name = bundle["active_classifier_name"]
    clf = bundle["classifiers"][clf_name]
    prob_raw = float(clf.predict_proba(features)[0][1])
    probability_pct = int(round(np.clip(prob_raw * 100.0, 1.0, 99.0)))

    if probability_pct >= 70:
        category = "High"
    elif probability_pct >= 40:
        category = "Medium"
    else:
        category = "Low"

    if prev_wl_mov >= 2.0 and days_to >= 5:
        trend = "Improving Steadily"
    elif req.current_wl_position <= 10 and days_to >= 3:
        trend = "Favorable Movement"
    elif is_weekend or occupancy_ratio > 0.9:
        trend = "High Demand / Slow Clearance"
    else:
        trend = "Moderate Clearance"

    factors = []
    if req.current_wl_position <= 10:
        factors.append(f"Low waiting-list position (WL #{req.current_wl_position}) boosts clearance odds.")
    elif req.current_wl_position >= 25:
        factors.append(f"Deep queue depth (WL #{req.current_wl_position}) lowers confirmation likelihood.")
    else:
        factors.append(f"Moderate queue position (WL #{req.current_wl_position}).")

    factors.append(
        f"Historical {cls} cancellation velocity is {round(hist_cancel_rate * 100, 1)}% (~{prev_wl_mov:.1f} seats/day)."
    )
    if days_to >= 10:
        factors.append(f"{days_to} days remaining before departure leaves ample cancellation window.")
    else:
        factors.append(f"Short lead time ({days_to} days to departure) limits additional cancellations.")
    if is_weekend:
        factors.append("Weekend travel corridor typically reduces late cancellations.")

    return {
        "train_number": str(req.train_number),
        "journey_date": req.journey_date,
        "source_station": src,
        "destination_station": dst,
        "booking_class": cls,
        "current_wl_position": req.current_wl_position,
        "confirmation_probability": probability_pct,
        "category": category,
        "estimated_trend": trend,
        "influencing_factors": factors,
        "model_used": clf_name,
        "model_version": bundle["model_version"],
        "predicted_at": datetime.now(timezone.utc).isoformat(),
        "data_source": "ML Model (Synthetic Historical Baseline + Live Inputs)",
        "disclaimer": DISCLAIMER,
    }


def predict_waitlist_trend(bundle: dict, req: WaitlistTrendRequest) -> dict:
    df = load_or_create_dataset()
    src = req.source_station.upper()
    dst = req.destination_station.upper()
    cls = req.booking_class.upper()
    days_to, _, is_weekend, _ = _compute_date_features(req.journey_date, req.days_before_departure)
    base = _historical_baseline_stats(df, req.train_number, src, dst, cls)

    daily_drop = req.previous_wl_movement if req.previous_wl_movement is not None else base["avg_wl_movement"]
    if is_weekend:
        daily_drop *= 0.85
    daily_drop = max(0.3, daily_drop)

    horizon = min(max(days_to, 3), 10)
    trajectory = []
    pos = float(req.current_wl_position)
    for d in range(horizon + 1):
        trajectory.append(
            {
                "day_step": f"T+{d}d",
                "projected_wl_position": max(0, int(round(pos))),
                "estimated_daily_cancellations": round(daily_drop, 1),
            }
        )
        pos = max(0.0, pos - daily_drop)

    conf = predict_confirmation(
        bundle,
        ConfirmationPredictRequest(
            train_number=req.train_number,
            journey_date=req.journey_date,
            source_station=src,
            destination_station=dst,
            booking_class=cls,
            current_wl_position=req.current_wl_position,
            previous_wl_movement=daily_drop,
            days_before_departure=days_to,
        ),
    )

    return {
        **conf,
        "expected_daily_clearance_rate": round(daily_drop, 2),
        "projected_final_position": trajectory[-1]["projected_wl_position"],
        "trajectory": trajectory,
    }


def predict_demand(bundle: dict, req: DemandPredictRequest) -> dict:
    df = load_or_create_dataset()
    src = req.source_station.upper()
    dst = req.destination_station.upper()
    cls = req.booking_class.upper()
    train_no = str(req.train_number or "22101")

    base = _historical_baseline_stats(df, train_no, src, dst, cls)
    start_d = date.fromisoformat(req.start_date)
    demand_model = bundle["demand_regressor"]
    occ_model = bundle["occupancy_regressor"]

    rows = []
    forecasts = []
    for offset in range(req.days_ahead):
        target_d = start_d + timedelta(days=offset)
        dow = target_d.strftime("%a").upper()
        is_weekend = 1 if target_d.weekday() >= 4 else 0
        is_peak = 1 if target_d.month in (10, 11, 12) else 0
        days_to = max(1, (target_d - date.today()).days)

        rows.append(
            {
                "days_before_departure": days_to,
                "is_weekend": is_weekend,
                "is_peak_season": is_peak,
                "historical_cancel_rate": base["historical_cancel_rate"],
                "train_number": train_no,
                "source_station": src,
                "destination_station": dst,
                "booking_class": cls,
                "day_of_week": dow,
            }
        )

    X_pred = pd.DataFrame(rows)
    pred_demands = demand_model.predict(X_pred)
    pred_occs = occ_model.predict(X_pred)

    for i in range(req.days_ahead):
        target_d = start_d + timedelta(days=i)
        vol = int(max(10, round(float(pred_demands[i]))))
        occ_pct = int(np.clip(round(float(pred_occs[i]) * 100), 25, 100))
        demand_index = int(np.clip(round((vol / 140.0) * 100), 15, 100))
        level = (
            "SURGE"
            if demand_index >= 80
            else "HIGH"
            if demand_index >= 60
            else "MODERATE"
            if demand_index >= 35
            else "LOW"
        )
        forecasts.append(
            {
                "date": target_d.isoformat(),
                "day_of_week": target_d.strftime("%a"),
                "predicted_passenger_demand": vol,
                "predicted_occupancy_pct": occ_pct,
                "demand_index": demand_index,
                "demand_level": level,
            }
        )

    return {
        "train_number": train_no,
        "route": f"{src} -> {dst}",
        "booking_class": cls,
        "model_used": "gradient_boosting_regressor",
        "model_version": bundle["model_version"],
        "forecasts": forecasts,
        "data_source": "Synthetic Historical Demand Baseline",
    }


def forecast_seat_availability(bundle: dict, req: AvailabilityForecastRequest) -> dict:
    demand_res = predict_demand(
        bundle,
        DemandPredictRequest(
            train_number=req.train_number,
            source_station=req.source_station,
            destination_station=req.destination_station,
            start_date=req.start_date,
            days_ahead=req.days_ahead,
            booking_class=req.booking_class,
        ),
    )

    df = load_or_create_dataset()
    base = _historical_baseline_stats(
        df, req.train_number, req.source_station.upper(), req.destination_station.upper(), req.booking_class.upper()
    )
    cancel_buffer_rate = base["historical_cancel_rate"]

    daily_forecast = []
    for idx, item in enumerate(demand_res["forecasts"]):
        pred_occ_ratio = item["predicted_occupancy_pct"] / 100.0
        # For the first date, anchor gently with actual current_occupied_seats
        if idx == 0 and req.current_occupied_seats > 0:
            live_ratio = req.current_occupied_seats / max(1, req.total_seats_in_class)
            pred_occ_ratio = 0.55 * live_ratio + 0.45 * pred_occ_ratio

        est_occupied = int(round(pred_occ_ratio * req.total_seats_in_class))
        est_cancellations = int(round(est_occupied * cancel_buffer_rate * 0.45))
        predicted_free = max(0, req.total_seats_in_class - est_occupied + est_cancellations)
        predicted_free = min(req.total_seats_in_class, predicted_free)

        indicator = (
            "Likely Available"
            if predicted_free >= max(3, int(req.total_seats_in_class * 0.25))
            else "Limited / Tight"
            if predicted_free > 0
            else "High Waitlist Risk"
        )

        daily_forecast.append(
            {
                "date": item["date"],
                "predicted_occupancy_pct": int(round(pred_occ_ratio * 100)),
                "predicted_available_seats": predicted_free,
                "expected_cancellation_releases": est_cancellations,
                "availability_indicator": indicator,
            }
        )

    return {
        "train_number": req.train_number,
        "route": f"{req.source_station.upper()} -> {req.destination_station.upper()}",
        "booking_class": req.booking_class.upper(),
        "total_capacity": req.total_seats_in_class,
        "live_occupied_today": req.current_occupied_seats,
        "forecasts": daily_forecast,
        "disclaimer": "Predicted seat availability is an ML forecast and is separate from confirmed real-time seat inventory.",
    }


def compute_historical_analytics(req: HistoricalAnalyticsRequest) -> dict:
    df = load_or_create_dataset()
    filtered = df.copy()
    if req.train_number:
        filtered = filtered[filtered["train_number"].astype(str) == str(req.train_number)]
    if req.booking_class:
        filtered = filtered[filtered["booking_class"] == req.booking_class.upper()]

    if filtered.empty:
        return {
            "summary": {
                "total_historical_records": 0,
                "avg_cancellation_rate_pct": 0.0,
                "avg_occupancy_pct": 0.0,
                "wl_confirmation_rate_pct": 0.0,
            },
            "popular_routes": [],
            "class_breakdown": [],
            "monthly_trends": [],
            "data_source": "Synthetic Historical Baseline",
        }

    filtered["route"] = filtered["source_station"] + " → " + filtered["destination_station"]
    filtered["month"] = filtered["journey_date"].astype(str).str.slice(0, 7)

    popular_routes_df = (
        filtered.groupby("route", as_index=False)
        .agg(
            bookings=("booking_count", "sum"),
            avg_occupancy=("occupancy_ratio", "mean"),
            confirmation_rate=("confirmation_outcome", "mean"),
            cancellations=("cancellation_count", "sum"),
        )
        .sort_values("bookings", ascending=False)
        .head(8)
    )

    class_df = (
        filtered.groupby("booking_class", as_index=False)
        .agg(
            records=("booking_count", "count"),
            avg_bookings=("booking_count", "mean"),
            avg_occupancy=("occupancy_ratio", "mean"),
            confirmation_rate=("confirmation_outcome", "mean"),
        )
    )

    monthly_df = (
        filtered.groupby("month", as_index=False)
        .agg(
            total_bookings=("booking_count", "sum"),
            total_cancellations=("cancellation_count", "sum"),
            avg_occupancy=("occupancy_ratio", "mean"),
            wl_confirmation_rate=("confirmation_outcome", "mean"),
        )
        .sort_values("month")
    )

    return {
        "summary": {
            "total_historical_records": int(len(filtered)),
            "avg_cancellation_rate_pct": round(float(filtered["historical_cancel_rate"].mean() * 100), 1),
            "avg_occupancy_pct": round(float(filtered["occupancy_ratio"].mean() * 100), 1),
            "wl_confirmation_rate_pct": round(float(filtered["confirmation_outcome"].mean() * 100), 1),
        },
        "popular_routes": [
            {
                "route": r["route"],
                "bookings": int(r["bookings"]),
                "avg_occupancy_pct": round(float(r["avg_occupancy"] * 100), 1),
                "confirmation_rate_pct": round(float(r["confirmation_rate"] * 100), 1),
                "cancellations": int(r["cancellations"]),
            }
            for _, r in popular_routes_df.iterrows()
        ],
        "class_breakdown": [
            {
                "booking_class": r["booking_class"],
                "records": int(r["records"]),
                "avg_bookings": round(float(r["avg_bookings"]), 1),
                "avg_occupancy_pct": round(float(r["avg_occupancy"] * 100), 1),
                "confirmation_rate_pct": round(float(r["confirmation_rate"] * 100), 1),
            }
            for _, r in class_df.iterrows()
        ],
        "monthly_trends": [
            {
                "month": r["month"],
                "total_bookings": int(r["total_bookings"]),
                "total_cancellations": int(r["total_cancellations"]),
                "avg_occupancy_pct": round(float(r["avg_occupancy"] * 100), 1),
                "wl_confirmation_rate_pct": round(float(r["wl_confirmation_rate"] * 100), 1),
            }
            for _, r in monthly_df.iterrows()
        ],
        "data_source": "Synthetic Historical Baseline (2,600 records)",
    }
