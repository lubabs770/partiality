// Thin client for gooseneck's `goose serve` API (same origin).

import { toast } from './toast.js';

async function call(method, path, body) {
  const res = await fetch(path, {
    method,
    headers: body ? { 'Content-Type': 'application/json' } : {},
    body: body ? JSON.stringify(body) : undefined,
  });
  let data = null;
  try { data = await res.json(); } catch { /* empty body */ }
  if (!res.ok) {
    const err = new Error(plain(data?.error || `${res.status} ${res.statusText}`));
    err.status = res.status;
    throw err;
  }
  return data;
}

// plain keeps sentences meant for people and swaps tool output (yt-dlp,
// HTTP, Go errors) for a kind one. The raw text stays in the console.
const technical = /yt-dlp|youtube-dl|ERROR|\[\w+\]|exit status|https?:|dial tcp|errno|traceback|context canceled|^\d{3} |\n/i;
export function plain(msg) {
  if (!msg || !technical.test(msg)) return msg;
  console.warn(msg);
  return 'Something went wrong. Try again in a minute.';
}

export const get = (path) => call('GET', path);
export const post = (path, body) => call('POST', path, body ?? {});
export const del = (path, body) => call('DELETE', path, body);

// act runs a user action and turns failures into a toast instead of throwing.
export async function act(fn, okMsg) {
  try {
    const r = await fn();
    if (okMsg) toast(typeof okMsg === 'function' ? okMsg(r) : okMsg);
    return r;
  } catch (e) {
    toast(e.status === 409 ? 'The player isn’t running — play something first' : e.message, 'error');
    return null;
  }
}

const q = (o) => new URLSearchParams(Object.entries(o).filter(([, v]) => v !== '' && v != null)).toString();

export const api = {
  home: () => get('/api/home'),
  search: (o) => get('/api/search?' + q(o)),
  tags: () => get('/api/tags'),
  catalogs: () => get('/api/catalogs'),
  artist: (id, fresh) => get(`/api/artist/${encodeURIComponent(id)}${fresh ? '?fresh=1' : ''}`),
  album: (id, fresh) => get(`/api/album/${encodeURIComponent(id)}${fresh ? '?fresh=1' : ''}`),
  lyrics: (fresh) => get('/api/lyrics' + (fresh ? '?fresh=1' : '')),
  history: (limit = 150) => get('/api/history?limit=' + limit),
  scrobbles: (since, limit = 200) => get('/api/scrobbles?' + q({ since, limit })),
  top: (kind, since, limit = 10) => get(`/api/scrobbles/top/${kind}?` + q({ since, limit })),
  stats: (since) => get('/api/scrobbles/stats?' + q({ since })),
  downloads: () => get('/api/downloads'),
  config: () => get('/api/config'),

  play: (target, mode = 'replace', shuffle = false) => post('/api/play', { ...target, mode, shuffle }),
  control: (action) => post('/api/control/' + action),
  seek: (sec, absolute = true) => post('/api/seek', { sec, absolute }),
  volume: (v, absolute = true) => post('/api/volume', { v, absolute }),
  repeat: (mode) => post('/api/repeat', { mode }),
  jump: (i) => post('/api/queue/jump/' + i),
  remove: (i) => post('/api/queue/rm/' + i),
  clearQueue: () => post('/api/queue/clear'),
  radio: (artist_id) => post('/api/radio', { artist_id }),
  stopRadio: () => del('/api/radio'),
  download: (target) => post('/api/download', target),
  removeDownloads: (video_ids) => del('/api/downloads', { video_ids }),
  catalogAdd: (name, id) => post(`/api/catalogs/${encodeURIComponent(name)}/artists`, { id }),
  catalogRemove: (name, id) => del(`/api/catalogs/${encodeURIComponent(name)}/artists/${encodeURIComponent(id)}`),
  catalogUpdate: () => post('/api/catalogs/update'),
  setConfig: (key, value) => post('/api/config', { key, value: String(value) }),
};
