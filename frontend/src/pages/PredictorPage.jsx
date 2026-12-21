// src/pages/PredictorPage.jsx
import { useState } from "react";
import { predictCaption } from "../services/api";
import { Icon, AnimatedNumber, LoadingBar, ConfBadge, ApiError, BrandSelect } from "../components/UI";
import { MONTHS, BRAND_COLORS } from "../constants";

export default function PredictorPage({ brands, selectedBrand }) {
  const [brand,   setBrand]   = useState(selectedBrand);
  const [caption, setCaption] = useState("");
  const [month,   setMonth]   = useState(new Date().getMonth() + 1);
  const [result,  setResult]  = useState(null);
  const [loading, setLoading] = useState(false);
  const [error,   setError]   = useState(null);

  const brandProfile = brands.find(b => b.name === brand) || {};
  const color = BRAND_COLORS[brand] || "#6366F1";
  const bestMonths = brandProfile.best_months || [];

  const handlePredict = async () => {
    if (!caption.trim()) { setError("Please enter a caption."); return; }
    setLoading(true);
    setError(null);
    const { data, error: err } = await predictCaption(caption, brand, "", month);
    setLoading(false);
    if (err) { setError(err); return; }
    setResult(data);
  };

  const nTags  = (caption.match(/#\w+/g) || []).length;
  const nWords = caption.split(/\s+/).filter(Boolean).length;

  return (
    <div className="fade-in">
      <div className="topbar">
        <div>
          <div className="page-title">Engagement Predictor</div>
          <div className="page-sub">Score any caption with the Transformer model before you post</div>
        </div>
      </div>

      <div style={{ display:"grid", gridTemplateColumns:"1fr 1fr", gap:24 }}>
        {/* ── Left: input ── */}
        <div className="card">
          <div className="card-title">Caption Input</div>
          <div className="card-sub">Paste your caption to get an engagement forecast</div>

          <div className="form-row" style={{ marginBottom:16 }}>
            <div>
              <label className="input-label" style={{ display:"block", marginBottom:6 }}>Brand</label>
              <BrandSelect brands={brands} value={brand} onChange={setBrand} style={{ width:"100%" }} />
            </div>
            <div>
              <label className="input-label" style={{ display:"block", marginBottom:6 }}>Post Month</label>
              <select className="select-field" value={month} onChange={e => setMonth(+e.target.value)}>
                {MONTHS.map((m, i) => <option key={m} value={i + 1}>{m}</option>)}
              </select>
            </div>
          </div>

          <div style={{ marginBottom:20 }}>
            <label className="input-label" style={{ display:"block", marginBottom:6 }}>Your Caption</label>
            <textarea className="textarea-field" rows={8}
              placeholder="Paste your caption here, including hashtags…"
              value={caption} onChange={e => setCaption(e.target.value)} />
          </div>

          <div style={{ display:"flex", justifyContent:"space-between", marginBottom:12 }}>
            <span style={{ fontSize:12, color:"#535E78" }}>
              {caption.length} chars · {nWords} words · {nTags} hashtags
            </span>
          </div>

          <ApiError error={error} />

          <button className="btn-generate" onClick={handlePredict}
            disabled={loading || !caption.trim()}
            style={{ width:"100%", justifyContent:"center" }}>
            {loading ? "Scoring…" : "Predict Engagement →"}
          </button>
          {loading && <LoadingBar />}

          {/* ER anchor bar */}
          <div style={{ marginTop:20, padding:"14px", background:"var(--bg3)", borderRadius:10 }}>
            <div style={{ fontSize:11, color:"#535E78", marginBottom:8, textTransform:"uppercase", letterSpacing:"0.8px" }}>
              Brand ER Anchor (Primary Driver)
            </div>
            <div style={{ display:"flex", alignItems:"center", gap:10 }}>
              <div style={{ flex:1, background:"var(--surface2)", borderRadius:4, height:6 }}>
                <div style={{
                  width:`${Math.min(100, (brandProfile.avg_er || 0) * 10000)}%`,
                  height:"100%",
                  background:`linear-gradient(90deg,${color},#6366F1)`,
                  borderRadius:4,
                  transition:"width 0.4s",
                }} />
              </div>
              <span style={{ fontWeight:600, color, minWidth:54 }}>
                {brandProfile.avg_er ? `${(brandProfile.avg_er * 100).toFixed(3)}%` : "—"}
              </span>
            </div>
            <div style={{ marginTop:8, fontSize:11, color:"#535E78" }}>
              Peak months:{" "}
              {bestMonths.length
                ? bestMonths.map(m => MONTHS[m - 1]).join(", ")
                : "N/A"}
            </div>
          </div>
        </div>

        {/* ── Right: results ── */}
        <div className="card">
          <div className="card-title">Predicted Engagement</div>
          <div className="card-sub">Transformer model output · Anchored to brand ER baseline</div>

          {!result ? (
            <div style={{ textAlign:"center", padding:"60px 0" }}>
              <div style={{ color:"#535E78", fontSize:14 }}>Your prediction will appear here after scoring</div>
            </div>
          ) : (
            <div className="fade-in">
              {/* Confidence + ER */}
              <div style={{
                marginBottom:20, padding:"14px 18px", background:"var(--bg3)",
                borderRadius:12, display:"flex", alignItems:"center", justifyContent:"space-between",
              }}>
                <div>
                  <div style={{ fontSize:11, color:"#535E78", textTransform:"uppercase", marginBottom:6 }}>
                    Confidence
                  </div>
                  <ConfBadge level={result.confidence} />
                </div>
                <div style={{ textAlign:"right" }}>
                  <div style={{ fontSize:11, color:"#535E78", marginBottom:4 }}>Eng Rate</div>
                  <div style={{ fontFamily:"Syne", fontWeight:700, fontSize:20, color:"#10B981" }}>
                    {result.engagement_rate_pct}
                  </div>
                </div>
              </div>

              {/* Metric tiles */}
              <div className="prediction-grid">
                {[
                  { icon:"❤️", val:result.predicted_likes,    label:"Predicted Likes"   },
                  { icon:"💬", val:result.predicted_comments,  label:"Comments"          },
                  { icon:"🔄", val:result.predicted_reposts,   label:"Reposts"           },
                  { icon:"👁️", val:result.predicted_views,     label:"Views"             },
                ].map((m, i) => (
                  <div key={i} className="pred-metric">
                    <div className="pred-metric-icon">{m.icon}</div>
                    <div className="pred-metric-val"><AnimatedNumber value={m.val} /></div>
                    <div className="pred-metric-label">{m.label}</div>
                  </div>
                ))}
              </div>

              {/* Total */}
              <div style={{ padding:"16px", background:"var(--bg3)", borderRadius:12, marginBottom:16 }}>
                <div style={{ fontSize:11, color:"#535E78", textTransform:"uppercase", marginBottom:4 }}>
                  Total Engagement
                </div>
                <div style={{ fontFamily:"Syne", fontWeight:800, fontSize:32, marginBottom:6 }}>
                  <AnimatedNumber value={result.total_engagement} />
                </div>
                <div style={{ fontSize:12, color:"#8B96B0" }}>
                  ER Scale: <strong>{result.er_scale}×</strong> ·{" "}
                  Followers nudge: <strong>{result.fol_nudge}×</strong>
                </div>
              </div>

              {/* Notes */}
              <div style={{
                padding:"14px", background:"rgba(99,102,241,0.08)", borderRadius:10,
                borderLeft:"3px solid var(--accent)", fontSize:13, color:"#8B96B0",
              }}>
                💡 Predictions anchor to <strong style={{ color:"var(--text)" }}>{brand}</strong>'s
                historical ER of{" "}
                <strong style={{ color:"#10B981" }}>
                  {brandProfile.avg_er ? `${(brandProfile.avg_er * 100).toFixed(3)}%` : "—"}
                </strong>.
                Follower count acts as a secondary nudge only.
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
