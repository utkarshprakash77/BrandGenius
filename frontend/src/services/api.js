const BASE = import.meta.env.VITE_API_URL || "http://localhost:8000";

async function request(method, path, body = null) {
  try {
    const opts = {
      method,
      headers: { "Content-Type": "application/json" },
    };
    if (body) opts.body = JSON.stringify(body);
    const res  = await fetch(`${BASE}${path}`, opts);
    const json = await res.json();
    if (!res.ok) return { data: null, error: json.detail || "Request failed" };
    return { data: json.data ?? json, error: null };
  } catch (err) {
    return { data: null, error: err.message || "Network error" };
  }
}

// ── Auth ─────────────────────────────────────────────────────────────────────
export const login = (email, password) =>
  request("POST", "/api/auth/login", { email, password });

// ── Prediction ────────────────────────────────────────────────────────────────
export const predictCaption = (caption, brand, hashtags = "", posting_month = null) =>
  request("POST", "/api/predict", { caption, brand, hashtags, posting_month });

// ── Generation ────────────────────────────────────────────────────────────────
export const generateCaptions = (brand, caption_type, posting_month, keywords, tone = "", extra_context = "") =>
  request("POST", "/api/generate", { brand, caption_type, posting_month, keywords, tone, extra_context });

// ── Brands ────────────────────────────────────────────────────────────────────
export const fetchBrands = () =>
  request("GET", "/api/brands");

export const fetchBrand = (name) =>
  request("GET", `/api/brands/${encodeURIComponent(name)}`);

// ── Metrics ───────────────────────────────────────────────────────────────────
export const fetchMetrics = () =>
  request("GET", "/api/metrics");

// ── Health ────────────────────────────────────────────────────────────────────
export const checkHealth = () =>
  request("GET", "/api/health");
