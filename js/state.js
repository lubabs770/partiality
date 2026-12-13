// Live player state from /api/events (server-sent events), shared by the
// now-playing pill and every page. Position is interpolated between the
// server's 1 s ticks so progress bars move smoothly.

import { toast } from './toast.js';
import { plain } from './api.js';

const listeners = new Map(); // type -> Set<fn>

export const state = {
  now: { running: false, idle: true },
  queue: [],
  radio: { active: false },
  connected: false,
  jobs: new Map(), // video_id -> latest download event, kept across pages
  nowAt: performance.now(),
};

export function on(type, fn) {
  if (!listeners.has(type)) listeners.set(type, new Set());
  listeners.get(type).add(fn);
  return () => listeners.get(type).delete(fn);
}

// live: like on(), but stops once el has been shown and then left the page.
export function live(el, type, fn) {
  let seen = false;
  const off = on(type, (d) => {
    if (el.isConnected) { seen = true; fn(d); } else if (seen) off();
  });
  return off;
}

function emit(type, data) {
  for (const fn of listeners.get(type) ?? []) {
    try { fn(data); } catch (e) { console.error(e); }
  }
}

// position: seconds into the current track, right now.
export function position() {
  const n = state.now;
  if (!n.running || n.idle) return 0;
  let p = n.position || 0;
  if (!n.paused && !n.buffering) p += (performance.now() - state.nowAt) / 1000;
  const d = duration();
  return d ? Math.min(p, d) : p;
}

export function duration() {
  const n = state.now;
  return n.duration || n.track?.duration || 0;
}

// optimistic: apply a guessed change at once; the next tick corrects it.
export function patchNow(patch) {
  state.now = { ...state.now, position: position(), ...patch };
  state.nowAt = performance.now();
  emit('now', state.now);
}

let lastFail; // seq of the last stream failure seen

export function connect() {
  const es = new EventSource('/api/events');
  es.addEventListener('open', () => { state.connected = true; emit('connection', true); });
  es.addEventListener('error', () => { state.connected = false; emit('connection', false); });
  for (const type of ['now', 'queue', 'radio', 'download', 'download_done']) {
    es.addEventListener(type, (ev) => {
      const data = JSON.parse(ev.data);
      if (type === 'now') {
        const prevId = state.now.video_id;
        // a song the player couldn't stream: say so once (not for one from before this page)
        const fail = data.failed?.seq ?? 0;
        if (lastFail !== undefined && fail && fail !== lastFail) toast(plain(data.failed.message), 'error');
        lastFail = fail;
        state.now = data;
        state.nowAt = performance.now();
        if (prevId !== data.video_id) emit('track', data);
      } else if (type === 'queue') state.queue = data;
      else if (type === 'radio') state.radio = data;
      else if (type === 'download') {
        if (data.index === 0 && !data.done && !data.percent) {
          for (const [k, v] of state.jobs) if (v.done) state.jobs.delete(k); // new batch: forget finished ones
        }
        state.jobs.set(data.song.video_id, data);
      }
      emit(type, data);
    });
  }
}
