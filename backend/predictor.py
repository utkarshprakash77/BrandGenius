"""
predictor.py
════════════════════════════════════════════════════════════════
Load trained model + scalers and expose transformer_predict().

ER-primary scaling philosophy
──────────────────────────────
  PRIMARY   → brand avg_er  (anchors the absolute magnitude)
  SECONDARY → followers     (mild log nudge, ±30 % max effect)

Formula
───────
  er_scale   = brand_avg_er / REF_ER
  fol_nudge  = (log(followers) / log(REF_FOL)) ^ 0.3   # soft clamp [0.5, 2.0]
  base_X     = BASE_X × er_scale × fol_nudge
  rel_mult   = exp(clip(log_pred_cal − MEAN_LOG, −2.5, 2.5))
  predicted  = base_X × rel_mult
"""

import os, pickle, math
import numpy as np
import torch
from datetime import datetime
from typing import Dict, Optional

from model    import EngagementPredictor, N_FEAT
from utils    import tokenize, build_features, MONTH_NAMES

# ── Paths ─────────────────────────────────────────────────────────────────────
ARTIFACT_DIR = os.path.join(os.path.dirname(__file__), "artifacts")
MODEL_PATH   = os.path.join(ARTIFACT_DIR, "engagement_predictor_v3.pth")
SCALER_PATH  = os.path.join(ARTIFACT_DIR, "scaler_v3.pkl")
CALIB_PATH   = os.path.join(ARTIFACT_DIR, "calibrators_v3.pkl")

DEVICE = "cuda" if torch.cuda.is_available() else "cpu"

# ── ER-primary scaling anchors ────────────────────────────────────────────────
_REF_ER        = 0.002        # 0.2 % reference engagement rate
_REF_FOLLOWERS = 500_000
_BASE_LIKES    = 150.0
_BASE_COMMENTS = 5.0
_BASE_REPOSTS  = 20.0
_BASE_VIEWS    = 40_000.0
_MEAN_LOG      = np.array([5.2, 2.1, 3.5, 10.5])   # approx log-space training means


class ModelRegistry:
    """Singleton that loads and caches the model, scaler, and calibrators."""

    _instance: Optional["ModelRegistry"] = None

    def __new__(cls):
        if cls._instance is None:
            cls._instance = super().__new__(cls)
            cls._instance._loaded = False
        return cls._instance

    def load(self):
        if self._loaded:
            return
        if not all(os.path.exists(p) for p in [MODEL_PATH, SCALER_PATH, CALIB_PATH]):
            raise FileNotFoundError(
                "Model artifacts not found. Run train.py first.\n"
                f"  Expected: {MODEL_PATH}\n  {SCALER_PATH}\n  {CALIB_PATH}"
            )
        self.model = EngagementPredictor(n_feat=N_FEAT).to(DEVICE)
        self.model.load_state_dict(torch.load(MODEL_PATH, map_location=DEVICE))
        self.model.eval()
        with open(SCALER_PATH, "rb") as fh:
            self.scaler = pickle.load(fh)
        with open(CALIB_PATH, "rb") as fh:
            self.calibrators = pickle.load(fh)
        self._loaded = True
        print(f"✅ Model loaded on {DEVICE}")

    @property
    def is_loaded(self) -> bool:
        return self._loaded


registry = ModelRegistry()


def transformer_predict(
    caption      : str,
    followers    : int   = 1_000_000,
    has_image    : bool  = True,
    posting_month: Optional[int] = None,
    brand_avg_er : float = 0.002,
) -> Dict:
    """
    Return engagement predictions for a single caption.

    Parameters
    ──────────
    caption        : full caption text, including hashtags
    followers      : brand follower count (secondary influence)
    has_image      : whether the post contains an image
    posting_month  : 1–12; defaults to current calendar month
    brand_avg_er   : brand historical avg engagement rate (PRIMARY driver)

    Returns
    ───────
    dict with keys: predicted_likes, predicted_comments, predicted_reposts,
                    predicted_views, total_engagement, engagement_rate_pct,
                    confidence, er_scale, fol_nudge, …
    """
    registry.load()
    month = posting_month if posting_month is not None else datetime.now().month

    # ── Tokenise ──────────────────────────────────────────────────────────────
    tokens = tokenize(caption)
    text_t = torch.LongTensor([tokens]).to(DEVICE)

    # ── Numeric features ──────────────────────────────────────────────────────
    raw_feat = build_features(caption, brand_avg_er, followers, has_image, month)
    scaled   = registry.scaler.transform(raw_feat)
    feats_t  = torch.FloatTensor(scaled).to(DEVICE)

    # ── Inference + calibration ───────────────────────────────────────────────
    with torch.no_grad():
        log_pred = registry.model(text_t, feats_t).cpu().numpy()[0]

    log_pred_cal = np.array(
        [registry.calibrators[i].predict([log_pred[i]])[0] for i in range(4)]
    )

    # ── ER-primary scaling ────────────────────────────────────────────────────
    er_scale  = brand_avg_er / _REF_ER
    fol_nudge = (math.log1p(followers) / math.log1p(_REF_FOLLOWERS)) ** 0.3
    fol_nudge = max(0.5, min(fol_nudge, 2.0))

    base_likes    = _BASE_LIKES    * er_scale * fol_nudge
    base_comments = _BASE_COMMENTS * er_scale * fol_nudge
    base_reposts  = _BASE_REPOSTS  * er_scale * fol_nudge
    base_views    = _BASE_VIEWS    * er_scale * fol_nudge

    rel_mult = np.exp(np.clip(log_pred_cal - _MEAN_LOG, -2.5, 2.5))

    likes    = max(0, int(base_likes    * rel_mult[0]))
    comments = max(0, int(base_comments * rel_mult[1]))
    reposts  = max(0, int(base_reposts  * rel_mult[2]))
    views    = max(0, int(base_views    * rel_mult[3]))
    total    = likes + comments + reposts

    high_thresh = int(_BASE_LIKES * 3   * er_scale)
    good_thresh = int(_BASE_LIKES * 0.5 * er_scale)

    confidence = (
        "HIGH" if total > high_thresh else
        "GOOD" if total > good_thresh else
        "LOW"
    )

    return {
        "caption"             : caption,
        "followers"           : followers,
        "posting_month"       : month,
        "has_image"           : has_image,
        "brand_avg_er"        : brand_avg_er,
        "er_scale"            : round(er_scale,  3),
        "fol_nudge"           : round(fol_nudge, 3),
        "predicted_likes"     : likes,
        "predicted_comments"  : comments,
        "predicted_reposts"   : reposts,
        "predicted_views"     : views,
        "total_engagement"    : total,
        "engagement_rate_pct" : f"{total / max(views, 1):.2%}",
        "confidence"          : confidence,
    }