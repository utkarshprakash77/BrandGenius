// src/pages/DashboardPage.jsx
import { useEffect, useState } from "react";
import {
  AreaChart, Area, BarChart, Bar, LineChart, Line,
  XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer,
} from "recharts";
import { useBrandDetail } from "../hooks/useBrand";
import { StatCard, ChartTooltip, BrandSelect, Spinner, ApiError } from "../components/UI";
import { MONTHS, BRAND_COLORS } from "../constants";

export default function DashboardPage({ brands, selectedBrand, setSelectedBrand }) {
  const { profile, loading, error } = useBrandDetail(selectedBrand);
  const color = BRAND_COLORS[selectedBrand] || "#6366F1";

  // Build chart data from monthly_stats returned by API
  const monthly = profile?.monthly_stats || [];
  const chartData = monthly.map(m => ({
    month     : m.month,
    likes     : m.avg_likes,
    comments  : m.avg_comments,
    reposts   : m.avg_reposts,
    views     : m.avg_views,
    engagement: m.avg_likes + m.avg_comments + m.avg_reposts,
  }));

  const totalEng = chartData.reduce((a, b) => a + b.engagement, 0);
  const avgEng   = chartData.length ? Math.round(totalEng / chartData.length) : 0;
  const topMonth = chartData.reduce((a, b) => a.engagement > b.engagement ? a : b, { month: "—", engagement: 0 });

  return (
    <div className="fade-in">
      <div className="topbar">
        <div>
          <div className="page-title">Dashboard</div>
          <div className="page-sub">
            Brand intelligence for{" "}
            <span style={{ color }}>{selectedBrand}</span> · Live
          </div>
        </div>
        <div className="topbar-actions">
          <span className="pulse-dot" />
          <BrandSelect brands={brands} value={selectedBrand} onChange={setSelectedBrand} />
        </div>
      </div>

      <ApiError error={error} />

      {loading ? (
        <div style={{ padding: "80px 0", textAlign: "center" }}><Spinner size={40} /></div>
      ) : (
        <>
          <div className="stats-grid">
            <StatCard
              label="Followers" value={profile?.followers?.toLocaleString() ?? "—"}
              change="+12.4%" up icon="users"
              accent="linear-gradient(90deg,#6366F1,#8B5CF6)"
              iconBg="rgba(99,102,241,0.15)" iconColor="#6366F1"
            />
            <StatCard
              label="Avg Engagement" value={avgEng.toLocaleString()}
              change="+8.7%" up icon="heart"
              accent="linear-gradient(90deg,#EF4444,#F97316)"
              iconBg="rgba(239,68,68,0.12)" iconColor="#EF4444"
            />
            <StatCard
              label="Avg ER" value={`${((profile?.avg_er ?? 0) * 100).toFixed(3)}%`}
              change="+0.2%" up icon="trending"
              accent="linear-gradient(90deg,#10B981,#06B6D4)"
              iconBg="rgba(16,185,129,0.12)" iconColor="#10B981"
            />
            <StatCard
              label="Peak Month" value={topMonth.month}
              change={`${topMonth.engagement.toLocaleString()} eng`} up icon="award"
              accent="linear-gradient(90deg,#F59E0B,#EF4444)"
              iconBg="rgba(245,158,11,0.12)" iconColor="#F59E0B"
            />
          </div>

          <div className="grid-3">
            {/* Engagement trend */}
            <div className="card">
              <div className="card-title">Engagement Trend</div>
              <div className="card-sub">Monthly total · {selectedBrand}</div>
              <ResponsiveContainer width="100%" height={220}>
                <AreaChart data={chartData}>
                  <defs>
                    <linearGradient id="engGrad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%"  stopColor={color} stopOpacity={0.3} />
                      <stop offset="95%" stopColor={color} stopOpacity={0}   />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.04)" />
                  <XAxis dataKey="month" tick={{ fill:"#535E78", fontSize:11 }} axisLine={false} tickLine={false} />
                  <YAxis tick={{ fill:"#535E78", fontSize:11 }} axisLine={false} tickLine={false}
                    tickFormatter={v => v >= 1000 ? `${(v/1000).toFixed(0)}k` : v} />
                  <Tooltip content={<ChartTooltip />} />
                  <Area type="monotone" dataKey="engagement" stroke={color} strokeWidth={2}
                    fill="url(#engGrad)" name="Engagement" />
                </AreaChart>
              </ResponsiveContainer>
            </div>

            {/* Brand snapshot */}
            <div className="card">
              <div className="card-title">Brand Snapshot</div>
              <div className="card-sub">Key metrics</div>
              {profile && (
                <div className="brand-profile">
                  <div className="brand-header">
                    <div className="brand-avatar"
                      style={{ background: `${color}22`, color }}>
                      {selectedBrand.charAt(0)}
                    </div>
                    <div>
                      <div style={{ fontFamily:"Syne", fontWeight:700, fontSize:16 }}>{selectedBrand}</div>
                      <div style={{ color:"#8B96B0", fontSize:12 }}>
                        Tier {profile.best_months?.length ? "–" : "–"} Brand
                      </div>
                    </div>
                  </div>
                  {[
                    ["Followers",    profile.followers?.toLocaleString() ?? "—"],
                    ["Avg ER",       `${((profile.avg_er ?? 0) * 100).toFixed(3)}%`],
                    ["Avg Cap Len",  `${profile.avg_caption_len ?? "—"} chars`],
                    ["Peak Months",  profile.best_months
                      ?.map(m => MONTHS[m - 1] ?? "?").join(", ") ?? "—"],
                  ].map(([k, v]) => (
                    <div className="brand-stat-row" key={k}>
                      <span style={{ color:"#8B96B0" }}>{k}</span>
                      <span className="brand-stat-val">{v}</span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          <div className="grid-2">
            <div className="card">
              <div className="card-title">Monthly Breakdown</div>
              <div className="card-sub">Likes · Comments · Reposts</div>
              <ResponsiveContainer width="100%" height={200}>
                <BarChart data={chartData}>
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.04)" />
                  <XAxis dataKey="month" tick={{ fill:"#535E78", fontSize:10 }} axisLine={false} tickLine={false} />
                  <YAxis tick={{ fill:"#535E78", fontSize:10 }} axisLine={false} tickLine={false}
                    tickFormatter={v => v >= 1000 ? `${(v/1000).toFixed(0)}k` : v} />
                  <Tooltip content={<ChartTooltip />} />
                  <Bar dataKey="likes"    fill="#6366F1" radius={[3,3,0,0]} name="Likes"    />
                  <Bar dataKey="comments" fill="#06B6D4" radius={[3,3,0,0]} name="Comments" />
                  <Bar dataKey="reposts"  fill="#10B981" radius={[3,3,0,0]} name="Reposts"  />
                </BarChart>
              </ResponsiveContainer>
            </div>

            <div className="card">
              <div className="card-title">Views Performance</div>
              <div className="card-sub">Monthly average views</div>
              <ResponsiveContainer width="100%" height={200}>
                <LineChart data={chartData}>
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.04)" />
                  <XAxis dataKey="month" tick={{ fill:"#535E78", fontSize:10 }} axisLine={false} tickLine={false} />
                  <YAxis tick={{ fill:"#535E78", fontSize:10 }} axisLine={false} tickLine={false}
                    tickFormatter={v => v >= 1000 ? `${(v/1000).toFixed(0)}k` : v} />
                  <Tooltip content={<ChartTooltip />} />
                  <Line type="monotone" dataKey="views" stroke="#F59E0B" strokeWidth={2} dot={false} name="Views" />
                </LineChart>
              </ResponsiveContainer>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
