"""
utils.py
════════════════════════════════════════════════════════════════
Shared helpers: tokenisation, feature engineering, brand profiles.
Imported by train.py, predictor.py, and agent.py.
"""

import re, math
import numpy as np
import pandas as pd
from datetime import datetime
from typing import Dict, List

from model import VOCAB_SIZE, MAX_LEN

# ── Month name lookup ─────────────────────────────────────────────────────────
MONTH_NAMES: Dict[int, str] = {
    1: "January",  2: "February", 3: "March",    4: "April",
    5: "May",      6: "June",     7: "July",      8: "August",
    9: "September",10: "October", 11: "November", 12: "December",
}

# ── Tokeniser ────────────────────────────────────────────────────────────────

def tokenize(text: str) -> List[int]:
    """Hash-based word tokeniser, output length = MAX_LEN (padded with 0)."""
    words  = re.findall(r"\w+", str(text).lower())
    tokens = [(hash(w) % (VOCAB_SIZE - 1)) + 1 for w in words][:MAX_LEN]
    return tokens + [0] * (MAX_LEN - len(tokens))


# ── Numeric feature vector ────────────────────────────────────────────────────

def build_features(
    caption: str,
    brand_avg_er: float,
    followers: int,
    has_image: bool,
    month: int,
) -> np.ndarray:
    """
    Returns shape (1, 8) float32 feature array — matches training feature order.

    Features
    ────────
    1. log1p(brand_avg_er × 100)   — PRIMARY engagement anchor
    2. min(log1p(followers)/1e6, 10) — mild secondary nudge
    3. min(caption_len/200, 5.0)
    4. float(has_image)
    5. sin(2π × month / 12)
    6. cos(2π × month / 12)
    7. min(n_hashtags/10, 3.0)
    8. log1p(n_words) / 5
    """
    n_tags  = len(re.findall(r"#\w+", str(caption)))
    n_words = len(str(caption).split())
    return np.array([
        np.log1p(brand_avg_er * 100),
        min(np.log1p(followers) / 1e6, 10),
        min(len(caption) / 200, 5.0),
        float(has_image),
        math.sin(2 * math.pi * month / 12),
        math.cos(2 * math.pi * month / 12),
        min(n_tags / 10, 3.0),
        math.log1p(n_words) / 5,
    ], dtype=np.float32).reshape(1, -1)


# ── Brand profiles ────────────────────────────────────────────────────────────

def build_brand_profiles(df: pd.DataFrame) -> Dict:
    """
    Compute per-brand statistics from the dataset DataFrame.
    Returns a dict keyed by brand name.
    """
    profiles: Dict = {}
    for brand in sorted(df["brand"].unique()):
        bdf = df[df["brand"] == brand].copy()
        top = (
            bdf.nlargest(8, "engagement_rate")[
                ["caption", "engagement_rate", "month", "likes", "comments", "repost", "views"]
            ].dropna(subset=["caption"])
        )

        best_months: List[int] = []
        for m in bdf.groupby("month")["engagement_rate"].mean().nlargest(3).index:
            try:
                best_months.append(int(m))
            except Exception:
                pass

        top_examples: List[Dict] = []
        for _, r in top.iterrows():
            try:
                top_examples.append({
                    "caption"  : str(r["caption"])[:280],
                    "er"       : round(float(r["engagement_rate"]), 4),
                    "likes"    : int(r["likes"])    if not pd.isna(r["likes"])    else 0,
                    "comments" : int(r["comments"]) if not pd.isna(r["comments"]) else 0,
                    "reposts"  : int(r["repost"])   if not pd.isna(r["repost"])   else 0,
                    "views"    : int(r["views"])    if not pd.isna(r["views"])    else 0,
                    "month"    : int(r["month"])    if not pd.isna(r["month"])    else 1,
                    "similarity": 0.9,
                })
            except Exception:
                pass

        profiles[brand] = {
            "followers"      : int(bdf["followers"].dropna().iloc[0]),
            "avg_er"         : round(float(bdf["engagement_rate"].mean()), 6),
            "avg_caption_len": int(bdf["caption_len"].mean()),
            "best_months"    : best_months,
            "top_examples"   : top_examples,
        }
    return profiles