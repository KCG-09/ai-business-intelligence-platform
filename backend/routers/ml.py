from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from backend.database import get_db
from backend.models.models import Dataset, DataRecord, User
from backend.schemas.schemas import AnomalyDetectionRequest, SalesForecastingRequest, RFMRequest, ChurnPredictionRequest
from backend.security import get_current_user
from backend.ml.anomaly import detect_anomalies
from backend.ml.forecast import forecast_sales
from backend.ml.rfm import calculate_rfm_segments
from backend.ml.churn import predict_churn

router = APIRouter(prefix="/ml", tags=["Machine Learning"])

def get_records_or_404(dataset_id: str, current_user: User, db: Session):
    ds = db.query(Dataset).filter(Dataset.id == dataset_id).first()
    if not ds or (ds.owner_id != current_user.id and not ds.is_demo):
        raise HTTPException(status_code=404, detail="Dataset not found or unauthorized")
    records = db.query(DataRecord).filter(DataRecord.dataset_id == dataset_id).all()
    return [r.data for r in records]

@router.post("/anomaly-detection")
def run_anomalies(req: AnomalyDetectionRequest, current_user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    rows = get_records_or_404(req.datasetId, current_user, db)
    return detect_anomalies(rows, metric_key=req.metricKey, threshold=req.threshold)

@router.post("/sales-forecasting")
def run_forecast(req: SalesForecastingRequest, current_user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    rows = get_records_or_404(req.datasetId, current_user, db)
    return forecast_sales(rows, horizon_days=req.horizonDays, metric_key=req.metricKey)

@router.post("/rfm-segmentation")
def run_rfm(req: RFMRequest, current_user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    rows = get_records_or_404(req.datasetId, current_user, db)
    return calculate_rfm_segments(rows)

@router.post("/churn-prediction")
def run_churn(req: ChurnPredictionRequest, current_user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    rows = get_records_or_404(req.datasetId, current_user, db)
    return predict_churn(rows)
