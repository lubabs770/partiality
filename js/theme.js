// Theme choice (auto / dark / amoled / light), kept per browser.

const KEY = 'partiality.theme';
export const THEMES = ['auto', 'dark', 'amoled', 'light'];

export function getTheme() {
  try { return localStorage.getItem(KEY) || 'auto'; } catch { return 'auto'; }
}

export function applyTheme(t = getTheme()) {
  const root = document.documentElement;
  if (t === 'auto') root.removeAttribute('data-theme');
  else root.setAttribute('data-theme', t);
  try { localStorage.setItem(KEY, t); } catch { /* private mode */ }
  const bg = getComputedStyle(root).getPropertyValue('--surface').trim();
  document.querySelector('meta[name=theme-color]')?.setAttribute('content', bg || '#1a1111');
}
