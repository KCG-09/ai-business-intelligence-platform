import uuid
import datetime
from fastapi import APIRouter, Depends, HTTPException, status, Request
from sqlalchemy.orm import Session
from backend.database import get_db
from backend.models.models import User, AuditLog
from backend.schemas.schemas import UserRegister, UserLogin, TokenResponse, UserResponse
from backend.security import get_password_hash, verify_password, create_access_token, get_current_user

router = APIRouter(prefix="/auth", tags=["Authentication"])

@router.post("/register", response_model=TokenResponse, status_code=status.HTTP_201_CREATED)
def register(data: UserRegister, request: Request, db: Session = Depends(get_db)):
    existing = db.query(User).filter(User.email == data.email.lower()).first()
    client_ip = request.client.host if request.client else "127.0.0.1"

    if existing:
        log = AuditLog(
            id=f"AUD-{uuid.uuid4().hex[:8]}",
            user_email=data.email.lower(),
            action="USER_REGISTER_FAIL",
            resource="auth",
            ip_address=client_ip,
            status="WARNING",
            details="Email already registered"
        )
        db.add(log)
        db.commit()
        raise HTTPException(status_code=409, detail="User already registered")

    user_id = f"usr-{uuid.uuid4().hex[:12]}"
    new_user = User(
        id=user_id,
        email=data.email.lower(),
        name=data.name,
        hashed_password=get_password_hash(data.password),
        role=data.role or "analyst",
        created_at=datetime.datetime.utcnow()
    )
    db.add(new_user)

    log = AuditLog(
        id=f"AUD-{uuid.uuid4().hex[:8]}",
        user_email=new_user.email,
        user_id=new_user.id,
        action="USER_REGISTER_SUCCESS",
        resource="auth",
        ip_address=client_ip,
        status="SUCCESS",
        details="New user account created"
    )
    db.add(log)
    db.commit()
    db.refresh(new_user)

    token = create_access_token(data={"sub": new_user.id, "email": new_user.email, "role": new_user.role})
    return {"token": token, "user": new_user}

@router.post("/login", response_model=TokenResponse)
def login(data: UserLogin, request: Request, db: Session = Depends(get_db)):
    user = db.query(User).filter(User.email == data.email.lower()).first()
    client_ip = request.client.host if request.client else "127.0.0.1"

    if not user or not verify_password(data.password, user.hashed_password):
        log = AuditLog(
            id=f"AUD-{uuid.uuid4().hex[:8]}",
            user_email=data.email.lower(),
            action="USER_LOGIN_FAIL",
            resource="auth",
            ip_address=client_ip,
            status="WARNING",
            details="Invalid login credentials"
        )
        db.add(log)
        db.commit()
        raise HTTPException(status_code=401, detail="Invalid email or password")

    log = AuditLog(
        id=f"AUD-{uuid.uuid4().hex[:8]}",
        user_email=user.email,
        user_id=user.id,
        action="USER_LOGIN_SUCCESS",
        resource="auth",
        ip_address=client_ip,
        status="SUCCESS",
        details="User authenticated successfully"
    )
    db.add(log)
    db.commit()

    token = create_access_token(data={"sub": user.id, "email": user.email, "role": user.role})
    return {"token": token, "user": user}

@router.get("/me", response_model=UserResponse)
def get_me(current_user: User = Depends(get_current_user)):
    return current_user
