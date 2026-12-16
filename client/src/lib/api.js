import axios from 'axios';
import { useCallback, useEffect, useState } from 'react';
import { supabase } from './supabase';

export const api = axios.create({ baseURL: import.meta.env.VITE_API_URL });

// Tell the UI when the (free, sleeping) server is slow to answer
let pending = 0; let slowTimer = null;
const setSlow = (v) => window.dispatchEvent(new CustomEvent('api-slow', { detail: v }));
const done = () => { pending = Math.max(0, pending - 1); if (!pending) { clearTimeout(slowTimer); slowTimer = null; setSlow(false); } };
api.interceptors.request.use((config) => {
  pending++;
  if (!slowTimer) slowTimer = setTimeout(() => setSlow(true), 4000);
  return config;
});
api.interceptors.response.use((r) => { done(); return r; }, (e) => { done(); return Promise.reject(e); });

api.interceptors.request.use(async (config) => {
  const { data } = await supabase.auth.getSession();
  const token = data.session?.access_token;
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

export const errMsg = (e) => {
  const d = e.response?.data;
  if (d?.errors) return Object.entries(d.errors).map(([k, v]) => `${k}: ${v}`).join(', ');
  return d?.message || e.message;
};

// Small data hook: const { data, loading, reload } = useApi('/products', { search })
export function useApi(url, params) {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const key = JSON.stringify(params || {});
  const load = useCallback(async () => {
    if (!url) return;
    setLoading(true);
    try { setData((await api.get(url, { params })).data); setError(null); }
    catch (e) { setError(errMsg(e)); }
    setLoading(false);
  }, [url, key]); // eslint-disable-line
  useEffect(() => { load(); }, [load]);
  return { data, loading, error, reload: load, setData };
}

export async function downloadCsv(type) {
  const res = await api.get(`/reports/${type}`, { params: { format: 'csv' }, responseType: 'blob' });
  const url = URL.createObjectURL(res.data);
  const a = document.createElement('a');
  a.href = url; a.download = `traceiq-${type}-${new Date().toISOString().slice(0, 10)}.csv`; a.click();
  URL.revokeObjectURL(url);
}

// Excel export of any rows (array of objects)
export async function downloadXlsx(rows, name) {
  const XLSX = await import('xlsx');
  const ws = XLSX.utils.json_to_sheet(rows.length ? rows : [{ Info: 'No data' }]);
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, name.slice(0, 30));
  XLSX.writeFile(wb, `traceiq-${name}-${new Date().toISOString().slice(0, 10)}.xlsx`);
}
