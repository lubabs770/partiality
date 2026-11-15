import { h, icon, iconButton, art, bidi, fmtTime, empty, ago } from '../dom.js';
import { api, act } from '../api.js';
import { state, live } from '../state.js';
import { outlined, tonal } from '../ui.js';

export default async function queue() {
  const radioBox = h('div');
  const list = h('ol', { class: 'queue', 'aria-label': 'Queue' });
  const count = h('span', { class: 'count-label' });

  const drawRadio = () => {
    const r = state.radio;
    radioBox.replaceChildren(r.active
      ? h('div', { class: 'radio-card' },
          h('span', { class: 'radio-shape', 'aria-hidden': 'true' }, icon('radio')),
          h('div', {},
            h('div', { class: 'kicker' }, 'Radio is on'),
            h('div', { class: 'radio-title' }, bidi(r.seed_name)),
            h('div', { class: 'row-meta' }, `${r.tracks} tracks · ${r.batches} batch${r.batches === 1 ? '' : 'es'} · since ${ago(r.started_at)}`)),
          outlined('stop', 'Stop radio', () => act(() => api.stopRadio(), 'Radio off — the queue keeps playing')))
      : '');
  };

  const draw = () => {
    const q = state.queue;
    count.textContent = q.length ? `${q.length} track${q.length === 1 ? '' : 's'}` : '';
    if (!q.length) {
      list.replaceChildren(empty('queue_music', state.now.running ? 'The queue is empty.' : 'The player isn’t running. Play something to start it.'));
      return;
    }
    const cur = q.findIndex((x) => x.current);
    list.replaceChildren(...q.map((item, i) => {
      const t = item.track;
      return h('li', { class: 'qrow' + (item.current ? ' current' : '') + (cur >= 0 && i < cur ? ' past' : '') },
        h('button', { type: 'button', class: 'track-main', 'aria-label': `Play ${t.title}`, onclick: () => act(() => api.jump(item.index)) },
          h('span', { class: 'track-num' }, item.current ? icon('graphic_eq') : i + 1),
          art(t.thumb, t.title, 'squircle sm'),
          h('span', { class: 'track-text' },
            h('span', { class: 'track-title' }, bidi(t.title)),
            h('span', { class: 'track-sub' }, bidi(t.artist || '')))),
        h('span', { class: 'track-dur' }, t.duration ? fmtTime(t.duration) : ''),
        item.current ? h('span', { class: 'icon-btn-spacer' }) : iconButton('close', `Remove ${t.title}`, () => act(() => api.remove(item.index))));
    }));
  };

  const page = h('div', { class: 'page' },
    h('div', { class: 'page-head' },
      h('h1', { class: 'display' }, 'Queue'),
      h('div', { class: 'head-tools' }, count,
        tonal('shuffle', 'Shuffle', () => act(() => api.control('shuffle'), 'Queue shuffled')),
        outlined('clear_all', 'Clear upcoming', () => act(() => api.clearQueue(), 'Cleared')))),
    radioBox, list);
  draw();
  drawRadio();
  live(page, 'queue', draw);
  live(page, 'radio', drawRadio);
  return page;
}
