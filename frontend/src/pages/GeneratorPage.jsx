// src/pages/GeneratorPage.jsx
import { useState } from "react";
import { generateCaptions } from "../services/api";
import { Icon, LoadingBar, ConfBadge, ApiError, BrandSelect } from "../components/UI";
import { MONTHS, CAPTION_TYPES } from "../constants";

export default function GeneratorPage({ brands, selectedBrand }) {
  const [brand,       setBrand]       = useState(selectedBrand);
  const [capType,     setCapType]     = useState(CAPTION_TYPES[0]);
  const [month,       setMonth]       = useState(new Date().getMonth() + 1);
  const [keywords,    setKeywords]    = useState("");
  const [tone,        setTone]        = useState("");
  const [context,     setContext]     = useState("");
  const [loading,     setLoading]     = useState(false);
  const [results,     setResults]     = useState(null);
  const [error,       setError]       = useState(null);
  const [copied,      setCopied]      = useState(null);
  const [postingTip,  setPostingTip]  = useState("");

  const brandProfile = brands.find(b => b.name === brand) || {};

  const handleGenerate = async () => {
    if (!keywords.trim()) { setError("Keywords are required."); return; }
    setLoading(true);
    setError(null);
    setResults(null);

    const { data, error: err } = await generateCaptions(
      brand, capType, month, keywords, tone, context
    );
    setLoading(false);
    if (err) { setError(err); return; }
    setResults(data.top5_recommendations || []);
    setPostingTip(data.posting_tip || "");
  };

  const copyCaption = (text, idx) => {
    navigator.clipboard?.writeText(text).catch(() => {});
    setCopied(idx);
    setTimeout(() => setCopied(null), 2000);
  };

  return (
    <div className="fade-in">
      <div className="topbar">
        <div>
          <div className="page-title">Caption AI</div>
          <div className="page-sub">Generate &amp; rank captions using the Transformer model</div>
        </div>
      </div>

      <div className="generator-grid">
        {/* ── Left: form ── */}
        <div className="card">
          <div className="card-title">Configure Post</div>
          <div className="card-sub">All fields except tone &amp; context are required</div>

          <div className="form-row">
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

          <div style={{ marginBottom:16 }}>
            <label className="input-label" style={{ display:"block", marginBottom:6 }}>Caption Type</label>
            <select className="select-field" value={capType} onChange={e => setCapType(e.target.value)}>
              {CAPTION_TYPES.map(t => <option key={t}>{t}</option>)}
            </select>
          </div>

          <div style={{ marginBottom:16 }}>
            <label className="input-label" style={{ display:"block", marginBottom:6 }}>Keywords *</label>
            <input className="input-field" placeholder="e.g. Air Max, summer drop, limited edition"
              value={keywords} onChange={e => setKeywords(e.target.value)} />
          </div>

          <div style={{ marginBottom:16 }}>
            <label className="input-label" style={{ display:"block", marginBottom:6 }}>Tone</label>
            <input className="input-field" placeholder="e.g. bold and inspirational, cryptic hype…"
              value={tone} onChange={e => setTone(e.target.value)} />
          </div>

          <div style={{ marginBottom:24 }}>
            <label className="input-label" style={{ display:"block", marginBottom:6 }}>Extra Context</label>
            <textarea className="textarea-field" rows={3}
              placeholder="Campaign details, launch info, audience notes…"
              value={context} onChange={e => setContext(e.target.value)} />
          </div>

          <ApiError error={error} />

          <button className="btn-generate" onClick={handleGenerate}
            disabled={loading || !keywords.trim()} style={{ width:"100%", justifyContent:"center" }}>
            <Icon name="zap" size={16} />
            {loading ? "Generating & Scoring…" : "Generate + Rank Captions"}
          </button>

          {loading && <LoadingBar />}

          {/* Brand context card */}
          <div style={{ marginTop:20, padding:"16px", background:"var(--bg3)", borderRadius:12 }}>
            <div style={{ fontSize:11, color:"#535E78", textTransform:"uppercase", letterSpacing:"0.8px", marginBottom:10 }}>
              Brand Context
            </div>
            <div style={{ display:"flex", justifyContent:"space-between", fontSize:13, marginBottom:6 }}>
              <span style={{ color:"#8B96B0" }}>Followers</span>
              <span style={{ fontWeight:600 }}>{brandProfile.followers?.toLocaleString() ?? "—"}</span>
            </div>
            <div style={{ display:"flex", justifyContent:"space-between", fontSize:13, marginBottom:6 }}>
              <span style={{ color:"#8B96B0" }}>Avg ER (PRIMARY)</span>
              <span style={{ fontWeight:600, color:"#10B981" }}>
                {brandProfile.avg_er ? `${(brandProfile.avg_er * 100).toFixed(3)}%` : "—"}
              </span>
            </div>
            <div style={{ fontSize:11, color:"#535E78", marginTop:8 }}>Peak months</div>
            <div className="month-pills" style={{ marginTop:6 }}>
              {MONTHS.map((m, i) => (
                <span key={m} className={`month-pill ${brandProfile.best_months?.includes(i + 1) ? "best" : ""}`}>
                  {m}
                </span>
              ))}
            </div>
          </div>
        </div>

        {/* ── Right: results ── */}
        <div>
          {!results && !loading && (
            <div className="card" style={{ textAlign:"center", padding:"60px 24px" }}>
              <div style={{ fontFamily:"Syne", fontSize:18, fontWeight:700, marginBottom:8 }}>Ready to Generate</div>
              <div style={{ color:"#8B96B0", fontSize:14 }}>
                Fill in the form and click Generate to get 5 AI-crafted captions ranked by predicted engagement.
              </div>
            </div>
          )}

          {loading && (
            <div className="card" style={{ textAlign:"center", padding:"60px 24px" }}>
              <div style={{ fontFamily:"Syne", fontSize:18, fontWeight:700, marginBottom:8 }}>AI is writing…</div>
              <div style={{ color:"#8B96B0", fontSize:14, marginBottom:16 }}>
                LLM generating 5 captions · Transformer scoring each one
              </div>
              <LoadingBar />
            </div>
          )}

          {results?.map((item, idx) => (
            <div key={idx} className={`caption-card ${item.rank === 1 ? "top" : ""}`}>
              <button className="copy-btn" onClick={() => copyCaption(item.caption, idx)}>
                <Icon name={copied === idx ? "check" : "copy"} size={12} />
              </button>

              <div className={`caption-rank ${item.rank === 1 ? "rank-1" : "rank-2"}`}>
                {item.rank === 1 ? "🥇 Rank 1 — Recommended"
                  : item.rank === 2 ? "🥈 Rank 2"
                  : item.rank === 3 ? "🥉 Rank 3"
                  : `#${item.rank}`}
                {" · "}{item.angle}
              </div>

              <div className="caption-text">{item.caption}</div>

              <div style={{ fontSize:12, color:"#535E78", marginBottom:10, fontStyle:"italic" }}>
                {item.why}
              </div>

              <div className="caption-meta">
                <span className="meta-item"><Icon name="heart" size={12} />{item.predicted_likes?.toLocaleString()} likes</span>
                <span className="meta-item"><Icon name="eye"   size={12} />{item.predicted_views?.toLocaleString()} views</span>
                <span className="meta-item"><Icon name="repeat"size={12} />{item.predicted_reposts?.toLocaleString()} reposts</span>
                <ConfBadge level={item.confidence} />
              </div>

              <div style={{ marginTop:10, fontSize:12, color:"#8B96B0" }}>
                Total engagement: <strong style={{ color:"var(--text)" }}>
                  {item.total_engagement?.toLocaleString()}
                </strong> · ER: {item.engagement_rate_pct}
              </div>
            </div>
          ))}

          {postingTip && results?.length > 0 && (
            <div style={{
              padding:"14px 18px", background:"rgba(99,102,241,0.08)",
              borderRadius:12, borderLeft:"3px solid var(--accent)",
              fontSize:13, color:"#8B96B0", marginTop:4,
            }}>
              💡 <strong style={{ color:"var(--text)" }}>Posting tip:</strong> {postingTip}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
