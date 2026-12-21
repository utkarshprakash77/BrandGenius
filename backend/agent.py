"""
agent.py
════════════════════════════════════════════════════════════════
LangGraph pipelines for brand monitoring:
  1. prediction_app  — analyze existing caption → transformer score
  2. generation_app  — retrieve examples → LLM generates 5 captions
                        → transformer ranks all 5

Both pipelines require Ollama running locally with qwen2.5:7b.
If Ollama is unavailable the generation pipeline degrades gracefully.

Fixes applied
─────────────
1. AgentState: Dict → TypedDict  (Dict subclass breaks LangGraph schema validation)
2. LLM availability check: probe Ollama with a test call instead of trusting __init__
3. ChromaDB idx cast: int(idx) to avoid pandas Index type leaking into metadata
4. Syntax error on line 252: escaped quotes inside f-string (\"\") replaced with ''
5. Pipeline 1 score node: now passes brand_avg_er correctly via BRAND_PROFILES lookup
6. Node functions: return new dict instead of mutating state in-place
   (LangGraph merges the returned dict; mutating the input is unreliable)
7. generate_and_rank result: LangGraph returns AddableValuesDict — cast to plain dict
   before calling .update() to avoid AttributeError
"""

import re, json
import warnings
warnings.filterwarnings("ignore")

import chromadb
import pandas as pd
from typing import Dict, List, Optional
from typing_extensions import TypedDict          # FIX 1 — use TypedDict not Dict
from datetime import datetime

from langgraph.graph import StateGraph, END
from langchain_ollama import OllamaLLM
from langchain_core.prompts import ChatPromptTemplate

from predictor import transformer_predict
from utils     import MONTH_NAMES, build_brand_profiles

# ── Dataset & brand profiles ──────────────────────────────────────────────────
_CSV_PATH = "cleaned_social_media_dataset1.csv"

try:
    _df = pd.read_csv(_CSV_PATH)
    BRAND_PROFILES: Dict = build_brand_profiles(_df)
    print(f"✅ Dataset loaded: {len(_df):,} rows | {len(BRAND_PROFILES)} brands")
except FileNotFoundError:
    _df = pd.DataFrame()
    BRAND_PROFILES = {}
    print(f"⚠️  Dataset not found at {_CSV_PATH} — brand profiles unavailable")


# ── ChromaDB vector store ─────────────────────────────────────────────────────

def _setup_chromadb(force_rebuild: bool = False) -> Optional[chromadb.Collection]:
    client = chromadb.PersistentClient(path="./social_media_db_v2")
    if force_rebuild:
        try:
            client.delete_collection("social_posts")
        except Exception:
            pass
    try:
        col = client.get_collection("social_posts")
        print(f"✅ Reusing ChromaDB: {col.count():,} posts")
        return col
    except Exception:
        pass

    if _df.empty:
        print("⚠️  No dataset loaded — skipping ChromaDB build")
        return None

    print("🔨 Building ChromaDB vector store …")
    col = client.create_collection("social_posts", metadata={"hnsw:space": "cosine"})
    texts, metas, ids = [], [], []
    for idx, row in _df.iterrows():
        cap   = str(row.get("caption", "")).strip()[:280]
        brand = str(row.get("brand", ""))
        texts.append(f"{brand} {cap} followers:{row.get('followers', 1_000_000)}")
        metas.append({
            "index"          : int(idx),              # FIX 3 — cast pandas Index → int
            "brand"          : brand,
            "caption"        : cap[:200],
            "likes"          : float(row.get("likes",   0) or 0),
            "comments"       : float(row.get("comments",0) or 0),
            "reposts"        : float(row.get("repost",  0) or 0),
            "views"          : float(row.get("views",   0) or 0),
            "followers"      : float(row.get("followers", 1_000_000) or 1_000_000),
            "engagement_rate": float(row.get("engagement_rate", 0) or 0),
            "month"          : int(row["month"]) if not pd.isna(row.get("month", float("nan"))) else 1,
        })
        ids.append(f"post_{int(idx)}")               # FIX 3 — consistent cast
    for i in range(0, len(texts), 1000):
        col.add(
            documents=texts[i : i + 1000],
            metadatas=metas[i : i + 1000],
            ids=ids[i : i + 1000],
        )
        print(f"  Batch {i // 1000 + 1} ✅")
    print(f"🎉 ChromaDB built: {col.count():,} posts")
    return col


try:
    _collection = _setup_chromadb()
except Exception as exc:
    _collection = None
    print(f"⚠️  ChromaDB unavailable: {exc}")


# ── LLMs (Ollama) ─────────────────────────────────────────────────────────────
# FIX 2 — OllamaLLM.__init__ never raises even if Ollama is offline.
#          Probe with a short call to detect availability at startup.
def _probe_ollama() -> bool:
    try:
        _llm = OllamaLLM(model="qwen2.5:7b", temperature=0.1)
        _llm.invoke("ping")           # actual network call — will raise if offline
        return True
    except Exception:
        return False

_llm_available = _probe_ollama()

if _llm_available:
    llm          = OllamaLLM(model="qwen2.5:7b", temperature=0.10)
    llm_creative = OllamaLLM(model="qwen2.5:7b", temperature=0.75)
    print("✅ Ollama LLM ready (qwen2.5:7b)")
else:
    llm = llm_creative = None
    print("⚠️  Ollama not available — generation will return placeholder captions")


# ── Agent state ───────────────────────────────────────────────────────────────
# FIX 1 — TypedDict is the correct base for LangGraph state schemas.
#          Subclassing Dict directly bypasses Pydantic validation and causes
#          schema errors when LangGraph tries to merge node outputs.
class AgentState(TypedDict):
    brand                : str
    followers            : int
    analysis             : Dict
    similar_posts        : List[Dict]
    predictions          : Dict
    caption              : str
    hashtags             : str
    caption_type         : str
    posting_month        : int
    keywords             : str
    tone                 : str
    extra_context        : str
    generated_captions   : List[Dict]
    best_caption_idx     : int
    posting_tip          : str
    top5_recommendations : List[Dict]


# ═══════════════════════════════════════════════════════════════
# NODE A — analyze existing caption
# ═══════════════════════════════════════════════════════════════
def analyze_caption(state: AgentState) -> Dict:   # FIX 6 — return Dict, not AgentState
    if not _llm_available:
        return {"analysis": {                     # FIX 6 — return new dict, not mutate
            "sentiment": "neutral", "viral_potential": 5,
            "engagement_multiplier": 1.0, "urgency": "medium",
            "content_type": "promotion",
        }}

    prompt = ChatPromptTemplate.from_template(
        "Analyze this social media caption. Return ONLY valid JSON:\n"
        "Caption: {caption}\n"
        "Hashtags: {hashtags}\n"
        '{"sentiment":"positive|negative|neutral","urgency":"high|medium|low",'
        '"viral_potential":1-10,"content_type":"news|sports|promotion|personal|luxury|humor",'
        '"engagement_multiplier":0.5-2.0}'
    )
    try:
        raw = (prompt | llm).invoke({
            "caption" : state.get("caption",  ""),
            "hashtags": state.get("hashtags", ""),
        })
        m = re.search(r"\{[^{}]*(?:\{[^{}]*\}[^{}]*)*\}", str(raw))
        analysis = json.loads(m.group()) if m else {}
    except Exception:
        analysis = {
            "sentiment": "neutral", "viral_potential": 5,
            "engagement_multiplier": 1.0,
        }
    return {"analysis": analysis}                 # FIX 6


# ═══════════════════════════════════════════════════════════════
# NODE B — retrieve similar posts from ChromaDB
# ═══════════════════════════════════════════════════════════════
def retrieve_brand_examples(state: AgentState) -> Dict:   # FIX 6
    brand    = state.get("brand",   "")
    keywords = state.get("keywords","")
    month    = state.get("posting_month", 0)
    profile  = BRAND_PROFILES.get(brand, {})
    is_best  = month in profile.get("best_months", [])

    brand_examples: List[Dict] = []
    if _collection is not None:
        results = _collection.query(
            query_texts=[f"{brand} {keywords} {state.get('caption_type','')}"],
            n_results=25, include=["metadatas", "distances"],
        )
        for meta, dist in zip(results["metadatas"][0], results["distances"][0]):
            if meta.get("brand", "").lower() == brand.lower():
                brand_examples.append({
                    "caption"   : meta.get("caption", ""),
                    "er"        : meta.get("engagement_rate", 0),
                    "likes"     : meta.get("likes",    0),
                    "comments"  : meta.get("comments", 0),
                    "reposts"   : meta.get("reposts",  0),
                    "views"     : meta.get("views",    0),
                    "month"     : meta.get("month",    1),
                    "similarity": round(max(0, 1 - dist), 4),
                })
        brand_examples = sorted(brand_examples, key=lambda x: x["er"], reverse=True)[:6]

    if len(brand_examples) < 3:
        brand_examples = [
            {**ex, "similarity": 0.9}
            for ex in profile.get("top_examples", [])[:6]
        ]

    month_note = (
        f"⭐ {MONTH_NAMES.get(month, '')} is a PEAK month for {brand}"
        if is_best else
        f"ℹ️ {MONTH_NAMES.get(month, '')} is not peak for {brand} — stronger hook needed"
    )

    return {                                      # FIX 6 — return new dict
        "similar_posts": brand_examples,
        "analysis"     : {"month_note": month_note, "is_best_month": is_best},
    }


# ═══════════════════════════════════════════════════════════════
# NODE C — LLM generates 5 caption candidates
# ═══════════════════════════════════════════════════════════════
def generate_captions_node(state: AgentState) -> Dict:    # FIX 6
    brand      = state.get("brand",  "")
    profile    = BRAND_PROFILES.get(brand, {})
    month      = state.get("posting_month", 1)
    month_name = MONTH_NAMES.get(month, "January")
    analysis   = state.get("analysis", {})
    examples   = state.get("similar_posts", [])

    # Fallback captions when Ollama is offline
    if not _llm_available:
        keywords = state.get("keywords", "product")
        fallback = [
            {"text": f"Just dropped: {keywords}. {brand} never misses. #NewDrop",
             "angle": "Hype Drop", "er_tier": "High",
             "why": "Short, punchy, hashtag included"},
            {"text": f"This is what we've been building for. {keywords} — available now. #{brand.replace(' ','')}",
             "angle": "Bold Statement", "er_tier": "High",
             "why": "Urgency without fluff"},
            {"text": f"The {month_name} collection is here. {keywords} reimagined.",
             "angle": "Seasonal Hook", "er_tier": "Medium",
             "why": "Season tie-in boosts relevance"},
            {"text": f"You asked. We listened. {keywords} by {brand}.",
             "angle": "Community Driven", "er_tier": "Medium",
             "why": "Community-first messaging"},
            {"text": f"Not for everyone. {keywords}. Only for those who get it. #LimitedEdition",
             "angle": "Exclusivity Play", "er_tier": "Medium",
             "why": "FOMO-driven scarcity signal"},
        ]
        return {                                  # FIX 6
            "generated_captions": fallback,
            "best_caption_idx"  : 0,
            "posting_tip"       : f"Post mid-morning for best reach in {month_name}.",
        }

    ex_lines = []
    for i, ex in enumerate(examples[:3]):
        cap = ex.get("caption", "").replace("\n", " ")[:100]
        ex_lines.append(
            f'  [{i+1}] "{cap}" '
            f'(ER:{ex.get("er", 0) * 100:.2f}% '
            # FIX 4 — replaced escaped \" inside f-string with '' to fix SyntaxError
            f"Month:{MONTH_NAMES.get(int(ex.get('month', 1)), '')[:3]})"
        )
    ex_block        = "\n".join(ex_lines) or "  (no examples — use brand voice)"
    best_months_str = ", ".join([MONTH_NAMES.get(m, "")[:3] for m in profile.get("best_months", [])])
    avg_len         = profile.get("avg_caption_len", 80)

    prompt_text = (
        f"Social media copywriter task: write 5 captions for {brand}.\n"
        f"Brand facts: followers={profile.get('followers', 1_000_000):,}, "
        f"avg_er={profile.get('avg_er', 0) * 100:.3f}%, "
        f"avg_caption_len=~{avg_len}chars, best_months={best_months_str}.\n"
        f"Posting month: {month_name}. {analysis.get('month_note', '')}\n"
        f"Top real captions (copy their voice & hashtag style):\n{ex_block}\n"
        f"Post type: {state.get('caption_type', 'General')}. "
        f"Keywords: {state.get('keywords', '')}. "
        f"Tone: {state.get('tone', 'brand voice')}. "
        f"Context: {state.get('extra_context', '')}\n"
        f"Rules: match brand voice, ~{avg_len} chars, use hashtags if brand does, "
        f"5 distinct angles, weave keywords naturally.\n"
        f'Reply ONLY with this JSON (no markdown):\n'
        f'{{"captions":['
        f'{{"text":"...","angle":"...","er_tier":"High|Medium|Low","why":"..."}},'
        f'{{"text":"...","angle":"...","er_tier":"High|Medium|Low","why":"..."}},'
        f'{{"text":"...","angle":"...","er_tier":"High|Medium|Low","why":"..."}},'
        f'{{"text":"...","angle":"...","er_tier":"High|Medium|Low","why":"..."}},'
        f'{{"text":"...","angle":"...","er_tier":"High|Medium|Low","why":"..."}}'
        f'],"best_pick":0,"posting_tip":"..."}}'
    )

    raw = None
    try:
        raw     = llm_creative.invoke(prompt_text)
        cleaned = re.sub(r"```json\s*|```\s*", "", str(raw)).strip()
        m       = re.search(r"\{.*\}", cleaned, re.DOTALL)
        parsed  = json.loads(m.group()) if m else {}
        captions= parsed.get("captions", [])[:5]
        best_idx= min(int(parsed.get("best_pick", 0)), max(len(captions) - 1, 0))
        tip     = parsed.get("posting_tip", f"Post mid-morning for best reach in {month_name}.")
    except Exception as e:
        raw_preview = str(raw)[:200] if raw is not None else "<no response>"
        captions = [{"text": raw_preview, "angle": "error", "er_tier": "Low", "why": str(e)[:80]}]
        best_idx = 0
        tip      = f"Post mid-morning for best reach in {month_name}."

    return {                                      # FIX 6
        "generated_captions": captions,
        "best_caption_idx"  : best_idx,
        "posting_tip"       : tip,
    }


# ═══════════════════════════════════════════════════════════════
# NODE D — score all generated captions with Transformer
# ═══════════════════════════════════════════════════════════════
def transformer_score_all(state: AgentState) -> Dict:     # FIX 6
    brand     = state.get("brand", "")
    profile   = BRAND_PROFILES.get(brand, {})
    followers = profile.get("followers", 1_000_000)
    avg_er    = profile.get("avg_er",    0.002)
    month     = state.get("posting_month", 1)
    captions  = state.get("generated_captions", [])

    if not captions:
        return {"top5_recommendations": [], "predictions": {}}  # FIX 6

    scored: List[Dict] = []
    for i, cap in enumerate(captions):
        text   = cap.get("text", "")
        result = transformer_predict(
            caption       = text,
            followers     = followers,
            has_image     = True,
            posting_month = month,
            brand_avg_er  = avg_er,
        )
        scored.append({
            "rank"               : 0,
            "caption_idx"        : i,
            "caption"            : text,
            "angle"              : cap.get("angle",   ""),
            "er_tier"            : cap.get("er_tier", ""),
            "why"                : cap.get("why",     ""),
            "posting_month"      : month,
            "month_name"         : MONTH_NAMES.get(month, ""),
            "predicted_likes"    : result["predicted_likes"],
            "predicted_comments" : result["predicted_comments"],
            "predicted_reposts"  : result["predicted_reposts"],
            "predicted_views"    : result["predicted_views"],
            "total_engagement"   : result["total_engagement"],
            "engagement_rate_pct": result["engagement_rate_pct"],
            "confidence"         : result["confidence"],
        })

    scored.sort(key=lambda x: x["total_engagement"], reverse=True)
    for rank, item in enumerate(scored):
        item["rank"] = rank + 1

    best = scored[0]
    return {                                      # FIX 6 — return new dict
        "top5_recommendations": scored[:5],
        "best_caption_idx"    : best["caption_idx"],
        "predictions"         : {
            "likes"           : best["predicted_likes"],
            "comments"        : best["predicted_comments"],
            "reposts"         : best["predicted_reposts"],
            "views"           : best["predicted_views"],
            "total_engagement": best["total_engagement"],
            "confidence"      : best["confidence"],
            "recommended"     : best["total_engagement"] > 1000,
        },
    }


# ── Compile pipelines ─────────────────────────────────────────────────────────

# Pipeline 1: predict an existing caption
# FIX 5 — score node now looks up brand_avg_er from BRAND_PROFILES so the
#          correct ER anchor is used (original code omitted brand_avg_er entirely)
def _score_node(s: AgentState) -> Dict:
    brand    = s.get("brand", "")
    profile  = BRAND_PROFILES.get(brand, {})
    avg_er   = profile.get("avg_er", 0.002)
    followers= profile.get("followers", s.get("followers", 1_000_000))
    return {
        "predictions": transformer_predict(
            caption       = s.get("caption", ""),
            followers     = followers,
            has_image     = True,
            posting_month = s.get("posting_month", datetime.now().month),
            brand_avg_er  = avg_er,             # FIX 5 — was missing
        )
    }

_pred_wf = StateGraph(AgentState)
_pred_wf.add_node("analyze", analyze_caption)
_pred_wf.add_node("score",   _score_node)
_pred_wf.set_entry_point("analyze")
_pred_wf.add_edge("analyze", "score")
_pred_wf.add_edge("score", END)
prediction_app = _pred_wf.compile()

# Pipeline 2: generate + rank captions
_gen_wf = StateGraph(AgentState)
_gen_wf.add_node("retrieve_examples", retrieve_brand_examples)
_gen_wf.add_node("generate_captions", generate_captions_node)
_gen_wf.add_node("transformer_score", transformer_score_all)
_gen_wf.set_entry_point("retrieve_examples")
_gen_wf.add_edge("retrieve_examples", "generate_captions")
_gen_wf.add_edge("generate_captions", "transformer_score")
_gen_wf.add_edge("transformer_score",  END)
generation_app = _gen_wf.compile()

print("✅ LangGraph pipelines compiled")


# ── Public API ────────────────────────────────────────────────────────────────

def predict_post(caption: str, brand: str = "", hashtags: str = "",
                 posting_month: int = None) -> Dict:
    if brand in BRAND_PROFILES:
        followers = BRAND_PROFILES[brand]["followers"]
        avg_er    = BRAND_PROFILES[brand]["avg_er"]
    else:
        followers = int(_df["followers"].median()) if not _df.empty else 1_000_000
        avg_er    = float(_df["engagement_rate"].mean()) if not _df.empty else 0.002

    month  = posting_month or datetime.now().month
    result = transformer_predict(caption, followers, True, month, avg_er)
    result["brand"]  = brand
    result["avg_er"] = avg_er
    result["er_pct"] = f"{avg_er * 100:.3f}%"
    return result


def generate_and_rank(
    brand        : str,
    caption_type : str,
    posting_month: int,
    keywords     : str,
    tone         : str = "",
    extra_context: str = "",
) -> Dict:
    if brand not in BRAND_PROFILES:
        raise ValueError(f"Brand not found. Available: {list(BRAND_PROFILES.keys())}")
    profile = BRAND_PROFILES[brand]
    # FIX 7 — LangGraph returns AddableValuesDict; cast to plain dict before .update()
    result = dict(generation_app.invoke({
        "brand"              : brand,
        "caption_type"       : caption_type,
        "posting_month"      : posting_month,
        "keywords"           : keywords,
        "tone"               : tone,
        "extra_context"      : extra_context,
        "followers"          : profile["followers"],
        "caption"            : "",
        "hashtags"           : "",
        "analysis"           : {},
        "similar_posts"      : [],
        "predictions"        : {},
        "generated_captions" : [],
        "best_caption_idx"   : 0,
        "posting_tip"        : "",
        "top5_recommendations": [],
    }))
    result.update({
        "brand"       : brand,
        "posting_month": posting_month,
        "caption_type": caption_type,
        "keywords"    : keywords,
    })
    return result