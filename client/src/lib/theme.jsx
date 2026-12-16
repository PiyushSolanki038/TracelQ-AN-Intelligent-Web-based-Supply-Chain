import { createContext, useContext, useEffect, useState } from 'react';

const ThemeCtx = createContext({ dark: true, toggle: () => {} });
const read = () => { try { return localStorage.getItem('tq-theme') === 'dark'; } catch { return false; } };

export function ThemeProvider({ children }) {
  const [dark, setDark] = useState(read);
  useEffect(() => {
    document.documentElement.classList.toggle('dark', dark);
    try { localStorage.setItem('tq-theme', dark ? 'dark' : 'light'); } catch { /* ignore */ }
  }, [dark]);
  return <ThemeCtx.Provider value={{ dark, toggle: () => setDark((d) => !d) }}>{children}</ThemeCtx.Provider>;
}
export const useTheme = () => useContext(ThemeCtx);

// Chart colours (Recharts needs real colours, not CSS variables)
export const chartTheme = (dark) => ({
  accent: '#ff5a1f',
  second: dark ? '#e7e5df' : '#1c1b19',
  grid: dark ? '#22211e' : '#efede8',
  tick: dark ? '#77736b' : '#a19d94',
  label: dark ? '#9ca3af' : '#71717a',
  cursor: dark ? '#1b1a18' : '#f6f5f1',
  tooltip: {
    contentStyle: { border: `1px solid ${dark ? '#2a2925' : '#e7e4dd'}`, background: dark ? '#161513' : '#fff', color: dark ? '#f2f0ea' : '#1c1b19', borderRadius: 12, fontSize: 12, boxShadow: '0 8px 24px rgba(0,0,0,.25)' },
    itemStyle: { color: dark ? '#eef0f3' : '#18181b' },
    labelStyle: { color: dark ? '#8b919d' : '#71717a' },
  },
});
