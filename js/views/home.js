import { h, icon, section } from '../dom.js';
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
    // first visit: three big ways in, no jargon
    const tile = (ic, title, text, onclick) => h('button', { type: 'button', class: 'welcome-tile', onclick },
      h('span', { class: 'welcome-icon' }, icon(ic)), h('strong', {}, title), h('span', {}, text));
    out.append(
      h('p', { class: 'welcome-lead' }, 'Welcome! Pick one to start listening.'),
      h('div', { class: 'welcome' },
        tile('search', 'Find a singer', 'Type a name at the top of the page', () => document.querySelector('.searchbar input')?.focus()),
        famous.length ? tile('shuffle', 'Play something popular', 'Starts music right away', () => act(() => api.radio(famous[Math.floor(Math.random() * famous.length)].id), 'Starting the music…')) : null,
        tile('star', 'See all singers', 'Browse everyone, by style', () => go('/artists'))),
      section('Popular artists', null, grid('artists', famous.map(artistCard))));
  }
  return out;
}
