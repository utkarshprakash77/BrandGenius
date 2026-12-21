"""
app.py
════════════════════════════════════════════════════════════════
FastAPI backend for BrandPulse.

Start:
    uvicorn app:app --reload --port 8000

Endpoints
─────────
POST /api/predict          — score an existing caption
POST /api/generate         — generate + rank 5 captions
GET  /api/brands           — list all brand profiles
GET  /api/brands/{name}    — single brand profile + monthly stats
GET  /api/metrics          — model evaluation metrics CSV data
GET  /api/health           — liveness check
"""

import os, json
from typing import Optional
from datetime import datetime

import pandas as pd
from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field

# Local imports
from predictor import transformer_predict, registry
from agent     import (
    predict_post, generate_and_rank,
    BRAND_PROFILES, _df as dataset
)
from utils import MONTH_NAMES

# ── App setup ─────────────────────────────────────────────────────────────────
app = FastAPI(
    title       = "BrandPulse API",
    description = "Social media engagement prediction & caption generation",
    version     = "1.0.0",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:3000", "http://localhost:5173"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Pre-load model on startup
@app.on_event("startup")
async def startup_event():
    try:
        registry.load()
        print("🚀 BrandPulse API ready")
    except Exception as e:
        print(f"⚠️  Model not loaded: {e}")
        print("   Run train.py first, then restart the API.")


# ═══════════════════════════════════════════════════════════════
# Request / Response schemas
# ═══════════════════════════════════════════════════════════════

class PredictRequest(BaseModel):
    caption      : str        = Field(..., description="Full caption text including hashtags")
    brand        : str        = Field("",  description="Brand name (must match dataset)")
    hashtags     : str        = Field("",  description="Additional hashtag string")
    posting_month: Optional[int] = Field(None, ge=1, le=12)

class GenerateRequest(BaseModel):
    brand        : str        = Field(..., description="Brand name (must match dataset)")
    caption_type : str        = Field(..., description="e.g. Product Launch, Meme / Humor")
    posting_month: int        = Field(..., ge=1, le=12)
    keywords     : str        = Field(..., description="Comma-separated keywords")
    tone         : str        = Field("",  description="e.g. bold and inspirational")
    extra_context: str        = Field("",  description="Campaign context or details")

class LoginRequest(BaseModel):
    email   : str
    password: str


# ═══════════════════════════════════════════════════════════════
# Auth (demo — replace with real auth in production)
# ═══════════════════════════════════════════════════════════════

DEMO_USERS = {
    "demo@example.com": {"password": os.getenv("DEMO_PASSWORD", "change-me"), "name": "Utkarsh Prakash",
                            "role": "Social Media Manager"},
    "admin@gmail.com": {"password": os.getenv("DEMO_PASSWORD", "change-me"), "name": "Utkarsh Prakash",
                              "role": "Administrator"},
}

@app.post("/api/auth/login")
async def login(req: LoginRequest):
    user = DEMO_USERS.get(req.email)
    if not user or user["password"] != req.password:
        raise HTTPException(status_code=401, detail="Invalid credentials")
    return {
        "success": True,
        "user"   : {"email": req.email, "name": user["name"], "role": user["role"]},
        "token"  : "demo-jwt-token-replace-in-prod",
    }


# ═══════════════════════════════════════════════════════════════
# Prediction
# ═══════════════════════════════════════════════════════════════

@app.post("/api/predict")
async def predict(req: PredictRequest):
    """Score an existing caption with the Transformer model."""
    if not registry.is_loaded:
        raise HTTPException(503, "Model not loaded — run train.py first")
    try:
        result = predict_post(
            caption       = req.caption,
            brand         = req.brand,
            hashtags      = req.hashtags,
            posting_month = req.posting_month,
        )
        return {"success": True, "data": result}
    except Exception as e:
        raise HTTPException(500, str(e))


# ═══════════════════════════════════════════════════════════════
# Caption generation
# ═══════════════════════════════════════════════════════════════

@app.post("/api/generate")
async def generate(req: GenerateRequest):
    """Generate 5 on-brand captions and rank by predicted engagement."""
    if not registry.is_loaded:
        raise HTTPException(503, "Model not loaded — run train.py first")
    if req.brand not in BRAND_PROFILES:
        raise HTTPException(
            404,
            f"Brand '{req.brand}' not found. "
            f"Available: {list(BRAND_PROFILES.keys())}",
        )
    try:
        result = generate_and_rank(
            brand         = req.brand,
            caption_type  = req.caption_type,
            posting_month = req.posting_month,
            keywords      = req.keywords,
            tone          = req.tone,
            extra_context = req.extra_context,
        )
        # Serialise: remove non-JSON-safe items
        safe = {
            "brand"               : result.get("brand"),
            "posting_month"       : result.get("posting_month"),
            "caption_type"        : result.get("caption_type"),
            "keywords"            : result.get("keywords"),
            "posting_tip"         : result.get("posting_tip", ""),
            "top5_recommendations": result.get("top5_recommendations", []),
            "predictions"         : result.get("predictions", {}),
        }
        return {"success": True, "data": safe}
    except Exception as e:
        raise HTTPException(500, str(e))


# ═══════════════════════════════════════════════════════════════
# Brand profiles
# ═══════════════════════════════════════════════════════════════

@app.get("/api/brands")
async def list_brands():
    """Return summary of all brand profiles."""
    brands = []
    for name, p in BRAND_PROFILES.items():
        brands.append({
            "name"       : name,
            "followers"  : p["followers"],
            "avg_er"     : p["avg_er"],
            "er_pct"     : f"{p['avg_er']*100:.3f}%",
            "best_months": p["best_months"],
            "best_month_names": [MONTH_NAMES.get(m, "") for m in p["best_months"]],
        })
    return {"success": True, "data": brands}


@app.get("/api/brands/{brand_name}")
async def get_brand(brand_name: str):
    """Return full profile + synthetic monthly engagement stats for one brand."""
    profile = BRAND_PROFILES.get(brand_name)
    if not profile:
        raise HTTPException(404, f"Brand '{brand_name}' not found")

    monthly_stats = []
    if not dataset.empty:
        bdf = dataset[dataset["brand"] == brand_name].copy()
        bdf["month"] = pd.to_numeric(bdf["month"], errors="coerce")
        for m in range(1, 13):
            mdf = bdf[bdf["month"] == m]
            monthly_stats.append({
                "month"     : MONTH_NAMES.get(m, "")[:3],
                "month_num" : m,
                "posts"     : len(mdf),
                "avg_likes" : round(float(mdf["likes"].mean()), 1)    if not mdf.empty else 0,
                "avg_comments": round(float(mdf["comments"].mean()),1) if not mdf.empty else 0,
                "avg_reposts" : round(float(mdf["repost"].mean()), 1)  if not mdf.empty else 0,
                "avg_views" : round(float(mdf["views"].mean()), 1)     if not mdf.empty else 0,
                "avg_er"    : round(float(mdf["engagement_rate"].mean()) * 100, 4)
                              if not mdf.empty else 0,
            })

    return {
        "success": True,
        "data": {
            **profile,
            "name"         : brand_name,
            "monthly_stats": monthly_stats,
        },
    }


# ═══════════════════════════════════════════════════════════════
# Model metrics
# ═══════════════════════════════════════════════════════════════

ARTIFACT_DIR  = os.path.join(os.path.dirname(__file__), "artifacts")
METRICS_PATH  = os.path.join(ARTIFACT_DIR, "model_evaluation_metrics.csv")

@app.get("/api/metrics")
async def get_metrics():
    """Return model evaluation metrics from the last training run."""
    if not os.path.exists(METRICS_PATH):
        raise HTTPException(404, "Metrics file not found — run train.py first")
    df = pd.read_csv(METRICS_PATH)
    return {"success": True, "data": df.to_dict(orient="records")}


# ═══════════════════════════════════════════════════════════════
# Health
# ═══════════════════════════════════════════════════════════════

@app.get("/api/health")
async def health():
    return {
        "status"      : "ok",
        "model_loaded": registry.is_loaded,
        "brands"      : len(BRAND_PROFILES),
        "timestamp"   : datetime.utcnow().isoformat(),
    }