// The right-hand panel on wide screens: now playing with live lyrics, the
// queue, and whichever artist you clicked, so the page behind keeps its place.

import { h, icon, iconButton, bidi, loading, empty } from './dom.js';
import { nowPlaying } from './player.js';
import { lyricsBlock } from './views/lyrics.js';
import { setArtistOpener, link } from './router.js';

const WIDE = matchMedia('(min-width: 1280px)');
const HIDE_KEY = 'partiality.sideHidden';
const root = document.documentElement;

export const sideActive = () => WIDE.matches && !root.classList.contains('side-hidden');

const panes = {};
let tabsEl, toggleBtn, current = 'now', artistId = null, artistName = '', token = 0;

function setHidden(on) {
  root.classList.toggle('side-hidden', on);
  try { localStorage.setItem(HIDE_KEY, on ? '1' : ''); } catch { /* private mode */ }
  if (toggleBtn) {
    const label = on ? 'Show side panel' : 'Hide side panel';
    toggleBtn.firstChild.textContent = on ? 'right_panel_open' : 'right_panel_close';
    toggleBtn.setAttribute('aria-label', label);
    toggleBtn.title = label;
  }
}

function draw() {
  const tab = (key, label, ic) =>
    h('button', { type: 'button', role: 'tab', class: 'side-tab', 'aria-selected': String(current === key), onclick: () => show(key) },
      icon(ic), h('span', { class: 'side-tab-label' }, label));
  tabsEl.replaceChildren(
    tab('now', 'Playing', 'graphic_eq'),
    tab('queue', 'Queue', 'queue_music'),
    artistId ? h('span', { class: 'side-tab-wrap' },
      tab('artist', artistName ? bidi(artistName) : 'Artist', 'person'),
      iconButton('close', 'Close artist', closeArtist, { class: 'icon-btn side-tab-x' })) : '');
  for (const [k, el] of Object.entries(panes)) el.hidden = k !== current;
}

async function loadQueue() {
  const mod = await import('./views/queue.js');
  panes.queue.replaceChildren(await mod.default());
}

async function loadArtist(id) {
  artistId = id;
  artistName = '';
  const t = ++token;
  panes.artist.replaceChildren(loading());
  panes.artist.scrollTop = 0;
  try {
    const mod = await import('./views/artist.js');
    const page = await mod.default({ id }, new URLSearchParams('panel=1'));
    if (t !== token) return;
    artistName = page.querySelector('.hero-title')?.textContent || '';
    panes.artist.replaceChildren(
      h('div', { class: 'side-tools' },
        h('a', { class: 'btn outlined', href: link('/artist/' + encodeURIComponent(id)), dataset: { nav: '' } }, icon('open_in_full'), 'Open full page')),
      page);
  } catch (e) {
    if (t === token) panes.artist.replaceChildren(empty('cloud_off', e.message || 'Couldn’t load the artist.'));
  }
  if (t === token) draw();
}

function closeArtist() {
  artistId = null;
  token++;
  panes.artist.replaceChildren();
  if (current === 'artist') current = 'now';
  draw();
}

// show switches the panel to a tab; false when there is no panel to show it in.
export function show(tab, id) {
  if (!sideActive()) return false;
  current = tab;
  if (tab === 'queue' && !panes.queue.firstChild) {
    loadQueue().then(() => panes.queue.querySelector('.qrow.current')?.scrollIntoView({ block: 'center' }));
  }
  if (tab === 'artist' && id && id !== artistId) loadArtist(id);
  draw();
  return true;
}

// artist links open here instead of leaving the page; the pill's lyrics/queue buttons too
function intercept(e) {
  if (!sideActive() || e.defaultPrevented || e.button || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
  const a = e.target.closest('a[href^="#/"]');
  if (!a) return;
  if ('nav' in a.dataset) { closeArtist(); return; } // "Open full page"
  const path = a.getAttribute('href').slice(1);
  const m = path.match(/^\/artist\/([^/?]+)/);
  if (m) { e.preventDefault(); show('artist', decodeURIComponent(m[1])); return; }
  if (a.closest('#pill') && (path === '/lyrics' || path === '/queue')) {
    e.preventDefault();
    show(path === '/lyrics' ? 'now' : 'queue');
  }
}

export function mountSide(host) {
  const lyr = lyricsBlock();
  panes.now = h('div', { class: 'side-pane side-now' }, nowPlaying({ links: false }), h('div', { class: 'side-lyrics' }, lyr.el));
  panes.queue = h('div', { class: 'side-pane' });
  panes.artist = h('div', { class: 'side-pane' });
  tabsEl = h('div', { class: 'side-tabs', role: 'tablist', 'aria-label': 'Side panel' });
  host.replaceChildren(
    h('div', { class: 'side-head' }, tabsEl),
    h('div', { class: 'side-body' }, panes.now, panes.queue, panes.artist));
  // one toggle pinned to the top-right corner, open or closed, so it never moves
  toggleBtn = iconButton('right_panel_close', 'Hide side panel', () => setHidden(!root.classList.contains('side-hidden')), { class: 'icon-btn side-toggle' });
  document.body.append(toggleBtn);
  let hidden = false;
  try { hidden = !!localStorage.getItem(HIDE_KEY); } catch { /* private mode */ }
  setHidden(hidden);
  setArtistOpener((id) => show('artist', id));
  document.addEventListener('click', intercept);
  draw();
  lyr.load();
}
