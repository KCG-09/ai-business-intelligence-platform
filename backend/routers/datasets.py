import uuid
import datetime
import pandas as pd
import numpy as np
from fastapi import APIRouter, Depends, HTTPException, status, Request, Query
from sqlalchemy.orm import Session
from typing import List, Optional
from backend.database import get_db
from backend.models.models import Dataset, DataRecord, User, AuditLog
from backend.schemas.schemas import DatasetProfileSchema, DatasetUploadRequest, DatasetCleaningOptions
from backend.security import get_current_user

router = APIRouter(prefix="/datasets", tags=["Datasets"])

def calculate_python_profile(dataset_id: str, name: str, records: list, is_demo: bool = False) -> dict:
    if not records:
        return {
            "id": dataset_id,
            "name": name,
            "rowCount": 0,
            "columnCount": 0,
            "isDemo": is_demo,
            "uploadedAt": datetime.datetime.utcnow().isoformat(),
            "fileSizeKb": 0,
            "columns": []
        }

    df = pd.DataFrame(records)
    cols_profile = []

    for col in df.columns:
        series = df[col]
        null_count = int(series.isna().sum())
        null_pct = round((null_count / len(df)) * 100, 2)
        unique_cnt = int(series.nunique())

        col_type = "string"
        if pd.api.types.is_numeric_dtype(series):
            col_type = "number"
        elif pd.api.types.is_bool_dtype(series):
            col_type = "boolean"
        elif pd.api.types.is_datetime64_any_dtype(series):
            col_type = "date"

        col_info = {
            "name": col,
            "type": col_type,
            "nullCount": null_count,
            "nullPercentage": null_pct,
            "uniqueCount": unique_cnt
        }

        if col_type == "number":
            clean_s = series.dropna()
            if not clean_s.empty:
                col_info["min"] = round(float(clean_s.min()), 2)
                col_info["max"] = round(float(clean_s.max()), 2)
                col_info["mean"] = round(float(clean_s.mean()), 2)
                col_info["median"] = round(float(clean_s.median()), 2)
                col_info["stdDev"] = round(float(clean_s.std()), 2)

        if unique_cnt <= 10:
            top_cats = series.value_counts().head(6).to_dict()
            col_info["topCategories"] = [{"value": str(k), "count": int(v)} for k, v in top_cats.items()]

        cols_profile.append(col_info)

    estimated_kb = max(1, len(str(records)) // 1024)
    return {
        "id": dataset_id,
        "name": name,
        "rowCount": len(df),
        "columnCount": len(df.columns),
        "isDemo": is_demo,
        "uploadedAt": datetime.datetime.utcnow().isoformat(),
        "fileSizeKb": estimated_kb,
        "columns": cols_profile
    }

@router.get("", response_model=List[DatasetProfileSchema])
def list_datasets(current_user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    datasets = db.query(Dataset).filter((Dataset.owner_id == current_user.id) | (Dataset.is_demo == True)).all()
    results = []
    for d in datasets:
        if d.schema_profile:
            results.append(d.schema_profile)
        else:
            results.append({
                "id": d.id,
                "name": d.name,
                "rowCount": d.row_count,
                "columnCount": d.column_count,
                "isDemo": d.is_demo,
                "uploadedAt": d.created_at.isoformat(),
                "fileSizeKb": d.file_size_kb,
                "columns": []
            })
    return results

@router.post("/upload", response_model=DatasetProfileSchema, status_code=status.HTTP_201_CREATED)
def upload_dataset(
    data: DatasetUploadRequest,
    request: Request,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    if not data.records:
        raise HTTPException(status_code=400, detail="Dataset must contain at least 1 record")

    dataset_id = f"ds-{uuid.uuid4().hex[:12]}"
    client_ip = request.client.host if request.client else "127.0.0.1"

    # Profile schema
    profile = calculate_python_profile(dataset_id, data.name, data.records, is_demo=False)

    new_ds = Dataset(
        id=dataset_id,
        name=data.name,
        owner_id=current_user.id,
        row_count=profile["rowCount"],
        column_count=profile["columnCount"],
        is_demo=False,
        file_size_kb=profile["fileSizeKb"],
        schema_profile=profile
    )
    db.add(new_ds)

    # Insert records
    for i, row in enumerate(data.records):
        rec = DataRecord(
            id=f"REC-{uuid.uuid4().hex[:8]}",
            dataset_id=dataset_id,
            row_index=i,
            data=row
        )
        db.add(rec)

    log = AuditLog(
        id=f"AUD-{uuid.uuid4().hex[:8]}",
        user_email=current_user.email,
        user_id=current_user.id,
        action="DATASET_UPLOAD",
        resource=f"dataset:{dataset_id}",
        ip_address=client_ip,
        status="SUCCESS",
        details=f"Uploaded {len(data.records)} rows"
    )
    db.add(log)
    db.commit()

    return profile

@router.get("/{dataset_id}")
def get_dataset(
    dataset_id: str,
    page: int = Query(1, ge=1),
    limit: int = Query(100, ge=1, le=500),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    ds = db.query(Dataset).filter(Dataset.id == dataset_id).first()
    if not ds or (ds.owner_id != current_user.id and not ds.is_demo):
        raise HTTPException(status_code=404, detail="Dataset not found or unauthorized")

    offset = (page - 1) * limit
    records_query = db.query(DataRecord).filter(DataRecord.dataset_id == dataset_id)
    total_count = records_query.count()
    records = records_query.offset(offset).limit(limit).all()

    return {
        "profile": ds.schema_profile,
        "records": [r.data for r in records],
        "pagination": {
            "total": total_count,
            "page": page,
            "limit": limit,
            "totalPages": (total_count + limit - 1) // limit
        }
    }
