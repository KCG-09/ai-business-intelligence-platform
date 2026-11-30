from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session
from typing import List
from backend.database import get_db
from backend.models.models import AuditLog, User
from backend.schemas.schemas import AuditLogSchema
from backend.security import get_current_user

router = APIRouter(prefix="/audit-logs", tags=["Audit Logs"])

@router.get("", response_model=List[AuditLogSchema])
def get_audit_logs(
    limit: int = 50,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    logs = db.query(AuditLog).order_by(AuditLog.created_at.desc()).limit(limit).all()
    results = []
    for log in logs:
        results.append({
            "id": log.id,
            "timestamp": log.created_at.isoformat(),
            "userEmail": log.user_email,
            "action": log.action,
            "resource": log.resource,
            "ipAddress": log.ip_address,
            "status": log.status,
            "details": log.details
        })
    return results
