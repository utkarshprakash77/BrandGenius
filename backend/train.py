"""
train.py
════════════════════════════════════════════════════════════════
Train the EngagementPredictor on cleaned_social_media_dataset1.csv.

Usage
─────
    python train.py
    python train.py --csv path/to/data.csv --epochs 80

Outputs (saved in ./artifacts/ by default)
───────────────────────────────────────────
    engagement_predictor_v3.pth   — best model checkpoint
    scaler_v3.pkl                 — fitted StandardScaler
    calibrators_v3.pkl            — 4 IsotonicRegression calibrators
    model_evaluation_metrics.csv
    model_evaluation_predictions.csv
"""

import argparse, os, pickle
import warnings
warnings.filterwarnings("ignore")

import numpy as np
import pandas as pd
import torch
import torch.nn as nn
from torch.utils.data import DataLoader, TensorDataset
from sklearn.model_selection import train_test_split
from sklearn.preprocessing import StandardScaler
from sklearn.metrics import mean_absolute_error, r2_score, mean_squared_error
from sklearn.isotonic import IsotonicRegression
from scipy.stats import spearmanr

from model import EngagementPredictor, N_FEAT, VOCAB_SIZE, MAX_LEN
from utils  import tokenize, build_brand_profiles

# ── Paths ────────────────────────────────────────────────────────────────────
ARTIFACT_DIR  = os.path.join(os.path.dirname(__file__), "artifacts")
MODEL_PATH    = os.path.join(ARTIFACT_DIR, "engagement_predictor_v3.pth")
SCALER_PATH   = os.path.join(ARTIFACT_DIR, "scaler_v3.pkl")
CALIB_PATH    = os.path.join(ARTIFACT_DIR, "calibrators_v3.pkl")
METRICS_PATH  = os.path.join(ARTIFACT_DIR, "model_evaluation_metrics.csv")
PREDS_PATH    = os.path.join(ARTIFACT_DIR, "model_evaluation_predictions.csv")

TARGET_NAMES  = ["likes", "comments", "reposts", "views"]
DEVICE        = "cuda" if torch.cuda.is_available() else "cpu"


# ── Data helpers ─────────────────────────────────────────────────────────────

def robust_scale_views(df: pd.DataFrame) -> pd.DataFrame:
    q95 = np.percentile(df["views"].values, 95)
    df["views_clipped"] = np.minimum(df["views"].values, q95 * 2)
    print(f"  Views clipped: Q95={q95:,.0f} → Max={df['views_clipped'].max():,.0f}")
    return df


def load_data(path: str):
    df = pd.read_csv(path)
    df = df[df["low_quality_post"] == 0].copy()
    df["date"] = pd.to_datetime(df["date"], errors="coerce")
    df = df.dropna(subset=["date"]).reset_index(drop=True)
    df = robust_scale_views(df)

    y = np.log1p(
        df[["likes", "comments", "repost", "views_clipped"]].values
    ).astype(np.float32)

    captions = df["caption"].fillna("")
    X_text   = np.array([tokenize(c) for c in captions], dtype=np.int64)

    month   = df["month"].fillna(6).astype(float)
    n_tags  = captions.apply(lambda t: len(__import__("re").findall(r"#\w+", str(t)))).astype(float)
    n_words = captions.apply(lambda t: len(str(t).split())).astype(float)

    X_feat = np.column_stack([
        np.log1p(df["engagement_rate"].fillna(1)),
        np.log1p(df["followers"].fillna(1)) / 1e6,
        df["caption_len"].fillna(50) / 200,
        df["has_image"].fillna(0).astype(float),
        np.sin(2 * np.pi * month / 12),
        np.cos(2 * np.pi * month / 12),
        np.minimum(n_tags / 10, 3.0),
        np.log1p(n_words) / 5,
    ]).astype(np.float32)

    return X_text, X_feat, y, df


# ── Loss ─────────────────────────────────────────────────────────────────────

class CombinedLoss(nn.Module):
    """0.5 × MSE + 0.5 × L1  — balances mean vs median minimisation."""

    def __init__(self, alpha: float = 0.5):
        super().__init__()
        self.alpha = alpha
        self.mse   = nn.MSELoss()
        self.l1    = nn.L1Loss()

    def forward(self, pred, target):
        return self.alpha * self.mse(pred, target) + (1 - self.alpha) * self.l1(pred, target)


# ── Training loop ─────────────────────────────────────────────────────────────

def train(csv_path: str, epochs: int = 60, batch_size: int = 64, patience: int = 12):
    os.makedirs(ARTIFACT_DIR, exist_ok=True)
    print(f"📂 Loading data from {csv_path} …")
    X_text, X_feat, y, _ = load_data(csv_path)

    Xtt, Xte, Xft, Xfe, yt, ye = train_test_split(
        X_text, X_feat, y, test_size=0.2, random_state=42
    )

    scaler = StandardScaler()
    Xft = scaler.fit_transform(Xft)
    Xfe = scaler.transform(Xfe)
    with open(SCALER_PATH, "wb") as fh:
        pickle.dump(scaler, fh)
    print(f"  Scaler saved → {SCALER_PATH}")

    train_loader = DataLoader(
        TensorDataset(torch.LongTensor(Xtt), torch.FloatTensor(Xft), torch.FloatTensor(yt)),
        batch_size, shuffle=True,
    )
    test_loader = DataLoader(
        TensorDataset(torch.LongTensor(Xte), torch.FloatTensor(Xfe), torch.FloatTensor(ye)),
        256, shuffle=False,
    )

    model     = EngagementPredictor(n_feat=N_FEAT).to(DEVICE)
    criterion = CombinedLoss()
    optimizer = torch.optim.AdamW(model.parameters(), lr=1e-3, weight_decay=1e-4)
    scheduler = torch.optim.lr_scheduler.OneCycleLR(
        optimizer, max_lr=1e-3,
        steps_per_epoch=len(train_loader),
        epochs=epochs, pct_start=0.1, anneal_strategy="cos",
    )

    best_val, patience_ctr = float("inf"), 0
    print(f"\n🚀 Training for up to {epochs} epochs on {DEVICE} …")

    for epoch in range(epochs):
        model.train()
        train_loss = 0.0
        for text, feats, labels in train_loader:
            text, feats, labels = text.to(DEVICE), feats.to(DEVICE), labels.to(DEVICE)
            optimizer.zero_grad()
            loss = criterion(model(text, feats), labels)
            loss.backward()
            torch.nn.utils.clip_grad_norm_(model.parameters(), 1.0)
            optimizer.step()
            scheduler.step()
            train_loss += loss.item()

        model.eval()
        val_loss = 0.0
        with torch.no_grad():
            for text, feats, labels in test_loader:
                val_loss += criterion(
                    model(text.to(DEVICE), feats.to(DEVICE)), labels.to(DEVICE)
                ).item()
        val_loss /= len(test_loader)
        lr_now = optimizer.param_groups[0]["lr"]
        print(
            f"  Epoch {epoch+1:3d}: Train={train_loss/len(train_loader):.4f}"
            f"  Val={val_loss:.4f}  LR={lr_now:.2e}"
        )

        if val_loss < best_val:
            best_val = val_loss
            torch.save(model.state_dict(), MODEL_PATH)
            patience_ctr = 0
        else:
            patience_ctr += 1
            if patience_ctr >= patience:
                print(f"  ⏹  Early stopping at epoch {epoch+1}")
                break

    print(f"\n  ✅ Best val={best_val:.4f} | Checkpoint → {MODEL_PATH}")
    model.load_state_dict(torch.load(MODEL_PATH, map_location=DEVICE))

    # ── Isotonic calibration ─────────────────────────────────────────────────
    print("\n📐 Fitting isotonic calibrators …")
    model.eval()
    val_preds, val_actuals = [], []
    with torch.no_grad():
        for text, feats, labels in test_loader:
            out = model(text.to(DEVICE), feats.to(DEVICE)).cpu().numpy()
            val_preds.append(out)
            val_actuals.append(labels.numpy())
    val_preds   = np.vstack(val_preds)
    val_actuals = np.vstack(val_actuals)

    calibrators = []
    for i, name in enumerate(TARGET_NAMES):
        iso = IsotonicRegression(out_of_bounds="clip")
        iso.fit(val_preds[:, i], val_actuals[:, i])
        calibrators.append(iso)
        r = np.corrcoef(val_preds[:, i], val_actuals[:, i])[0, 1]
        print(f"  {name:<12}: Pearson r (log-space) = {r:.4f}")

    with open(CALIB_PATH, "wb") as fh:
        pickle.dump(calibrators, fh)
    print(f"  ✅ Calibrators saved → {CALIB_PATH}")

    _save_eval_csvs(model, test_loader, calibrators)
    return model, scaler, calibrators


# ── Evaluation CSVs ───────────────────────────────────────────────────────────

def _compute_metrics(log_p, log_a, raw_p, raw_a, name: str) -> dict:
    log_mae  = mean_absolute_error(log_a, log_p)
    log_r2   = r2_score(log_a, log_p)
    spear    = float(spearmanr(log_a, log_p).statistic)
    raw_mae  = mean_absolute_error(raw_a, raw_p)
    raw_rmse = float(np.sqrt(mean_squared_error(raw_a, raw_p)))
    raw_r2   = r2_score(raw_a, raw_p)
    med_ape  = float(np.median(np.abs((raw_a - raw_p) / np.maximum(raw_a, 1))) * 100)
    ratio    = raw_p / np.maximum(raw_a, 1)
    within2x = float(np.mean((ratio >= 0.5) & (ratio <= 2.0)) * 100)
    bias     = float(raw_p.mean() / max(raw_a.mean(), 1))
    return dict(
        target=name,
        log_MAE=round(log_mae, 4), log_R2=round(log_r2, 4),
        spearman_rho=round(spear, 4), within_2x_pct=round(within2x, 1),
        median_APE_pct=round(med_ape, 1),
        raw_MAE=round(raw_mae, 1), raw_RMSE=round(raw_rmse, 1), raw_R2=round(raw_r2, 4),
        mean_actual=round(float(raw_a.mean()), 1), mean_predicted=round(float(raw_p.mean()), 1),
        bias_ratio=round(bias, 3), test_samples=len(raw_a),
    )


def _save_eval_csvs(model, test_loader, calibrators):
    model.eval()
    all_preds, all_actuals = [], []
    with torch.no_grad():
        for text, feats, labels in test_loader:
            out = model(text.to(DEVICE), feats.to(DEVICE)).cpu().numpy()
            all_preds.append(out)
            all_actuals.append(labels.numpy())

    log_preds   = np.vstack(all_preds)
    log_actuals = np.vstack(all_actuals)
    log_preds_cal = np.column_stack(
        [calibrators[i].predict(log_preds[:, i]) for i in range(4)]
    )
    raw_preds_cal = np.expm1(np.clip(log_preds_cal, 0, 20))
    raw_actuals   = np.expm1(np.clip(log_actuals,   0, 20))

    rows = [
        _compute_metrics(
            log_preds_cal[:, i], log_actuals[:, i],
            raw_preds_cal[:, i], raw_actuals[:, i], n,
        )
        for i, n in enumerate(TARGET_NAMES)
    ]
    avg = {"target": "AVERAGE"}
    for k in rows[0]:
        if k not in ("target", "test_samples"):
            avg[k] = round(float(np.mean([r[k] for r in rows])), 4)
    avg["test_samples"] = rows[0]["test_samples"]
    pd.DataFrame(rows + [avg]).to_csv(METRICS_PATH, index=False)

    preds_df = pd.DataFrame({"test_sample_idx": range(len(raw_actuals))})
    for i, n in enumerate(TARGET_NAMES):
        preds_df[f"actual_{n}"]    = raw_actuals[:, i].round(1)
        preds_df[f"pred_{n}"]      = raw_preds_cal[:, i].round(1)
        preds_df[f"abs_error_{n}"] = np.abs(raw_preds_cal[:, i] - raw_actuals[:, i]).round(1)
    preds_df.to_csv(PREDS_PATH, index=False)
    print(f"\n  📊 Metrics CSV  → {METRICS_PATH}")
    print(f"  📊 Preds CSV    → {PREDS_PATH}")


# ── CLI entry point ───────────────────────────────────────────────────────────
if __name__ == "__main__":
    parser = argparse.ArgumentParser(description="Train EngagementPredictor")
    parser.add_argument("--csv",     default="cleaned_social_media_dataset1.csv")
    parser.add_argument("--epochs",  type=int, default=60)
    parser.add_argument("--batch",   type=int, default=64)
    parser.add_argument("--patience",type=int, default=12)
    args = parser.parse_args()
    train(args.csv, args.epochs, args.batch, args.patience)