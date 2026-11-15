import { h, bidi, empty, section } from '../dom.js';
import { api } from '../api.js';
import { chips } from '../ui.js';

const RANGES = [
  { key: 'today', label: 'Today' }, { key: 'week', label: 'Week' }, { key: 'month', label: 'Month' },
  { key: 'year', label: 'Year' }, { key: 'all', label: 'All time' },
];

const hours = (sec) => {
  const hr = Math.floor(sec / 3600), m = Math.floor((sec % 3600) / 60);
  return hr ? `${hr}h ${m}m` : `${m}m`;
};

export default async function stats(_, params) {
  const body = h('div');
  async function load(since) {
    window.history.replaceState(null, '', '#/stats?since=' + since);
    const [t, artists, tracks, albums] = await Promise.all([
      api.stats(since), api.top('artist', since, 10), api.top('track', since, 10), api.top('album', since, 10)]);
    if (!t.listens) {
      body.replaceChildren(empty('bar_chart', 'No listens in this period.'));
      return;
    }
    body.replaceChildren(
      h('div', { class: 'tiles' },
        tile(t.listens.toLocaleString(), 'listens'),
        tile(hours(t.seconds), 'listening'),
        tile(t.artists.toLocaleString(), 'artists'),
        tile(t.tracks.toLocaleString(), 'tracks'),
        tile(t.days.toLocaleString(), t.days === 1 ? 'day' : 'days')),
      h('div', { class: 'top-cols' },
        ranked('Top artists', artists, false),
        ranked('Top tracks', tracks, true),
        ranked('Top albums', albums, true)));
  }
  const since = RANGES.some((r) => r.key === params.get('since')) ? params.get('since') : 'month';
  const page = h('div', { class: 'page' },
    h('h1', { class: 'display' }, 'Stats'),
    chips(RANGES, since, load, 'Period'),
    body);
  await load(since);
  return page;
}

function tile(value, label) {
  return h('div', { class: 'tile' }, h('span', { class: 'tile-value' }, value), h('span', { class: 'tile-label' }, label));
}

// ranked: a top-10 list; the bar behind each row is its share of the leader.
function ranked(title, rows, withArtist) {
  if (!rows.length) return section(title, null, empty('bar_chart', 'Nothing yet.'));
  const max = rows[0].listens || 1;
  return section(title, null, h('ol', { class: 'ranked' }, rows.map((r, i) =>
    h('li', { style: { '--share': (r.listens / max) * 100 + '%' } },
      h('span', { class: 'rank' }, i + 1),
      h('span', { class: 'row-text' },
        h('span', { class: 'row-title' }, bidi(r.name)),
        withArtist && r.artist ? h('span', { class: 'row-meta' }, bidi(r.artist)) : null),
      h('span', { class: 'rank-count' }, r.listens)))));
}
