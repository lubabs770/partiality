import { h, bidi, empty, loading } from '../dom.js';
import { api, act } from '../api.js';
import { state, live, position, duration } from '../state.js';
import { tonal } from '../ui.js';

const reduced = matchMedia('(prefers-reduced-motion: reduce)');
const HANDS_OFF_MS = 2500; // after you scroll yourself, wait this long before following again

function scrollerOf(el) {
  for (let p = el.parentElement; p; p = p.parentElement) {
    if (/auto|scroll/.test(getComputedStyle(p).overflowY)) return p;
  }
  return document.scrollingElement;
}

// lyricsBlock: live lyrics for whatever is playing. Synced lines fill in as
// they're sung and stay centred in whichever box scrolls them (page or side panel).
export function lyricsBlock() {
  const el = h('div', { class: 'lyrics', 'aria-live': 'off' });
  let lines = [], synced = false, active = -1, raf = 0, centred = false, userAt = 0, seen = false;
  const touched = () => { userAt = performance.now(); };
  el.addEventListener('wheel', touched, { passive: true });
  el.addEventListener('touchmove', touched, { passive: true });

  async function load(fresh = false) {
    cancelAnimationFrame(raf);
    lines = [];
    if (!state.now.running || state.now.idle) {
      el.replaceChildren(empty('lyrics', 'Play something and its lyrics show up here.'));
      return;
    }
    el.replaceChildren(loading());
    let r;
    try {
      r = await api.lyrics(fresh);
    } catch (e) {
      el.replaceChildren(empty('cloud_off', e.message));
      return;
    }
    if (r.video_id !== state.now.video_id) return; // the track changed meanwhile
    if (!r.found || r.instrumental) {
      el.replaceChildren(empty(r.instrumental ? 'piano' : 'lyrics', r.instrumental ? 'Instrumental.' : 'No lyrics found on LRCLIB.',
        tonal('refresh', 'Look again', () => load(true))));
      return;
    }
    lines = r.lines;
    synced = r.synced;
    active = -1;
    centred = false;
    el.classList.toggle('synced', synced);
    el.replaceChildren(...lines.map((l) => h(synced ? 'button' : 'p', {
      class: 'lyric', type: synced ? 'button' : null, dir: 'auto',
      onclick: synced ? () => { userAt = 0; act(() => api.seek(l.at, true)); } : null,
    }, l.text ? bidi(l.text) : h('span', { class: 'gap', 'aria-hidden': 'true' }, '♪'))));
    raf = requestAnimationFrame(synced ? follow : drift);
  }

  // drift: unsynced lyrics glide down with the song's progress
  function drift() {
    if (!el.isConnected) { if (seen) return; } else seen = true;
    const d = duration();
    if (d && el.offsetParent && performance.now() - userAt > HANDS_OFF_MS) {
      const sc = scrollerOf(el);
      const max = sc.scrollHeight - sc.clientHeight;
      const top = el.getBoundingClientRect().top - sc.getBoundingClientRect().top + sc.scrollTop; // where the lyrics start inside the scroller
      const want = Math.min(max, Math.max(0, top + (el.offsetHeight - sc.clientHeight * 0.6) * (position() / d)));
      if (Math.abs(sc.scrollTop - want) > 1) sc.scrollTop += (want - sc.scrollTop) * 0.08;
    }
    raf = requestAnimationFrame(drift);
  }

  function centre(line) {
    const sc = scrollerOf(el);
    const r = line.getBoundingClientRect(), s = sc.getBoundingClientRect();
    sc.scrollTo({ top: sc.scrollTop + r.top - s.top - sc.clientHeight * 0.4 + r.height / 2, behavior: reduced.matches ? 'auto' : 'smooth' });
  }

  // follow: highlight the line being sung, fill it by progress, keep it centred
  function follow() {
    if (!el.isConnected) { if (seen) return; } else seen = true;
    const p = position() + 0.25;
    let i = -1;
    while (i + 1 < lines.length && lines[i + 1].at <= p) i++;
    if (i !== active) {
      el.children[active]?.classList.remove('now');
      el.children[i]?.classList.add('now');
      active = i;
      centred = false;
    }
    const cur = el.children[i];
    if (cur) {
      const end = lines[i + 1]?.at ?? (duration() || lines[i].at + 5);
      const lp = Math.min(1, Math.max(0, (p - lines[i].at) / Math.max(0.1, end - lines[i].at)));
      cur.style.setProperty('--lp', (lp * 100).toFixed(1) + '%');
      if (!centred && el.offsetParent && performance.now() - userAt > HANDS_OFF_MS) { centre(cur); centred = true; }
    }
    raf = requestAnimationFrame(follow);
  }

  live(el, 'track', () => load());
  return { el, load };
}

export default async function lyrics() {
  const head = h('div', { class: 'lyrics-head' });
  const block = lyricsBlock();
  const page = h('div', { class: 'page lyrics-page' }, head, block.el);
  const drawHead = () => {
    const t = state.now.track || {};
    const idle = !state.now.running || state.now.idle;
    head.replaceChildren(
      h('div', { class: 'kicker' }, 'Lyrics'),
      h('h1', { class: 'display' }, bidi(idle ? 'Nothing playing' : t.title || '')),
      !idle && t.artist ? h('div', { class: 'hero-artist' }, bidi(t.artist)) : null);
  };
  drawHead();
  live(page, 'track', drawHead);
  await block.load();
  return page;
}
