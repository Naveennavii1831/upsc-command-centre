import os
import re
import uuid
import json
from datetime import datetime, timedelta, timezone
from pathlib import Path
from typing import Any
import jwt
from dotenv import load_dotenv
from fastapi import FastAPI, HTTPException, Depends
from fastapi.middleware.cors import CORSMiddleware
from fastapi.security import HTTPBearer, HTTPAuthorizationCredentials
from pydantic import BaseModel, Field
from pwdlib import PasswordHash
from sqlalchemy import (
    create_engine, String, Text, DateTime, ForeignKey,
    UniqueConstraint, select, delete, inspect, text
)
from sqlalchemy.orm import DeclarativeBase, Mapped, mapped_column, sessionmaker, Session
load_dotenv()
# Configuration
DATABASE_URL = os.getenv("DATABASE_URL", "sqlite:///./auth_dev.db")
JWT_SECRET_KEY = os.getenv("JWT_SECRET_KEY")
JWT_ALGORITHM = "HS256"
TOKEN_EXPIRE_MINUTES = 30
ALLOW_REGISTRATION = os.getenv("ALLOW_REGISTRATION", "true").lower() == "true"
OWNER_EMAIL = os.getenv("OWNER_EMAIL", "").strip().lower()
if not JWT_SECRET_KEY or len(JWT_SECRET_KEY) < 32:
    raise RuntimeError("Set a secure JWT_SECRET_KEY in your .env file.")
if DATABASE_URL.startswith("postgres://"):
    DATABASE_URL = DATABASE_URL.replace("postgres://", "postgresql+psycopg://", 1)
elif DATABASE_URL.startswith("postgresql://") and "+" not in DATABASE_URL.split("://")[0]:
    DATABASE_URL = DATABASE_URL.replace("postgresql://", "postgresql+psycopg://", 1)
engine_args = {"pool_pre_ping": True}
if DATABASE_URL.startswith("sqlite"):
    engine_args["connect_args"] = {"check_same_thread": False}
engine = create_engine(DATABASE_URL, **engine_args)
SessionLocal = sessionmaker(bind=engine, autoflush=False, expire_on_commit=False)
class Base(DeclarativeBase):
    pass
class User(Base):
    __tablename__ = "users"
    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=lambda: str(uuid.uuid4()))
    email: Mapped[str] = mapped_column(String(255), unique=True, index=True, nullable=False)
    display_name: Mapped[str] = mapped_column(String(100), nullable=False)
    password_hash: Mapped[str] = mapped_column(String(512), nullable=False)
    role: Mapped[str] = mapped_column(String(20), nullable=False, default="user")
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=lambda: datetime.now(timezone.utc))
class Record(Base):
    __tablename__ = "records"
    id: Mapped[str] = mapped_column(String(36), primary_key=True)
    user_id: Mapped[str] = mapped_column(String(36), ForeignKey("users.id", ondelete="CASCADE"), index=True)
    collection: Mapped[str] = mapped_column(String(30), nullable=False)
    payload: Mapped[str] = mapped_column(Text, nullable=False)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=lambda: datetime.now(timezone.utc))
    __table_args__ = (
        UniqueConstraint("user_id", "collection", "id", name="uq_user_collection_record"),
    )
Base.metadata.create_all(bind=engine)
# Safely add the role column to existing databases.
with engine.begin() as connection:
    user_columns = {
        column["name"] for column in inspect(engine).get_columns("users")
    }
    if "role" not in user_columns:
        connection.execute(text(
            "ALTER TABLE users ADD COLUMN role VARCHAR(20) NOT NULL DEFAULT 'user'"
        ))
    if not OWNER_EMAIL:
        raise RuntimeError("Set OWNER_EMAIL in your .env file.")
    result = connection.execute(
        text("UPDATE users SET role = 'owner' WHERE lower(email) = :email"),
        {"email": OWNER_EMAIL},
    )
    if result.rowcount != 1:
        raise RuntimeError(
            "Configured owner account was not found. "
            "Check OWNER_EMAIL before starting the backend."
        )
app = FastAPI(title="UPSC Command Centre API", version="2.0.0")
origins = os.getenv(
    "CORS_ORIGINS",
    "http://localhost:5173,http://127.0.0.1:5173"
).split(",")
app.add_middleware(
    CORSMiddleware,
    allow_origins=[origin.strip() for origin in origins if origin.strip()],
    allow_credentials=True,
    allow_methods=["GET", "POST", "PUT", "DELETE"],
    allow_headers=["Authorization", "Content-Type"],
)
COLLECTIONS = {"topics", "logs", "tasks", "revisions", "tests", "settings"}
password_hasher = PasswordHash.recommended()
bearer_scheme = HTTPBearer(auto_error=False)
def get_db():
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()
def create_token(user_id: str) -> str:
    now = datetime.now(timezone.utc)
    payload = {
        "sub": user_id,
        "iat": now,
        "exp": now + timedelta(minutes=TOKEN_EXPIRE_MINUTES),
    }
    return jwt.encode(payload, JWT_SECRET_KEY, algorithm=JWT_ALGORITHM)
def get_current_user(
    credentials: HTTPAuthorizationCredentials = Depends(bearer_scheme),
    db: Session = Depends(get_db),
):
    if credentials is None:
        raise HTTPException(status_code=401, detail="Authentication required")
    try:
        payload = jwt.decode(
            credentials.credentials,
            JWT_SECRET_KEY,
            algorithms=[JWT_ALGORITHM],
        )
        user_id = payload.get("sub")
        if not user_id:
            raise ValueError("Missing subject")
    except (jwt.InvalidTokenError, ValueError):
        raise HTTPException(status_code=401, detail="Invalid or expired token")
    user = db.get(User, user_id)
    if user is None:
        raise HTTPException(status_code=401, detail="User not found")
    return user
class RegisterRequest(BaseModel):
    email: str = Field(min_length=5, max_length=255)
    display_name: str = Field(min_length=2, max_length=100)
    password: str = Field(min_length=10, max_length=128)
class LoginRequest(BaseModel):
    email: str
    password: str
class RecordRequest(BaseModel):
    data: dict[str, Any]
def user_response(user: User):
    return {
        "id": user.id,
        "email": user.email,
        "display_name": user.display_name,
        "role": user.role,
    }
def auth_response(user: User):
    return {
        "access_token": create_token(user.id),
        "token_type": "bearer",
        "user": user_response(user),
    }
@app.get("/api/health")
def health():
    return {"status": "ok", "database": "connected"}
@app.post("/api/auth/register")
def register(data: RegisterRequest, db: Session = Depends(get_db)):
    if not ALLOW_REGISTRATION:
        raise HTTPException(status_code=403, detail="Registration is currently disabled")
    email = data.email.strip().lower()
    if not re.fullmatch(r"[^@\s]+@[^@\s]+\.[^@\s]+", email):
        raise HTTPException(status_code=422, detail="Enter a valid email address")
    if db.scalar(select(User).where(User.email == email)):
        raise HTTPException(status_code=409, detail="Email is already registered")
    user = User(
        email=email,
        display_name=data.display_name.strip(),
        password_hash=password_hasher.hash(data.password),
        role="user",
    )
    db.add(user)
    try:
        db.commit()
        db.refresh(user)
    except Exception:
        db.rollback()
        raise HTTPException(status_code=409, detail="Could not create account")
    return auth_response(user)
@app.post("/api/auth/login")
def login(data: LoginRequest, db: Session = Depends(get_db)):
    email = data.email.strip().lower()
    user = db.scalar(select(User).where(User.email == email))
    if not user or not password_hasher.verify(data.password, user.password_hash):
        raise HTTPException(status_code=401, detail="Incorrect email or password")
    return auth_response(user)
@app.get("/api/auth/me")
def me(user: User = Depends(get_current_user)):
    return user_response(user)
@app.get("/api/{collection}")
def list_records(
    collection: str,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    if collection not in COLLECTIONS:
        raise HTTPException(status_code=404, detail="Unknown collection")
    rows = db.scalars(
        select(Record)
        .where(Record.user_id == user.id, Record.collection == collection)
        .order_by(Record.created_at.desc())
    ).all()
    return [{"id": row.id, **json.loads(row.payload)} for row in rows]
@app.post("/api/{collection}")
def create_record(
    collection: str,
    record: RecordRequest,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    if collection not in COLLECTIONS:
        raise HTTPException(status_code=404, detail="Unknown collection")
    rid = str(uuid.uuid4())
    row = Record(
        id=rid,
        user_id=user.id,
        collection=collection,
        payload=json.dumps(record.data),
    )
    db.add(row)
    db.commit()
    return {"id": rid, **record.data}
@app.put("/api/{collection}/{rid}")
def update_record(
    collection: str,
    rid: str,
    record: RecordRequest,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    if collection not in COLLECTIONS:
        raise HTTPException(status_code=404, detail="Unknown collection")
    row = db.scalar(
        select(Record).where(
            Record.id == rid,
            Record.user_id == user.id,
            Record.collection == collection,
        )
    )
    if row is None:
        raise HTTPException(status_code=404, detail="Record not found")
    row.payload = json.dumps(record.data)
    db.commit()
    return {"id": rid, **record.data}
@app.delete("/api/{collection}/{rid}")
def delete_record(
    collection: str,
    rid: str,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    if collection not in COLLECTIONS:
        raise HTTPException(status_code=404, detail="Unknown collection")
    row = db.scalar(
        select(Record).where(
            Record.id == rid,
            Record.user_id == user.id,
            Record.collection == collection,
        )
    )
    if row is None:
        raise HTTPException(status_code=404, detail="Record not found")
    db.delete(row)
    db.commit()
    return {"deleted": True}
