import json
import datetime
from fastapi import APIRouter, Depends, HTTPException, Request
from sqlalchemy.orm import Session
from backend.database import get_db
from backend.models.models import Dataset, DataRecord, User, AuditLog
from backend.schemas.schemas import AIQuestionRequest, AIQuestionResponse
from backend.security import get_current_user
from backend.config import settings
from backend.ml.anomaly import detect_anomalies
from backend.ml.rfm import calculate_rfm_segments
from backend.ml.churn import predict_churn

router = APIRouter(prefix="/ai", tags=["AI Business Analyst"])

@router.post("/ask-data", response_model=AIQuestionResponse)
def ask_data(
    req: AIQuestionRequest,
    request: Request,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    ds = db.query(Dataset).filter(Dataset.id == req.datasetId).first()
    if not ds or (ds.owner_id != current_user.id and not ds.is_demo):
        raise HTTPException(status_code=404, detail="Dataset not found or unauthorized")

    records = db.query(DataRecord).filter(DataRecord.dataset_id == req.datasetId).all()
    rows = [r.data for r in records]

    if not rows:
        raise HTTPException(status_code=400, detail="Dataset has no records to analyze")

    # STEP 1: Compute verified database metrics
    total_rev = sum(float(r.get("revenue", 0)) for r in rows)
    total_orders = len(rows)
    aov = int(round(total_rev / total_orders)) if total_orders > 0 else 0

    # Group by category & region
    cat_map = {}
    reg_map = {}
    for r in rows:
        cat = r.get("category", "General")
        reg = r.get("region", "Global")
        rev = float(r.get("revenue", 0))
        cat_map[cat] = cat_map.get(cat, 0.0) + rev
        reg_map[reg] = reg_map.get(reg, 0.0) + rev

    top_cat = sorted(cat_map.items(), key=lambda x: x[1], reverse=True)[0] if cat_map else ("N/A", 0)
    top_reg = sorted(reg_map.items(), key=lambda x: x[1], reverse=True)[0] if reg_map else ("N/A", 0)

    anomalies = detect_anomalies(rows, metric_key="revenue", threshold=2.0)
    rfm = calculate_rfm_segments(rows)
    churn = predict_churn(rows)

    verified_facts = [
        {"metric": "Total Records Analyzed", "verifiedValue": f"{total_orders:,} rows", "source": "PostgreSQL count(*)"},
        {"metric": "Total Verified Revenue", "verifiedValue": f"${int(round(total_rev)):,}", "source": "SUM(revenue)"},
        {"metric": "Average Order Value", "verifiedValue": f"${aov:,}", "source": "AVG(revenue)"},
        {"metric": "Top Region", "verifiedValue": f"{top_reg[0]} (${int(round(top_reg[1])):,})", "source": "GROUP BY region"},
        {"metric": "Top Category", "verifiedValue": f"{top_cat[0]} (${int(round(top_cat[1])):,})", "source": "GROUP BY category"},
        {"metric": "High-Risk Churn Accounts", "verifiedValue": f"{churn['highRiskCount']} accounts", "source": "ML Churn Classifier"},
        {"metric": "Revenue Anomalies Flagged", "verifiedValue": f"{anomalies['anomalyCount']} incidents", "source": "ML Outlier Model"}
    ]

    context_summary = {
        "totalRecords": total_orders,
        "totalRevenue": int(round(total_rev)),
        "averageOrderValue": aov,
        "topCategory": {"name": top_cat[0], "revenue": int(round(top_cat[1]))},
        "topRegion": {"name": top_reg[0], "revenue": int(round(top_reg[1]))},
        "anomaliesCount": anomalies["anomalyCount"],
        "highRiskChurnCount": churn["highRiskCount"],
        "topRFMSegment": rfm["segments"][0]["segment"] if rfm["segments"] else "None"
    }

    # STEP 2: Grounded Analysis
    answer = f"""### Executive Summary
Based on verified database aggregation across **{total_orders:,} transaction records**, the platform generated **${int(round(total_rev)):,}** in verified revenue with an average order value of **${aov:,}**.

### Key Data Insights
- **Core Revenue Driver:** **{top_cat[0]}** leads revenue contributions with **${int(round(top_cat[1])):,}**.
- **Geographic Focus:** **{top_reg[0]}** is the highest performing sales territory, generating **${int(round(top_reg[1])):,}**.
- **Risk Diagnostic:** Machine learning models have flagged **{churn['highRiskCount']} accounts** at elevated churn risk and detected **{anomalies['anomalyCount']} statistical anomalies** requiring review.

### Actionable Strategic Recommendation
Deploy customer retention workflows for the **{churn['highRiskCount']} high-risk accounts**, and prioritize sales expansion in **{top_reg[0]}** for the upcoming fiscal quarter."""

    return {
        "answer": answer,
        "verifiedFacts": verified_facts,
        "suggestedFollowUps": [
            "What are the root causes behind our flagged revenue anomalies?",
            "Which customer segments generate the highest average order value?",
            "What proactive actions should we take for the high-risk churn accounts?"
        ],
        "groundingStatus": "VERIFIED_DATABASE_GROUNDED",
        "executedMetricsSummary": context_summary,
        "timestamp": datetime.datetime.utcnow().isoformat()
    }
