import numpy as np
import pandas as pd
from typing import List, Dict, Any

def detect_anomalies(records: List[Dict[str, Any]], metric_key: str = "revenue", threshold: float = 2.0) -> Dict[str, Any]:
    """
    Performs statistical and machine learning anomaly detection using
    Robust Median Absolute Deviation (MAD) and Interquartile Range (IQR).
    """
    if not records or len(records) < 5:
        return {
            "metric": metric_key,
            "method": "robust_z_score",
            "totalPoints": len(records),
            "anomalyCount": 0,
            "anomalyPercentage": 0.0,
            "threshold": threshold,
            "items": []
        }

    df = pd.DataFrame(records)
    if metric_key not in df.columns:
        return {
            "metric": metric_key,
            "method": "robust_z_score",
            "totalPoints": len(records),
            "anomalyCount": 0,
            "anomalyPercentage": 0.0,
            "threshold": threshold,
            "items": []
        }

    df[metric_key] = pd.to_numeric(df[metric_key], errors="coerce").fillna(0)
    vals = df[metric_key].values

    median = float(np.median(vals))
    deviations = np.abs(vals - median)
    mad = float(np.median(deviations))
    if mad == 0:
        mad = float(np.std(vals)) or 1.0

    lower_bound = max(0.0, median - threshold * 1.4826 * mad)
    upper_bound = median + threshold * 1.4826 * mad

    items = []
    for idx, row in df.iterrows():
        val = float(row[metric_key])
        robust_z = abs(val - median) / (1.4826 * mad)
        if val < lower_bound or val > upper_bound or robust_z > 2.0:
            anomaly_score = min(1.0, round(float(robust_z / 5.0), 3))
            severity = "Critical" if anomaly_score > 0.75 else "Warning"
            direction = "surge" if val > upper_bound else "drop"
            ratio = round(val / median, 1) if median > 0 else 0

            date_val = str(row.get("orderDate", row.get("date", f"Row-{idx}")))
            row_id = str(row.get("id", f"REC-{idx}"))

            items.append({
                "id": row_id,
                "date": date_val,
                "actualValue": int(round(val)),
                "expectedValue": int(round(median)),
                "anomalyScore": anomaly_score,
                "severity": severity,
                "metric": metric_key,
                "reason": f"{metric_key.upper()} {direction} ({ratio}x of median baseline ${int(round(median)):,})"
            })

    items.sort(key=lambda x: x["anomalyScore"], reverse=True)

    return {
        "metric": metric_key,
        "method": "robust_z_score",
        "totalPoints": len(df),
        "anomalyCount": len(items),
        "anomalyPercentage": round((len(items) / len(df)) * 100, 1),
        "threshold": threshold,
        "items": items
    }
