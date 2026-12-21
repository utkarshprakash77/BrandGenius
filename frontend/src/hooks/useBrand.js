// src/hooks/useBrand.js
import { useState, useEffect, useCallback } from "react";
import { fetchBrand, fetchBrands } from "../services/api";

/**
 * Loads all brand summaries once, then lazy-loads full profiles on demand.
 */
export function useBrands() {
  const [brands, setBrands]   = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError]     = useState(null);

  useEffect(() => {
    fetchBrands().then(({ data, error }) => {
      if (error) setError(error);
      else       setBrands(data || []);
      setLoading(false);
    });
  }, []);

  return { brands, loading, error };
}

export function useBrandDetail(brandName) {
  const [profile, setProfile] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError]     = useState(null);

  const load = useCallback(() => {
    if (!brandName) return;
    setLoading(true);
    setError(null);
    fetchBrand(brandName).then(({ data, error }) => {
      if (error) setError(error);
      else       setProfile(data);
      setLoading(false);
    });
  }, [brandName]);

  useEffect(() => { load(); }, [load]);

  return { profile, loading, error, reload: load };
}
