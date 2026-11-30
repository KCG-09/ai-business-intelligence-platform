from pydantic import BaseModel, EmailStr, Field
from typing import List, Dict, Any, Optional
import datetime

# Authentication Schemas
class UserRegister(BaseModel):
    email: EmailStr
    password: str = Field(..., min_length=8)
    name: str = Field(..., min_length=2)
    role: Optional[str] = "analyst"

class UserLogin(BaseModel):
    email: EmailStr
    password: str

class UserResponse(BaseModel):
    id: str
    email: EmailStr
    name: str
    role: str
    created_at: datetime.datetime

    class Config:
        from_attributes = True

class TokenResponse(BaseModel):
    token: str
    user: UserResponse

# Dataset Schemas
class ColumnProfileSchema(BaseModel):
    name: str
    type: str
    nullCount: int
    nullPercentage: float
    uniqueCount: int
    min: Optional[Any] = None
    max: Optional[Any] = None
    mean: Optional[float] = None
    median: Optional[float] = None
    stdDev: Optional[float] = None
    topCategories: Optional[List[Dict[str, Any]]] = None

class DatasetProfileSchema(BaseModel):
    id: str
    name: str
    rowCount: int
    columnCount: int
    isDemo: bool = False
    uploadedAt: str
    fileSizeKb: int
    columns: List[ColumnProfileSchema]

class DatasetUploadRequest(BaseModel):
    name: str
    records: List[Dict[str, Any]]

class DatasetCleaningOptions(BaseModel):
    removeDuplicates: bool = True
    imputeStrategy: Optional[str] = "median"
    imputeColumns: Optional[List[str]] = None
    removeOutliers: bool = True
    outlierColumns: Optional[List[str]] = None

# ML Schemas
class AnomalyDetectionRequest(BaseModel):
    datasetId: str
    metricKey: str = "revenue"
    threshold: float = 2.0

class SalesForecastingRequest(BaseModel):
    datasetId: str
    horizonDays: int = 30
    metricKey: str = "revenue"

class RFMRequest(BaseModel):
    datasetId: str

class ChurnPredictionRequest(BaseModel):
    datasetId: str

# AI Analyst Schemas
class AIQuestionRequest(BaseModel):
    datasetId: str
    question: str
    timeContext: Optional[str] = None
    focusMetric: Optional[str] = None

class AIQuestionResponse(BaseModel):
    answer: str
    verifiedFacts: List[Dict[str, str]]
    suggestedFollowUps: List[str]
    groundingStatus: str
    executedMetricsSummary: Dict[str, Any]
    timestamp: str

# Audit Log Schema
class AuditLogSchema(BaseModel):
    id: str
    timestamp: str
    userEmail: str
    action: str
    resource: str
    ipAddress: str
    status: str
    details: Optional[str] = None
