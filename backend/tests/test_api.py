import pytest
from fastapi.testclient import TestClient
from backend.main import app
from backend.ml.anomaly import detect_anomalies
from backend.ml.forecast import forecast_sales
from backend.ml.rfm import calculate_rfm_segments
from backend.ml.churn import predict_churn

client = TestClient(app)

def test_health_check():
    response = client.get("/health")
    assert response.status_code == 200
    data = response.json()
    assert data["status"] == "healthy"
    assert "mlModels" in data

def test_auth_validation():
    # Attempt registration with missing fields
    response = client.post("/api/auth/register", json={"email": "invalid"})
    assert response.status_code == 422

def test_ml_anomaly_detection_logic():
    sample_records = [
        {"id": "1", "revenue": 1000, "orderDate": "2025-01-01"},
        {"id": "2", "revenue": 1100, "orderDate": "2025-01-02"},
        {"id": "3", "revenue": 1050, "orderDate": "2025-01-03"},
        {"id": "4", "revenue": 1150, "orderDate": "2025-01-04"},
        {"id": "5", "revenue": 1200, "orderDate": "2025-01-05"},
        {"id": "6", "revenue": 9500, "orderDate": "2025-01-06"}, # Clear statistical anomaly
    ]
    res = detect_anomalies(sample_records, metric_key="revenue", threshold=2.0)
    assert res["totalPoints"] == 6
    assert res["anomalyCount"] >= 1
    flagged = [item for item in res["items"] if item["id"] == "6"]
    assert len(flagged) == 1
    assert flagged[0]["severity"] == "Critical"

def test_ml_sales_forecasting_logic():
    sample_records = [
        {"revenue": 500 + i * 20, "orderDate": f"2025-01-{i+1:02d}"}
        for i in range(15)
    ]
    res = forecast_sales(sample_records, horizon_days=7, metric_key="revenue")
    assert res["horizonDays"] == 7
    assert len(res["points"]) > 0
    assert "mae" in res["metrics"]
    assert "rmse" in res["metrics"]
    assert "r2" in res["metrics"]

def test_ml_rfm_logic():
    sample_records = [
        {"customerId": "C1", "customerName": "Acme Corp", "revenue": 5000, "orderDate": "2025-01-20"},
        {"customerId": "C1", "customerName": "Acme Corp", "revenue": 6000, "orderDate": "2025-01-22"},
        {"customerId": "C2", "customerName": "Beta LLC", "revenue": 400, "orderDate": "2024-05-10"},
    ]
    res = calculate_rfm_segments(sample_records)
    assert res["totalCustomers"] == 2
    assert len(res["segments"]) == 6
    assert len(res["topCustomers"]) == 2

def test_ml_churn_prediction_logic():
    sample_records = [
        {
            "customerId": "C-HIGH",
            "customerName": "High Risk Inc",
            "revenue": 300,
            "orderDate": "2024-01-01",
            "supportTickets": 8,
            "satisfactionScore": 1.5,
            "customerTenureMonths": 4
        },
        {
            "customerId": "C-LOW",
            "customerName": "Loyal Partner",
            "revenue": 8000,
            "orderDate": "2025-01-25",
            "supportTickets": 0,
            "satisfactionScore": 4.9,
            "customerTenureMonths": 36
        }
    ]
    res = predict_churn(sample_records)
    assert res["totalAnalyzed"] == 2
    high_risk = next(c for c in res["customers"] if c["customerId"] == "C-HIGH")
    low_risk = next(c for c in res["customers"] if c["customerId"] == "C-LOW")
    assert high_risk["churnProbability"] > low_risk["churnProbability"]
    assert high_risk["riskTier"] == "High Risk"
