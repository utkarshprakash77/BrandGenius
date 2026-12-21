// src/pages/AnalyticsPage.jsx
import { useState } from "react";
import {
  AreaChart, Area, BarChart, Bar,
  XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer,
} from "recharts";
import { useBrandDetail } from "../hooks/useBrand";
import { ChartTooltip, BrandSelect, Spinner, ApiError } from "../components/UI";
import { BRAND_COLORS } from "../constants";

export default function AnalyticsPage({ brands, selectedBrand, setSelectedBrand }) {
  const { profile, loading, error } = useBrandDetail(selectedBrand);
  const [activeTab, setActiveTab] = useState("engagement");
  const color = BRAND_COLORS[selectedBrand] || "#6366F1";

  const monthly = profile?.monthly_stats || [];
  const chartData = monthly.map(m => ({
    month     : m.month,
    engagement: +(m.avg_likes + m.avg_comments + m.avg_reposts).toFixed(1),
    views     : +m.avg_views.toFixed(0),
    likes     : +m.avg_likes.toFixed(1),
  }));

  // Comparison bar data across all brands
  const compData = brands
    .slice(0, 10)
    .map(b => ({
      brand: b.name.length > 10 ? b.name.slice(0, 10) : b.name,
      er   : parseFloat((b.avg_er * 100).toFixed(3)),
      fol  : Math.round(b.followers / 1000),
    }));

  const tabs = ["engagement", "views", "likes"];

  return (
    <div className="fade-in">
      <div className="topbar">
        <div>
          <div className="page-title">Analytics</div>
          <div className="page-sub">Deep performance insights · Competitive benchmarking</div>
        </div>
        <div className="topbar-actions">
          <BrandSelect brands={brands} value={selectedBrand} onChange={setSelectedBrand} />
        </div>
      </div>

      <ApiError error={error} />

      {/* Trend chart */}
      <div className="card" style={{ marginBottom:20 }}>
        <div style={{ display:"flex", alignItems:"center", justifyContent:"space-between", marginBottom:20 }}>
          <div>
            <div className="card-title">Performance Trend</div>
            <div className="card-sub">{selectedBrand} · Monthly averages from dataset</div>
          </div>
          <div className="tab-group">
            {tabs.map(t => (
              <button key={t} className={`tab-btn ${activeTab === t ? "active" : ""}`}
                onClick={() => setActiveTab(t)}>
                {t.charAt(0).toUpperCase() + t.slice(1)}
              </button>
            ))}
          </div>
        </div>

        {loading ? (
          <div style={{ padding:"60px 0", textAlign:"center" }}><Spinner /></div>
        ) : (
          <ResponsiveContainer width="100%" height={260}>
            <AreaChart data={chartData}>
              <defs>
                <linearGradient id="aGrad" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%"  stopColor={color} stopOpacity={0.25} />
                  <stop offset="95%" stopColor={color} stopOpacity={0}    />
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.04)" />
              <XAxis dataKey="month" tick={{ fill:"#535E78", fontSize:11 }} axisLine={false} tickLine={false} />
              <YAxis tick={{ fill:"#535E78", fontSize:11 }} axisLine={false} tickLine={false}
                tickFormatter={v => v >= 1000 ? `${(v/1000).toFixed(0)}k` : v} />
              <Tooltip content={<ChartTooltip />} />
              <Area type="monotone" dataKey={activeTab} stroke={color} strokeWidth={2.5}
                fill="url(#aGrad)" name={activeTab} />
            </AreaChart>
          </ResponsiveContainer>
        )}
      </div>

      {/* Comparison charts */}
      <div className="grid-2">
        <div className="card">
          <div className="card-title">Engagement Rate Comparison</div>
          <div className="card-sub">Top 10 brands by avg ER%</div>
          <ResponsiveContainer width="100%" height={260}>
            <BarChart data={[...compData].sort((a,b)=>b.er-a.er)} layout="vertical">
              <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.04)" horizontal={false} />
              <XAxis type="number" tick={{ fill:"#535E78", fontSize:10 }} axisLine={false} tickLine={false} />
              <YAxis dataKey="brand" type="category" tick={{ fill:"#8B96B0", fontSize:11 }}
                axisLine={false} tickLine={false} width={100} />
              <Tooltip content={<ChartTooltip />} />
              <Bar dataKey="er" fill="#6366F1" radius={[0,4,4,0]} name="ER %" />
            </BarChart>
          </ResponsiveContainer>
        </div>

        <div className="card">
          <div className="card-title">Follower Base</div>
          <div className="card-sub">Audience size (thousands)</div>
          <ResponsiveContainer width="100%" height={260}>
            <BarChart data={[...compData].sort((a,b)=>b.fol-a.fol)} layout="vertical">
              <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.04)" horizontal={false} />
              <XAxis type="number" tick={{ fill:"#535E78", fontSize:10 }} axisLine={false} tickLine={false} />
              <YAxis dataKey="brand" type="category" tick={{ fill:"#8B96B0", fontSize:11 }}
                axisLine={false} tickLine={false} width={100} />
              <Tooltip content={<ChartTooltip />} />
              <Bar dataKey="fol" fill="#06B6D4" radius={[0,4,4,0]} name="Followers (K)" />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>
    </div>
  );
}
