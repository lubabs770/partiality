import { h, iconButton, art, bidi, empty } from '../dom.js';
import { api, act } from '../api.js';
import { tabs, albumCard, artistCard, grid, trackList, tonal, cookieFab, menu } from '../ui.js';
import { go } from '../router.js';

export default async function artist({ id }, params) {
  const [data, catalogs] = await Promise.all([api.artist(id, params.has('fresh')), api.catalogs()]);
  const a = data.artist;
  const editable = catalogs.filter((c) => c.editable);
  const inCatalogs = new Set(data.catalog?.catalogs || []);

  const desc = a.description
    ? h('p', { class: 'bio clamp', tabindex: '0', title: 'Show more',
        onclick: (e) => e.currentTarget.classList.toggle('clamp') }, bidi(a.description))
    : null;

  const more = iconButton('more_horiz', 'More', (e) => menu(e.currentTarget, [
    { icon: 'download', label: 'Download top songs', run: () => act(() => api.download({ artist_id: a.id, top: true }), 'Download started') },
    { icon: 'download_for_offline', label: 'Download everything', run: () => act(() => api.download({ artist_id: a.id }), 'Download started') },
    { icon: 'queue_music', label: 'Add everything to queue', run: () => act(() => api.play({ artist_id: a.id }, 'append'), 'Added to queue') },
    ...editable.map((c) => inCatalogs.has(c.name)
      ? { icon: 'bookmark_remove', label: `Remove from ${c.name}`, run: () => act(() => api.catalogRemove(c.name, a.id), `Removed from ${c.name}`) }
      : { icon: 'bookmark_add', label: `Add to ${c.name}`, run: () => act(() => api.catalogAdd(c.name, a.id), `Added to ${c.name}`) }),
    { icon: 'refresh', label: 'Refresh from YouTube Music', run: () => go(`/artist/${encodeURIComponent(id)}?fresh=1`) },
  ]));

  const hero = h('header', { class: 'hero artist-hero' },
    art(a.thumb, a.name, 'sunny hero-art'),
    h('div', { class: 'hero-text' },
      h('div', { class: 'kicker' }, [a.subscribers, a.views].filter(Boolean).join(' • ') || 'Artist'),
      h('h1', { class: 'display hero-title' }, bidi(a.name)),
      desc,
      h('div', { class: 'hero-actions' },
        cookieFab('Play everything', () => act(() => api.play({ artist_id: a.id }), `Playing ${a.name}`)),
        tonal('shuffle', 'Shuffle', () => act(() => api.play({ artist_id: a.id }, 'replace', true), 'Shuffling')),
        tonal('radio', 'Radio', () => act(() => api.radio(a.id), (r) => `Radio: ${r.seed} · ${r.queued} tracks`)),
        more)));

  const sections = [
    a.top_songs?.length && { key: 'top', label: 'Top songs', count: a.top_songs.length },
    a.albums?.length && { key: 'albums', label: 'Albums', count: a.albums.length },
    a.singles?.length && { key: 'singles', label: 'Singles & EPs', count: a.singles.length },
    a.related?.length && { key: 'related', label: 'Fans also like', count: a.related.length },
  ].filter(Boolean);
  if (!sections.length) return h('div', { class: 'page' }, hero, empty('music_off', 'No releases found.'));

  const panel = h('div', { class: 'tab-panel', role: 'tabpanel' });
  const show = (key) => {
    const body = {
      top: () => h('div', {},
        trackList(a.top_songs, { downloaded: data.downloaded, showArtist: false,
          playFrom: (i) => api.play({ songs: a.top_songs.slice(i) }) }),
        h('div', { class: 'row-actions' }, tonal('play_arrow', 'Play top songs', () => act(() => api.play({ artist_id: a.id, top: true }))))),
      albums: () => grid('albums', a.albums.map((r) => albumCard(r, a.name))),
      singles: () => grid('albums', a.singles.map((r) => albumCard(r, a.name))),
      related: () => grid('artists', a.related.map((r) => artistCard({ ...r, meta: r.subtitle }))),
    }[key]();
    panel.replaceChildren(body);
    if (!params.has('panel')) history.replaceState(null, '', `#/artist/${encodeURIComponent(id)}?tab=${key}`);
  };
  const first = sections.find((s) => s.key === params.get('tab'))?.key || sections[0].key;
  const page = h('div', { class: 'page' }, hero, tabs(sections, first, show), panel);
  show(first);
  return page;
}
