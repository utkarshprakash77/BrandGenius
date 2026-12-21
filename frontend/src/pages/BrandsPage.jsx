// src/pages/BrandsPage.jsx
import { MONTHS, BRAND_COLORS } from "../constants";
import { Spinner } from "../components/UI";

export default function BrandsPage({ brands, loading }) {
  const maxER = brands.length ? Math.max(...brands.map(b => b.avg_er)) : 1;

  return (
    <div className="fade-in">
      <div className="topbar">
        <div>
          <div className="page-title">Brand Index</div>
          <div className="page-sub">{brands.length} tracked brands · Engagement benchmarks</div>
        </div>
      </div>

      <div className="card">
        <div className="card-title">All Brands</div>
        <div className="card-sub">Sorted by average engagement rate</div>

        {loading ? (
          <div style={{ padding:"60px 0", textAlign:"center" }}><Spinner size={40} /></div>
        ) : (
          <table className="brand-table">
            <thead>
              <tr>
                <th>#</th>
                <th>Brand</th>
                <th>Followers</th>
                <th>Avg ER</th>
                <th>ER Bar</th>
                <th>Peak Months</th>
              </tr>
            </thead>
            <tbody>
              {[...brands]
                .sort((a, b) => b.avg_er - a.avg_er)
                .map((b, i) => {
                  const color = BRAND_COLORS[b.name] || "#6366F1";
                  return (
                    <tr key={b.name}>
                      <td style={{ color:"#535E78", width:32 }}>{i + 1}</td>
                      <td>
                        <div className="brand-pill">
                          <span className="brand-dot" style={{ background: color }} />
                          {b.name}
                        </div>
                      </td>
                      <td style={{ color:"#8B96B0" }}>
                        {b.followers?.toLocaleString() ?? "—"}
                      </td>
                      <td style={{ fontFamily:"Syne", fontWeight:700, color }}>
                        {b.avg_er ? `${(b.avg_er * 100).toFixed(3)}%` : "—"}
                      </td>
                      <td>
                        <div className="er-bar-container">
                          <div className="er-bar" style={{
                            width: `${((b.avg_er || 0) / maxER) * 100}%`,
                            background: `linear-gradient(90deg,${color},#6366F1)`,
                          }} />
                        </div>
                      </td>
                      <td>
                        <div className="month-pills">
                          {(b.best_months || []).map(m => (
                            <span key={m} className="month-pill best" style={{ fontSize:10, padding:"2px 6px" }}>
                              {MONTHS[m - 1] ?? "?"}
                            </span>
                          ))}
                        </div>
                      </td>
                    </tr>
                  );
                })}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}
