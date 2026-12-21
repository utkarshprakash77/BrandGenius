// src/components/UI.jsx
// ════════════════════════════════════════════════════════════════
// Reusable primitive components used across all pages.
// ════════════════════════════════════════════════════════════════

import { useEffect, useState } from "react";

// ── Inline SVG icon set ───────────────────────────────────────────────────────
const PATHS = {
  home    : "M3 9l9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z M9 22V12h6v10",
  chart   : "M18 20V10 M12 20V4 M6 20v-6",
  zap     : "M13 2L3 14h9l-1 8 10-12h-9l1-8z",
  star    : "M12 2l3.09 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l6.91-1.01L12 2z",
  edit    : "M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7 M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z",
  users   : "M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2 M23 21v-2a4 4 0 0 0-3-3.87 M16 3.13a4 4 0 0 1 0 7.75",
  settings: "M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6z M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83-2.83l.06-.06A1.65 1.65 0 0 0 4.68 15a1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 2.83-2.83l.06.06A1.65 1.65 0 0 0 9 4.68a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 2.83l-.06.06A1.65 1.65 0 0 0 19.4 9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z",
  logout  : "M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4 M16 17l5-5-5-5 M21 12H9",
  heart   : "M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z",
  eye     : "M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z M12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6z",
  repeat  : "M17 1l4 4-4 4 M3 11V9a4 4 0 0 1 4-4h14 M7 23l-4-4 4-4 M21 13v2a4 4 0 0 1-4 4H3",
  trending: "M23 6l-9.5 9.5-5-5L1 18 M17 6h6v6",
  award   : "M12 15a7 7 0 1 0 0-14 7 7 0 0 0 0 14z M8.21 13.89L7 23l5-3 5 3-1.21-9.12",
  copy    : "M20 9h-9a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h9a2 2 0 0 0 2-2v-9a2 2 0 0 0-2-2z M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 0 2 2v1",
  check   : "M20 6L9 17l-5-5",
  bell    : "M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9 M13.73 21a2 2 0 0 1-3.46 0",
  search  : "M11 17a6 6 0 1 0 0-12 6 6 0 0 0 0 12z M21 21l-4.35-4.35",
  activity: "M22 12h-4l-3 9L9 3l-3 9H2",
  refresh : "M23 4v6h-6 M1 20v-6h6 M3.51 9a9 9 0 0 1 14.85-3.36L23 10 M1 14l4.64 4.36A9 9 0 0 0 20.49 15",
};

export const Icon = ({ name, size = 18, style }) => (
  <svg
    width={size} height={size}
    viewBox="0 0 24 24" fill="none"
    stroke="currentColor" strokeWidth="2"
    strokeLinecap="round" strokeLinejoin="round"
    style={style}
  >
    {(PATHS[name] || "").split(" M").map((d, i) => (
      <path key={i} d={i === 0 ? d : "M" + d} />
    ))}
  </svg>
);

// ── Animated counter ──────────────────────────────────────────────────────────
export const AnimatedNumber = ({ value, prefix = "", suffix = "" }) => {
  const [display, setDisplay] = useState(0);
  useEffect(() => {
    const end = parseInt(value) || 0;
    const duration = 700;
    const step = end / (duration / 16);
    let current = 0;
    const timer = setInterval(() => {
      current += step;
      if (current >= end) { setDisplay(end); clearInterval(timer); }
      else setDisplay(Math.floor(current));
    }, 16);
    return () => clearInterval(timer);
  }, [value]);
  return <span>{prefix}{display.toLocaleString()}{suffix}</span>;
};

// ── Loading bar ───────────────────────────────────────────────────────────────
export const LoadingBar = () => (
  <div style={{
    width: "100%", height: 3, background: "var(--bg3)",
    borderRadius: 2, overflow: "hidden", margin: "16px 0",
  }}>
    <div style={{
      height: "100%", borderRadius: 2,
      background: "linear-gradient(90deg,var(--accent),var(--accent2),var(--accent3))",
      animation: "loadBar 1.5s ease-in-out infinite",
    }} />
  </div>
);

// ── Stat card ─────────────────────────────────────────────────────────────────
export const StatCard = ({ label, value, change, up, icon, accent, iconBg, iconColor }) => (
  <div className="stat-card" style={{ "--card-accent": accent }}>
    <div className="stat-icon" style={{ background: iconBg, color: iconColor }}>
      <Icon name={icon} size={18} />
    </div>
    <div className="stat-value">{value}</div>
    <div className="stat-label">{label}</div>
    {change && (
      <div className={`stat-change ${up ? "change-up" : "change-down"}`}>
        {up ? "↑" : "↓"} {change}
      </div>
    )}
  </div>
);

// ── Confidence badge ──────────────────────────────────────────────────────────
export const ConfBadge = ({ level }) => {
  const map = { HIGH: ["conf-high","🔥"], GOOD: ["conf-good","✅"], LOW: ["conf-low","⚠️"] };
  const [cls, emoji] = map[level] || map.LOW;
  return (
    <span className={`confidence-badge ${cls}`}>
      {emoji} {level}
    </span>
  );
};

// ── Recharts tooltip ──────────────────────────────────────────────────────────
export const ChartTooltip = ({ active, payload, label }) => {
  if (!active || !payload?.length) return null;
  return (
    <div className="custom-tooltip">
      <div className="tooltip-label">{label}</div>
      {payload.map((p, i) => (
        <div key={i} style={{ color: p.color }}>
          <span className="tooltip-val">{p.value?.toLocaleString()}</span>
          <span style={{ fontSize: 11, color: "#8B96B0", marginLeft: 4 }}>{p.name}</span>
        </div>
      ))}
    </div>
  );
};

// ── Brand selector ────────────────────────────────────────────────────────────
export const BrandSelect = ({ brands, value, onChange, style }) => (
  <select className="brand-selector" value={value} onChange={e => onChange(e.target.value)} style={style}>
    {brands.map(b => (
      <option key={typeof b === "string" ? b : b.name} value={typeof b === "string" ? b : b.name}>
        {typeof b === "string" ? b : b.name}
      </option>
    ))}
  </select>
);

// ── API error banner ──────────────────────────────────────────────────────────
export const ApiError = ({ error }) => error ? (
  <div style={{
    padding: "14px 18px", background: "rgba(239,68,68,0.08)",
    border: "1px solid rgba(239,68,68,0.3)", borderRadius: 12,
    color: "#EF4444", fontSize: 13, marginBottom: 16,
  }}>
    ⚠️ {error}
  </div>
) : null;

// ── Spinner ───────────────────────────────────────────────────────────────────
export const Spinner = ({ size = 32 }) => (
  <div style={{
    width: size, height: size, borderRadius: "50%",
    border: `3px solid var(--surface2)`,
    borderTopColor: "var(--accent)",
    animation: "spin 0.8s linear infinite",
    margin: "auto",
  }} />
);
