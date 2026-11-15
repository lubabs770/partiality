// Shared components: menus, chips, tabs, cards and track rows.

import { h, icon, iconButton, art, bidi, fmtTime } from './dom.js';
import { api, act } from './api.js';
import { state, on } from './state.js';
import { link, go } from './router.js';

// ---- popover menu -------------------------------------------------------------

let openMenu = null;

export function closeMenu() {
  openMenu?.remove();
  openMenu = null;
}

document.addEventListener('pointerdown', (e) => {
  if (openMenu && !openMenu.contains(e.target)) closeMenu();
});
document.addEventListener('keydown', (e) => { if (e.key === 'Escape') closeMenu(); });
addEventListener('hashchange', closeMenu);

// popover shows el next to anchor (below, or above when there's no room).
export function popover(anchor, el) {
  closeMenu();
  document.body.append(el);
  const r = anchor.getBoundingClientRect();
  const mw = el.offsetWidth, mh = el.offsetHeight;
  el.style.left = Math.max(8, Math.min(r.right - mw, innerWidth - mw - 8)) + 'px';
  el.style.top = (r.bottom + mh + 8 > innerHeight ? r.top - mh - 4 : r.bottom + 4) + 'px';
  openMenu = el;
  el.querySelector('button, input')?.focus();
}

// menu opens a list of actions next to anchor: [{icon, label, run}]
export function menu(anchor, items) {
  popover(anchor, h('div', { class: 'menu', role: 'menu' },
    items.filter(Boolean).map((it) =>
      h('button', { type: 'button', role: 'menuitem', onclick: () => { closeMenu(); it.run(); } },
        icon(it.icon), it.label))));
}

// ---- chips & tabs ---------------------------------------------------------------

// chips: a single-select filter row. options: [{key, label}]
export function chips(options, selected, onPick, label = 'Filter') {
  const row = h('div', { class: 'chips', role: 'group', 'aria-label': label });
  const draw = (sel) => row.replaceChildren(...options.map((o) =>
    h('button', {
      type: 'button', class: 'chip', 'aria-pressed': String(o.key === sel),
      onclick: () => { draw(o.key); onPick(o.key); },
    }, o.key === sel ? icon('check') : null, o.label)));
  draw(selected);
  return row;
}

// tabs: an ARIA tablist driving one panel. tabs: [{key, label}]
export function tabs(list, selected, onPick) {
  const bar = h('div', { class: 'tabs', role: 'tablist' });
  const draw = (sel) => bar.replaceChildren(...list.map((t) =>
    h('button', {
      type: 'button', role: 'tab', class: 'tab', 'aria-selected': String(t.key === sel),
      onclick: () => { draw(t.key); onPick(t.key); },
    }, t.label, t.count != null ? h('span', { class: 'count' }, t.count) : null)));
  draw(selected);
  return bar;
}

// ---- cards ----------------------------------------------------------------------

export function artistCard(a) {
  return h('a', { class: 'artist-card', href: link('/artist/' + encodeURIComponent(a.id)) },
    art(a.thumb, a.name, 'round'),
    h('span', { class: 'name' }, bidi(a.name)),
    a.meta ? h('span', { class: 'meta' }, a.meta) : null);
}

// albumCard: a release (browse_id) or a home card (id). Hover shows a play FAB.
export function albumCard(r, artistName) {
  const id = r.browse_id || r.id;
  const meta = [r.kind, r.year].filter(Boolean).join(' • ') || r.artist || artistName || '';
  return h('div', { class: 'album-card' },
    h('a', { href: link('/album/' + encodeURIComponent(id)), class: 'cover-link' },
      art(r.thumb, r.title, 'square'),
      h('span', { class: 'title' }, bidi(r.title)),
      meta ? h('span', { class: 'meta' }, bidi(meta)) : null),
    h('button', {
      type: 'button', class: 'fab-mini', 'aria-label': `Play ${r.title}`,
      onclick: () => act(() => api.play({ album_id: id }), `Playing ${r.title}`),
    }, icon('play_arrow')));
}

export function grid(cls, items) {
  return h('div', { class: `grid ${cls}` }, items);
}

// ---- track rows -------------------------------------------------------------------

// trackRow: one song. ctx = { play(), target (for queue/download), offline }
export function trackRow(song, { index, play, showArt = true, showArtist = true, offline = false, extra = [] } = {}) {
  const playing = () => state.now.video_id === song.video_id && !state.now.idle;
  const row = h('div', { class: 'track', role: 'listitem' },
    h('button', { type: 'button', class: 'track-main', onclick: play, 'aria-label': `Play ${song.title}` },
      showArt
        ? h('span', { class: 'track-art' }, art(song.thumb, song.title, 'squircle'), h('span', { class: 'eq', 'aria-hidden': 'true' }, h('i'), h('i'), h('i')))
        : h('span', { class: 'track-num' }, index != null ? index : '', h('span', { class: 'eq', 'aria-hidden': 'true' }, h('i'), h('i'), h('i'))),
      h('span', { class: 'track-text' },
        h('span', { class: 'track-title' }, bidi(song.title)),
        h('span', { class: 'track-sub' },
          offline ? icon('download_done', { class: 'icon offline', title: 'Downloaded' }) : null,
          showArtist && song.artist ? bidi(song.artist) : null,
          showArtist && song.artist && (song.album || song.plays) ? ' • ' : null,
          song.plays ? song.plays : song.album ? bidi(song.album) : null))),
    h('span', { class: 'track-dur' }, song.duration ? fmtTime(song.duration) : ''),
    iconButton('more_vert', 'More options', (e) => menu(e.currentTarget, [
      { icon: 'playlist_play', label: 'Play next', run: () => act(() => api.play({ songs: [song] }, 'next'), 'Playing next') },
      { icon: 'queue_music', label: 'Add to queue', run: () => act(() => api.play({ songs: [song] }, 'append'), 'Added to queue') },
      { icon: 'download', label: 'Download', run: () => act(() => api.download({ songs: [song] }), 'Download started') },
      song.artist_id ? { icon: 'person', label: 'Go to artist', run: () => go('/artist/' + encodeURIComponent(song.artist_id)) } : null,
      song.album_id ? { icon: 'album', label: 'Go to album', run: () => go('/album/' + encodeURIComponent(song.album_id)) } : null,
      ...extra,
    ])));
  row.dataset.vid = song.video_id;
  row.classList.toggle('playing', playing());
  return row;
}

// one listener marks the playing row everywhere on the page
on('track', () => {
  for (const r of document.querySelectorAll('.track[data-vid]')) {
    r.classList.toggle('playing', r.dataset.vid === state.now.video_id && !state.now.idle);
  }
});

// trackList: rows that play the list from the clicked one.
export function trackList(songs, opts = {}) {
  const { playFrom, downloaded = {}, ...rest } = opts;
  return h('div', { class: 'tracks', role: 'list' },
    songs.map((s, i) => trackRow(s, {
      index: s.index || i + 1,
      offline: !!downloaded[s.video_id],
      play: () => act(() => (playFrom ? playFrom(i) : api.play({ songs: songs.slice(i) }))),
      ...rest,
    })));
}

// button helpers
export const filled = (iconName, label, onclick, cls = '') =>
  h('button', { type: 'button', class: `btn filled ${cls}`, onclick }, icon(iconName), label);
export const tonal = (iconName, label, onclick, cls = '') =>
  h('button', { type: 'button', class: `btn tonal ${cls}`, onclick }, icon(iconName), label);
export const outlined = (iconName, label, onclick, cls = '') =>
  h('button', { type: 'button', class: `btn outlined ${cls}`, onclick }, iconName ? icon(iconName) : null, label);

// cookieFab: the big shape-morphing play button on artist/album pages.
export const cookieFab = (label, onclick) =>
  h('button', { type: 'button', class: 'cookie-fab', 'aria-label': label, title: label, onclick }, icon('play_arrow'));
