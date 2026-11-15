import { h, section, empty } from '../dom.js';
import { api, act } from '../api.js';
import { chips, albumCard, artistCard, grid, trackRow, outlined } from '../ui.js';
import { go } from '../router.js';

function greeting() {
  const hr = new Date().getHours();
  return hr < 5 ? 'Late night' : hr < 12 ? 'Good morning' : hr < 18 ? 'Good afternoon' : 'Good evening';
}

export default async function home() {
  const [data, tags] = await Promise.all([api.home(), api.tags()]);
  const picks = data.quick_picks;

  const tagRow = chips([{ key: '', label: 'All' }, ...tags], '', (k) => go('/artists' + (k ? '?tag=' + k : '')), 'Browse by tag');

  const out = h('div', { class: 'page home' },
    h('h1', { class: 'display' }, greeting()),
    tagRow);

  if (picks.length) {
    out.append(section('Quick picks', 'Pick up where you left off',
      outlined('play_arrow', 'Play all', () => act(() => api.play({ songs: picks }))  , 'head-action'),
      h('div', { class: 'quick-grid tracks', role: 'list' },
        picks.map((s, i) => trackRow(s, { play: () => act(() => api.play({ songs: picks.slice(i) })) })))));
  }
  if (data.albums.length) {
    out.append(section('Listen again', null, grid('albums', data.albums.map((a) => albumCard(a)))));
  }
  if (data.artists.length) {
    out.append(section('Your favorite artists', null,
      grid('artists', data.artists.map((a) => artistCard({ ...a, meta: `${a.plays} play${a.plays === 1 ? '' : 's'}` })))));
  }
  if (!picks.length && !data.artists.length) {
    const famous = await api.search({ tag: 'famous', limit: 18 });
    out.append(
      empty('waving_hand', 'Nothing played yet. Start with someone popular:'),
      section('Popular artists', null, grid('artists', famous.map(artistCard))));
  }
  return out;
}
