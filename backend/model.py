"""
model.py
════════════════════════════════════════════════════════════════
Transformer architecture for social-media engagement prediction.
4-block encoder with positional embeddings + numeric feature fusion.
"""

import torch
import torch.nn as nn

# ── Global hyper-parameters ──────────────────────────────────────────────────
VOCAB_SIZE = 4000   # bigger vocab → fewer hash collisions
MAX_LEN    = 48
D_MODEL    = 64     # kept small — right size for ~13 K samples
N_FEAT     = 8


class TransformerBlock(nn.Module):
    def __init__(self, d_model: int = D_MODEL, nhead: int = 4, dim_feedforward: int = 256):
        super().__init__()
        self.self_attn = nn.MultiheadAttention(d_model, nhead, dropout=0.1, batch_first=True)
        self.norm1     = nn.LayerNorm(d_model)
        self.norm2     = nn.LayerNorm(d_model)
        self.ffn = nn.Sequential(
            nn.Linear(d_model, dim_feedforward), nn.GELU(), nn.Dropout(0.1),
            nn.Linear(dim_feedforward, d_model),
        )
        self.dropout = nn.Dropout(0.1)

    def forward(self, x: torch.Tensor) -> torch.Tensor:
        attn_out, _ = self.self_attn(x, x, x)
        x = self.norm1(x + self.dropout(attn_out))
        x = self.norm2(x + self.dropout(self.ffn(x)))
        return x


class EngagementPredictor(nn.Module):
    """
    Text (token IDs) + numeric features → [likes, comments, reposts, views] in log-space.

    Architecture
    ────────────
    token embeddings + learned positional encoding
        → 4 × TransformerBlock
        → global average pool  (text_feat, D_MODEL)
    numeric features
        → Linear → GELU → LayerNorm  (feat_proj, D_MODEL)
    [text_feat || feat_proj]
        → LayerNorm → Dropout → Linear(128) → GELU → Dropout → Linear(4)
    """

    def __init__(self, n_feat: int = N_FEAT):
        super().__init__()
        self.embedding = nn.Embedding(VOCAB_SIZE, D_MODEL, padding_idx=0)
        self.pos_enc   = nn.Parameter(torch.randn(MAX_LEN, D_MODEL) * 0.02)

        self.transformer_blocks = nn.ModuleList(
            [TransformerBlock() for _ in range(4)]
        )
        self.global_pool  = nn.AdaptiveAvgPool1d(1)
        self.feature_proj = nn.Sequential(
            nn.Linear(n_feat, D_MODEL), nn.GELU(), nn.LayerNorm(D_MODEL)
        )
        self.output_head = nn.Sequential(
            nn.LayerNorm(D_MODEL * 2), nn.Dropout(0.3),
            nn.Linear(D_MODEL * 2, 256), nn.GELU(), nn.Dropout(0.2),
            nn.Linear(256, 128), nn.GELU(),
            nn.Linear(128, 4),
        )
        self._init_weights()

    def _init_weights(self):
        nn.init.normal_(self.embedding.weight, std=0.02)
        for m in self.modules():
            if isinstance(m, nn.Linear):
                nn.init.xavier_uniform_(m.weight)
                if m.bias is not None:
                    nn.init.zeros_(m.bias)

    def forward(self, text: torch.Tensor, features: torch.Tensor) -> torch.Tensor:
        x = self.embedding(text) + self.pos_enc[: text.size(1)].unsqueeze(0)
        for block in self.transformer_blocks:
            x = block(x)
        text_feat = self.global_pool(x.transpose(1, 2)).squeeze(-1)
        combined  = torch.cat([text_feat, self.feature_proj(features)], dim=1)
        return self.output_head(combined)


def count_parameters(model: nn.Module) -> int:
    return sum(p.numel() for p in model.parameters() if p.requires_grad)