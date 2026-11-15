import { h, bidi, empty, loading } from '../dom.js';
import { api, act } from '../api.js';
import { state, live, position } from '../state.js';
import { tonal } from '../ui.js';

export default async function lyrics() {
  const head = h('div', { class: 'lyrics-head' });
  const body = h('div', { class: 'lyrics', 'aria-live': 'off' });
  const page = h('div', { class: 'page lyrics-page' }, head, body);
  let lines = [], synced = false, active = -1, raf = 0;

  async function load(fresh = false) {
    cancelAnimationFrame(raf);
    const t = state.now.track || {};
    head.replaceChildren(
      h('div', { class: 'kicker' }, 'Lyrics'),
      h('h1', { class: 'display' }, bidi(t.title || 'Nothing playing')),
      t.artist ? h('div', { class: 'hero-artist' }, bidi(t.artist)) : null);
    if (!state.now.running || state.now.idle) {
      body.replaceChildren(empty('lyrics', 'Play something and its lyrics show up here.'));
      return;
    }
    body.replaceChildren(loading());
    let r;
    try {
      r = await api.lyrics(fresh);
    } catch (e) {
      body.replaceChildren(empty('cloud_off', e.message));
      return;
    }
    if (r.video_id !== state.now.video_id) return; // the track changed meanwhile
    if (!r.found || r.instrumental) {
      body.replaceChildren(empty(r.instrumental ? 'piano' : 'lyrics', r.instrumental ? 'Instrumental.' : 'No lyrics found on LRCLIB.',
        tonal('refresh', 'Look again', () => load(true))));
      return;
    }
    lines = r.lines;
    synced = r.synced;
    active = -1;
    body.classList.toggle('synced', synced);
    body.replaceChildren(...lines.map((l) => h(synced ? 'button' : 'p', {
      class: 'lyric', type: synced ? 'button' : null,
      onclick: synced ? () => act(() => api.seek(l.at, true)) : null,
    }, l.text ? bidi(l.text) : h('span', { class: 'gap', 'aria-hidden': 'true' }, '♪'))));
    if (synced) raf = requestAnimationFrame(follow);
  }

  // follow highlights the line being sung and keeps it in view
  function follow() {
    if (!page.isConnected) return;
    const p = position() + 0.25;
    let i = -1;
    while (i + 1 < lines.length && lines[i + 1].at <= p) i++;
    if (i !== active) {
      body.children[active]?.classList.remove('now');
      const el = body.children[i];
      if (el) {
        el.classList.add('now');
        el.scrollIntoView({ block: 'center', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
      }
      active = i;
    }
    raf = requestAnimationFrame(follow);
  }

  live(page, 'track', () => load());
  await load();
  return page;
}
