import { h, icon, bidi, ago, empty, fmtTime } from '../dom.js';
import { api } from '../api.js';
import { tabs } from '../ui.js';
import { link } from '../router.js';

export default async function history(_, params) {
  const panel = h('div', { class: 'tab-panel', role: 'tabpanel' });

  async function show(key) {
    history_.replace(key);
    panel.replaceChildren();
    if (key === 'plays') {
      const plays = await api.history(200);
      panel.replaceChildren(plays.length ? h('div', { class: 'rows', role: 'list' }, plays.map(playRow))
        : empty('history', 'No plays yet.'));
    } else {
      const listens = await api.scrobbles('', 300);
      panel.replaceChildren(listens.length ? h('div', { class: 'rows', role: 'list' }, listens.map(listenRow))
        : empty('graphic_eq', 'No listens recorded yet. A track counts once it has played halfway (or 4 minutes).'));
    }
  }

  const first = params.get('tab') === 'listens' ? 'listens' : 'plays';
  const page = h('div', { class: 'page' },
    h('h1', { class: 'display' }, 'History'),
    tabs([{ key: 'plays', label: 'Plays' }, { key: 'listens', label: 'Listens' }], first, show),
    panel);
  await show(first);
  return page;
}

const history_ = { replace: (k) => window.history.replaceState(null, '', '#/history?tab=' + k) };

function playRow(p) {
  const what = p.track || p.album || 'Everything';
  const artistLink = p.artist_id
    ? h('a', { href: link('/artist/' + encodeURIComponent(p.artist_id)) }, bidi(p.artist))
    : bidi(p.artist || '');
  return h('div', { class: 'row', role: 'listitem' },
    h('span', { class: 'row-icon' }, icon(p.track ? 'music_note' : p.album ? 'album' : 'person')),
    h('span', { class: 'row-text' },
      h('span', { class: 'row-title' }, bidi(what)),
      h('span', { class: 'row-meta' }, artistLink, p.count > 1 ? ` · ${p.count} tracks` : '')),
    h('span', { class: 'row-meta' }, ago(p.at)));
}

function listenRow(l) {
  return h('div', { class: 'row', role: 'listitem' },
    h('span', { class: 'row-icon' }, icon('graphic_eq')),
    h('span', { class: 'row-text' },
      h('span', { class: 'row-title' }, bidi(l.track)),
      h('span', { class: 'row-meta' }, bidi(l.artist), l.album ? [' · ', bidi(l.album)] : '')),
    h('span', { class: 'row-meta' }, l.duration ? fmtTime(l.duration) + ' · ' : '', ago(l.started_at)));
}
