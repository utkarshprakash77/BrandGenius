// src/App.jsx
import { useState, useEffect } from "react";
import LoginPage    from "./pages/LoginPage";
import DashboardPage from "./pages/DashboardPage";
import AnalyticsPage from "./pages/AnalyticsPage";
import GeneratorPage from "./pages/GeneratorPage";
import PredictorPage from "./pages/PredictorPage";
import BrandsPage    from "./pages/BrandsPage";
import Sidebar       from "./components/Sidebar";
import { fetchBrands, checkHealth } from "./services/api";

const GLOBAL_CSS = `
@import url('https://fonts.googleapis.com/css2?family=Syne:wght@400;600;700;800&family=DM+Sans:ital,opsz,wght@0,9..40,300;0,9..40,400;0,9..40,500;1,9..40,300&display=swap');

*, *::before, *::after { box-sizing: border-box; margin: 0; padding: 0; }

:root {
  --bg      : #080B14;
  --bg2     : #0D1120;
  --bg3     : #111827;
  --surface : #161D2E;
  --surface2: #1C2438;
  --border  : rgba(255,255,255,0.06);
  --border2 : rgba(255,255,255,0.10);
  --text    : #F0F4FF;
  --text2   : #8B96B0;
  --text3   : #535E78;
  --accent  : #6366F1;
  --accent2 : #8B5CF6;
  --accent3 : #06B6D4;
  --green   : #10B981;
  --red     : #EF4444;
  --gold    : #F59E0B;
  --glow    : rgba(99,102,241,0.15);
  --glow2   : rgba(99,102,241,0.30);
}

body {
  background: var(--bg);
  color: var(--text);
  font-family: 'DM Sans', sans-serif;
  overflow-x: hidden;
  line-height: 1.5;
}

/* ── Layout ───────────────────────────────────────────────────────────────── */
.app    { display: flex; min-height: 100vh; }
.main   { margin-left: 240px; flex: 1; padding: 32px; min-height: 100vh; background: var(--bg); }

/* ── Login ────────────────────────────────────────────────────────────────── */
.login-page {
  width: 100vw; min-height: 100vh;
  display: flex; align-items: center; justify-content: center;
  background: var(--bg); position: relative; overflow: hidden;
}
.login-bg-orb { position: absolute; border-radius: 50%; filter: blur(120px); pointer-events: none; }
.login-card {
  background: var(--surface); border: 1px solid var(--border2);
  border-radius: 24px; padding: 48px 44px; width: 440px;
  position: relative; z-index: 1;
  box-shadow: 0 32px 64px rgba(0,0,0,0.5), 0 0 0 1px rgba(99,102,241,0.1);
}
.login-logo  { display: flex; align-items: center; gap: 10px; margin-bottom: 32px; }
.logo-mark {
  width: 40px; height: 40px; border-radius: 12px;
  background: linear-gradient(135deg, var(--accent), var(--accent2));
  display: flex; align-items: center; justify-content: center;
  font-family: 'Syne', sans-serif; font-weight: 800; font-size: 18px; color: #fff;
}
.logo-text  { font-family: 'Syne', sans-serif; font-weight: 800; font-size: 22px; letter-spacing: -0.5px; }
.login-headline { font-family: 'Syne', sans-serif; font-size: 28px; font-weight: 700; line-height: 1.2; margin-bottom: 8px; }
.login-sub  { color: var(--text2); font-size: 14px; margin-bottom: 32px; }
.input-group { margin-bottom: 20px; }
.input-label {
  display: block; font-size: 11px; font-weight: 600; color: var(--text2);
  margin-bottom: 8px; text-transform: uppercase; letter-spacing: 0.8px;
}
.input-field {
  width: 100%; background: var(--bg3); border: 1px solid var(--border2);
  border-radius: 12px; padding: 14px 16px; color: var(--text);
  font-family: 'DM Sans', sans-serif; font-size: 15px;
  transition: all 0.2s; outline: none;
}
.input-field:focus  { border-color: var(--accent); box-shadow: 0 0 0 3px var(--glow); }
.input-field::placeholder { color: var(--text3); }
.btn-primary {
  width: 100%; padding: 15px; border-radius: 12px; border: none;
  background: linear-gradient(135deg, var(--accent), var(--accent2));
  color: #fff; font-family: 'Syne', sans-serif; font-weight: 700; font-size: 16px;
  cursor: pointer; transition: all 0.2s; letter-spacing: 0.3px;
  box-shadow: 0 8px 24px rgba(99,102,241,0.35);
}
.btn-primary:hover   { transform: translateY(-1px); box-shadow: 0 12px 32px rgba(99,102,241,0.5); }
.btn-primary:active  { transform: translateY(0); }
.btn-primary:disabled { opacity: 0.5; cursor: not-allowed; transform: none; box-shadow: none; }
.login-demo { text-align: center; margin-top: 20px; color: var(--text3); font-size: 13px; }

/* ── Sidebar ──────────────────────────────────────────────────────────────── */
.sidebar {
  width: 240px; min-height: 100vh;
  background: var(--surface); border-right: 1px solid var(--border);
  display: flex; flex-direction: column; padding: 24px 16px;
  position: fixed; left: 0; top: 0; bottom: 0; z-index: 100;
}
.sidebar-logo { display: flex; align-items: center; gap: 10px; margin-bottom: 40px; padding: 0 8px; }
.nav-section  { margin-bottom: 8px; }
.nav-label    {
  font-size: 10px; color: var(--text3); font-weight: 600;
  text-transform: uppercase; letter-spacing: 1.2px;
  padding: 0 12px; margin-bottom: 6px;
}
.nav-item {
  display: flex; align-items: center; gap: 12px;
  padding: 11px 12px; border-radius: 10px; cursor: pointer;
  color: var(--text2); font-size: 14px; font-weight: 400;
  transition: all 0.15s; margin-bottom: 2px; user-select: none;
}
.nav-item:hover  { background: var(--surface2); color: var(--text); }
.nav-item.active { background: var(--glow2); color: var(--accent); font-weight: 500; }
.sidebar-bottom  { margin-top: auto; border-top: 1px solid var(--border); padding-top: 16px; }
.user-card {
  display: flex; align-items: center; gap: 12px;
  padding: 10px 12px; border-radius: 10px; cursor: pointer;
  transition: background 0.15s;
}
.user-card:hover { background: var(--surface2); }
.avatar {
  width: 36px; height: 36px; border-radius: 10px;
  background: linear-gradient(135deg, var(--accent), var(--accent2));
  display: flex; align-items: center; justify-content: center;
  font-family: 'Syne', sans-serif; font-weight: 700; font-size: 14px;
  color: #fff; flex-shrink: 0;
}
.user-name { font-size: 13px; font-weight: 500; }
.user-role { font-size: 11px; color: var(--text3); }

/* ── Topbar ───────────────────────────────────────────────────────────────── */
.topbar {
  display: flex; align-items: center; justify-content: space-between;
  margin-bottom: 32px;
}
.page-title   { font-family: 'Syne', sans-serif; font-size: 26px; font-weight: 800; }
.page-sub     { color: var(--text2); font-size: 14px; margin-top: 2px; }
.topbar-actions { display: flex; align-items: center; gap: 12px; }
.brand-selector {
  background: var(--surface); border: 1px solid var(--border2);
  border-radius: 10px; padding: 9px 14px; color: var(--text);
  font-family: 'DM Sans', sans-serif; font-size: 14px; outline: none; cursor: pointer;
}

/* ── Stats grid ───────────────────────────────────────────────────────────── */
.stats-grid { display: grid; grid-template-columns: repeat(4,1fr); gap: 16px; margin-bottom: 28px; }
.stat-card {
  background: var(--surface); border: 1px solid var(--border);
  border-radius: 16px; padding: 22px;
  transition: all 0.2s; position: relative; overflow: hidden;
}
.stat-card:hover { border-color: var(--border2); transform: translateY(-2px); }
.stat-card::before {
  content: ''; position: absolute; top: 0; left: 0; right: 0; height: 2px;
  background: var(--card-accent, linear-gradient(90deg,var(--accent),var(--accent2)));
}
.stat-icon {
  width: 40px; height: 40px; border-radius: 10px;
  display: flex; align-items: center; justify-content: center; margin-bottom: 16px;
}
.stat-value { font-family: 'Syne', sans-serif; font-size: 28px; font-weight: 800; line-height: 1; margin-bottom: 4px; }
.stat-label { color: var(--text2); font-size: 12px; text-transform: uppercase; letter-spacing: 0.8px; font-weight: 500; }
.stat-change { font-size: 12px; margin-top: 8px; }
.change-up   { color: var(--green); }
.change-down { color: var(--red);   }

/* ── Cards ────────────────────────────────────────────────────────────────── */
.card {
  background: var(--surface); border: 1px solid var(--border);
  border-radius: 16px; padding: 24px;
}
.card-title { font-family: 'Syne', sans-serif; font-size: 16px; font-weight: 700; margin-bottom: 4px; }
.card-sub   { color: var(--text2); font-size: 13px; margin-bottom: 20px; }
.grid-2 { display: grid; grid-template-columns: 1fr 1fr; gap: 20px; margin-bottom: 20px; }
.grid-3 { display: grid; grid-template-columns: 2fr 1fr; gap: 20px; margin-bottom: 20px; }

/* ── Brand table ──────────────────────────────────────────────────────────── */
.brand-table { width: 100%; border-collapse: collapse; }
.brand-table th {
  text-align: left; font-size: 11px; color: var(--text3);
  text-transform: uppercase; letter-spacing: 0.8px; font-weight: 600;
  padding: 8px 12px; border-bottom: 1px solid var(--border);
}
.brand-table td { padding: 13px 12px; font-size: 14px; border-bottom: 1px solid var(--border); }
.brand-table tr:hover td   { background: var(--surface2); }
.brand-table tr:last-child td { border-bottom: none; }
.brand-pill  { display: inline-flex; align-items: center; gap: 8px; font-weight: 500; }
.brand-dot   { width: 8px; height: 8px; border-radius: 50%; flex-shrink: 0; }
.er-bar-container { background: var(--bg3); border-radius: 4px; height: 6px; width: 80px; }
.er-bar       { border-radius: 4px; height: 6px; transition: width 0.4s; }

/* ── Generator ────────────────────────────────────────────────────────────── */
.generator-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 24px; }
.form-row { display: grid; grid-template-columns: 1fr 1fr; gap: 16px; margin-bottom: 16px; }
.select-field {
  width: 100%; background: var(--bg3); border: 1px solid var(--border2);
  border-radius: 12px; padding: 12px 14px; color: var(--text);
  font-family: 'DM Sans', sans-serif; font-size: 14px; outline: none; cursor: pointer;
}
.select-field:focus { border-color: var(--accent); }
.textarea-field {
  width: 100%; background: var(--bg3); border: 1px solid var(--border2);
  border-radius: 12px; padding: 14px 16px; color: var(--text);
  font-family: 'DM Sans', sans-serif; font-size: 14px; outline: none; resize: none;
  transition: all 0.2s;
}
.textarea-field:focus { border-color: var(--accent); box-shadow: 0 0 0 3px var(--glow); }
.textarea-field::placeholder { color: var(--text3); }
.btn-generate {
  padding: 13px 24px; border-radius: 12px; border: none;
  background: linear-gradient(135deg, var(--accent), var(--accent2));
  color: #fff; font-family: 'Syne', sans-serif; font-weight: 700; font-size: 15px;
  cursor: pointer; transition: all 0.2s;
  box-shadow: 0 8px 24px rgba(99,102,241,0.3);
  display: flex; align-items: center; gap: 8px;
}
.btn-generate:hover    { transform: translateY(-1px); box-shadow: 0 12px 32px rgba(99,102,241,0.5); }
.btn-generate:disabled { opacity: 0.5; cursor: not-allowed; transform: none; box-shadow: none; }

/* ── Caption cards ────────────────────────────────────────────────────────── */
.caption-card {
  background: var(--bg3); border: 1px solid var(--border2);
  border-radius: 14px; padding: 20px; margin-bottom: 12px;
  transition: all 0.2s; cursor: pointer; position: relative;
}
.caption-card:hover { border-color: var(--accent); background: var(--surface2); }
.caption-card.top   {
  border-color: var(--accent);
  background: linear-gradient(135deg,rgba(99,102,241,0.1),rgba(139,92,246,0.05));
}
.caption-rank  { font-family: 'Syne', sans-serif; font-size: 11px; font-weight: 700; text-transform: uppercase; letter-spacing: 0.8px; margin-bottom: 10px; }
.rank-1 { color: var(--gold); }
.rank-2 { color: var(--text2); }
.caption-text  { font-size: 14px; line-height: 1.6; margin-bottom: 12px; color: var(--text); }
.caption-meta  { display: flex; gap: 12px; flex-wrap: wrap; align-items: center; }
.meta-item     { display: flex; align-items: center; gap: 5px; font-size: 12px; color: var(--text2); }
.meta-item svg { color: var(--accent3); }
.confidence-badge {
  display: inline-flex; align-items: center; padding: 3px 9px;
  border-radius: 6px; font-size: 11px; font-weight: 600; text-transform: uppercase; letter-spacing: 0.5px;
}
.conf-high { background: rgba(16,185,129,0.15);  color: var(--green);  }
.conf-good { background: rgba(99,102,241,0.15);  color: var(--accent); }
.conf-low  { background: rgba(239,68,68,0.10);   color: var(--red);    }
.copy-btn {
  position: absolute; top: 16px; right: 16px;
  width: 28px; height: 28px; border-radius: 8px;
  background: var(--surface); border: 1px solid var(--border2);
  display: flex; align-items: center; justify-content: center;
  cursor: pointer; color: var(--text2); transition: all 0.15s;
}
.copy-btn:hover { color: var(--accent); border-color: var(--accent); }

/* ── Predictor ────────────────────────────────────────────────────────────── */
.prediction-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 12px; margin-bottom: 16px; }
.pred-metric {
  background: var(--bg3); border: 1px solid var(--border);
  border-radius: 12px; padding: 16px; text-align: center;
}
.pred-metric-icon  { font-size: 22px; margin-bottom: 6px; }
.pred-metric-val   { font-family: 'Syne', sans-serif; font-size: 22px; font-weight: 800; }
.pred-metric-label { font-size: 11px; color: var(--text2); text-transform: uppercase; letter-spacing: 0.6px; margin-top: 2px; }

/* ── Analytics tabs ───────────────────────────────────────────────────────── */
.tab-group  { display: flex; gap: 4px; background: var(--bg3); padding: 4px; border-radius: 10px; }
.tab-btn {
  padding: 7px 14px; border-radius: 7px; border: none;
  background: transparent; color: var(--text2);
  font-family: 'DM Sans', sans-serif; font-size: 13px; cursor: pointer; transition: all 0.15s;
}
.tab-btn.active { background: var(--surface2); color: var(--text); }

/* ── Brand profile panel ──────────────────────────────────────────────────── */
.brand-profile { background: var(--bg3); border-radius: 14px; padding: 20px; }
.brand-header  { display: flex; align-items: center; gap: 14px; margin-bottom: 20px; }
.brand-avatar  {
  width: 52px; height: 52px; border-radius: 14px;
  display: flex; align-items: center; justify-content: center;
  font-family: 'Syne', sans-serif; font-weight: 800; font-size: 18px;
}
.brand-stat-row { display: flex; justify-content: space-between; padding: 10px 0; border-bottom: 1px solid var(--border); font-size: 13px; }
.brand-stat-row:last-child { border-bottom: none; }
.brand-stat-val { font-weight: 600; }

/* ── Month pills ──────────────────────────────────────────────────────────── */
.month-pills { display: flex; gap: 6px; flex-wrap: wrap; }
.month-pill  {
  padding: 4px 10px; border-radius: 20px; font-size: 11px; font-weight: 600;
  background: var(--surface2); color: var(--text2); border: 1px solid var(--border);
}
.month-pill.best { background: rgba(99,102,241,0.2); color: var(--accent); border-color: rgba(99,102,241,0.4); }

/* ── Recharts tooltip ─────────────────────────────────────────────────────── */
.custom-tooltip {
  background: var(--surface2); border: 1px solid var(--border2);
  border-radius: 10px; padding: 12px 16px; font-size: 13px;
}
.tooltip-label { color: var(--text2); font-size: 11px; margin-bottom: 4px; }
.tooltip-val   { font-family: 'Syne', sans-serif; font-weight: 700; font-size: 16px; }

/* ── Animations ───────────────────────────────────────────────────────────── */
.fade-in { animation: fadeIn 0.3s ease; }
@keyframes fadeIn   { from { opacity:0; transform:translateY(8px); } to { opacity:1; transform:translateY(0); } }
@keyframes loadBar  { 0%{width:0%;margin-left:0} 50%{width:60%;margin-left:20%} 100%{width:0%;margin-left:100%} }
@keyframes spin     { to { transform: rotate(360deg); } }
@keyframes pulse    { 0%,100%{opacity:1;transform:scale(1)} 50%{opacity:.5;transform:scale(1.3)} }

.pulse-dot { display:inline-block; width:8px; height:8px; border-radius:50%; background:var(--green); animation:pulse 2s infinite; }

/* ── Toast ────────────────────────────────────────────────────────────────── */
.toast {
  position: fixed; bottom: 24px; right: 24px;
  background: var(--surface2); border: 1px solid var(--green);
  border-radius: 12px; padding: 12px 20px;
  display: flex; align-items: center; gap: 10px;
  font-size: 14px; z-index: 9999;
  animation: slideUp 0.3s ease;
  box-shadow: 0 8px 24px rgba(0,0,0,0.4);
}
@keyframes slideUp { from{opacity:0;transform:translateY(20px)} to{opacity:1;transform:translateY(0)} }

/* ── Scrollbar ────────────────────────────────────────────────────────────── */
::-webkit-scrollbar       { width: 6px; }
::-webkit-scrollbar-track { background: var(--bg); }
::-webkit-scrollbar-thumb { background: var(--surface2); border-radius: 3px; }

/* ── Misc helpers ─────────────────────────────────────────────────────────── */
select option { background: var(--surface2); color: var(--text); }
code { font-family: 'JetBrains Mono', monospace; font-size: 0.9em; }
`;

// ── Inject styles once ────────────────────────────────────────────────────────
function GlobalStyles() {
  useEffect(() => {
    const id = "brandpulse-styles";
    if (!document.getElementById(id)) {
      const tag = document.createElement("style");
      tag.id = id;
      tag.textContent = GLOBAL_CSS;
      document.head.appendChild(tag);
    }
  }, []);
  return null;
}

// ── Toast ─────────────────────────────────────────────────────────────────────
function Toast({ message, onDone }) {
  useEffect(() => {
    const t = setTimeout(onDone, 3000);
    return () => clearTimeout(t);
  }, [onDone]);
  return (
    <div className="toast">
      <span style={{ color:"#10B981" }}>✓</span>
      {message}
    </div>
  );
}

// ── App ───────────────────────────────────────────────────────────────────────
export default function App() {
  const [user,    setUser]    = useState(null);
  const [page,    setPage]    = useState("dashboard");
  const [brands,  setBrands]  = useState([]);
  const [selBrand,setSelBrand]= useState("Nike");
  const [toast,   setToast]   = useState(null);
  const [apiStatus, setApiStatus] = useState("checking");

  // ── Load brands + check API health ─────────────────────────────────────────
  useEffect(() => {
    if (!user) return;
    checkHealth().then(({ data, error }) => {
      setApiStatus(error ? "error" : "ok");
    });
    fetchBrands().then(({ data, error }) => {
      if (data && Array.isArray(data)) {
        setBrands(data);
        if (data.length) setSelBrand(data[0].name);
      }
    });
  }, [user]);

  const showToast = (msg) => {
    setToast(msg);
  };

  const handleLogin = (u) => {
    setUser(u);
    showToast(`Welcome back, ${u.name}! 👋`);
  };

  const handleLogout = () => {
    setUser(null);
    setPage("dashboard");
    setBrands([]);
  };

  const pageProps = { brands, selectedBrand: selBrand, setSelectedBrand: setSelBrand };

  const pages = {
    dashboard: <DashboardPage {...pageProps} />,
    analytics : <AnalyticsPage {...pageProps} />,
    generator : <GeneratorPage {...pageProps} />,
    predictor : <PredictorPage {...pageProps} />,
    brands    : <BrandsPage brands={brands} loading={brands.length === 0 && user !== null} />,
  };

  return (
    <>
      <GlobalStyles />

      {!user ? (
        <LoginPage onLogin={handleLogin} />
      ) : (
        <div className="app">
          <Sidebar
            page={page}
            setPage={setPage}
            user={user}
            onLogout={handleLogout}
            apiStatus={apiStatus}
          />
          <main className="main">
            {pages[page] ?? pages.dashboard}
          </main>
        </div>
      )}

      {toast && <Toast message={toast} onDone={() => setToast(null)} />}
    </>
  );
}
