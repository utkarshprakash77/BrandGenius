// src/components/Sidebar.jsx
import { Icon } from "./UI";

const NAV = [
  { id:"dashboard", icon:"home",     label:"Dashboard"    },
  { id:"analytics", icon:"chart",    label:"Analytics"    },
  { id:"generator", icon:"zap",      label:"Caption AI"   },
  { id:"predictor", icon:"trending", label:"Predictor"    },
  { id:"brands",    icon:"star",     label:"Brand Index"  },
];

export default function Sidebar({ page, setPage, user, onLogout, apiStatus }) {
  return (
    <div className="sidebar">
      <div className="sidebar-logo">
        <span className="logo-text">BrandGenius</span>
      </div>
      <div className="nav-section">
        <div className="nav-label">Menu</div>
        {NAV.map(item => (
          <div key={item.id}
            className={`nav-item ${page === item.id ? "active" : ""}`}
            onClick={() => setPage(item.id)}
          >
            <Icon name={item.icon} size={16} />
            {item.label}
          </div>
        ))}
      </div>

      {/* API status */}
      <div style={{ marginTop:16, padding:"12px", background:"var(--bg3)", borderRadius:10 }}>
        <div style={{ fontSize:10, color:"#535E78", textTransform:"uppercase", letterSpacing:"0.8px", marginBottom:8 }}>
          Backend Status
        </div>
        <div style={{ display:"flex", alignItems:"center", gap:8, fontSize:12 }}>
          <span style={{
            width:8, height:8, borderRadius:"50%",
            background: apiStatus === "ok" ? "#10B981" : apiStatus === "checking" ? "#F59E0B" : "#EF4444",
            flexShrink:0,
          }} />
          <span style={{ color: apiStatus === "ok" ? "#10B981" : "#8B96B0" }}>
            {apiStatus === "ok" ? "API Connected" : apiStatus === "checking" ? "Connecting…" : "API Offline"}
          </span>
        </div>
        {apiStatus !== "ok" && (
          <div style={{ fontSize:11, color:"#535E78", marginTop:6 }}>
            Start backend: <code style={{ fontSize:10 }}>uvicorn app:app --reload</code>
          </div>
        )}
      </div>

      <div className="sidebar-bottom">
        <div className="user-card">
          <div className="avatar">{user?.name?.charAt(0) ?? "U"}</div>
          <div>
            <div className="user-name">{user?.name ?? "User"}</div>
            <div className="user-role">{user?.role ?? ""}</div>
          </div>
        </div>
        <div className="nav-item" style={{ marginTop:4, color:"var(--text2)" }} onClick={onLogout}>
          <Icon name="logout" size={16} />
          Sign Out
        </div>
      </div>
    </div>
  );
}
