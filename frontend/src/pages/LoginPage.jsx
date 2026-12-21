// src/pages/LoginPage.jsx
import { useState } from "react";
import { login as apiLogin } from "../services/api";
import { LoadingBar } from "../components/UI";

export default function LoginPage({ onLogin }) {
  const [email,    setEmail]    = useState("");
  const [password, setPassword] = useState("");
  const [loading,  setLoading]  = useState(false);
  const [error,    setError]    = useState("");

  const handleSubmit = async () => {
    if (!email || !password) { setError("Please fill in all fields."); return; }
    setLoading(true);
    setError("");
    const { data, error: err } = await apiLogin(email, password);
    setLoading(false);
    if (err) { setError(err); return; }
    onLogin(data.user);
  };

  const fillDemo = () => { setEmail("demo@example.com"); setPassword("change-me"); };

  return (
    <div className="login-page">
      <div className="login-bg-orb" style={{ width:500, height:500, background:"rgba(99,102,241,0.12)", top:-100, right:-100 }} />
      <div className="login-bg-orb" style={{ width:400, height:400, background:"rgba(139,92,246,0.08)", bottom:-80, left:-80 }} />
      <div className="login-bg-orb" style={{ width:300, height:300, background:"rgba(6,182,212,0.06)", top:"40%", left:"30%" }} />

      <div className="login-card fade-in">
        <div className="login-logo">
          <div className="logo-mark">BP</div>
          <span className="logo-text">BrandGenius</span>
        </div>

        <div className="login-headline">Welcome back,<br/>creator. 👋</div>
        <div className="login-sub">Sign in to manage your brand intelligence dashboard.</div>

        {error && (
          <div style={{
            padding:"12px 14px", background:"rgba(239,68,68,0.08)",
            border:"1px solid rgba(239,68,68,0.3)", borderRadius:10,
            color:"#EF4444", fontSize:13, marginBottom:16,
          }}>{error}</div>
        )}

        <div className="input-group">
          <label className="input-label">Email</label>
          <input
            className="input-field" type="email" placeholder="you@company.com"
            value={email} onChange={e => setEmail(e.target.value)}
          />
        </div>
        <div className="input-group" style={{ marginBottom:28 }}>
          <label className="input-label">Password</label>
          <input
            className="input-field" type="password" placeholder="••••••••"
            value={password} onChange={e => setPassword(e.target.value)}
            onKeyDown={e => e.key === "Enter" && handleSubmit()}
          />
        </div>

        {loading && <LoadingBar />}

        <button className="btn-primary" onClick={handleSubmit} disabled={loading}>
          {loading ? "Signing in…" : "Sign In →"}
        </button>

        <div className="login-demo">
          No account?{" "}
          <span onClick={fillDemo} style={{ color:"var(--accent)", cursor:"pointer" }}>
            Use demo credentials
          </span>
        </div>

        <div style={{ marginTop:24, padding:"14px", background:"var(--bg3)", borderRadius:10, fontSize:12, color:"var(--text3)" }}>
          <strong style={{ color:"var(--text2)" }}>Demo credentials</strong><br/>
          Email: demo@example.com &nbsp;·&nbsp; Password: change-me
        </div>
      </div>
    </div>
  );
}
