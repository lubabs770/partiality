// partiality: a Material 3 Expressive web UI for gooseneck's `goose serve`.

import { h, icon, clear, empty, loading } from './dom.js';
import { connect, state, on } from './state.js';
import { route, current, match, go } from './router.js';
import { installShapes } from './shapes.js';
import { mountPlayer } from './player.js';
import { mountSide, show as showSide } from './side.js';
import { applyTheme } from './theme.js';
import { toast } from './toast.js';
import { plain } from './api.js';

installShapes();
applyTheme();

// ---- routes -------------------------------------------------------------------------

const view = (name) => () => import(`./views/${name}.js`);
route('/', view('home'));
route('/search/:q', view('search'));
route('/artists', view('artists'));
route('/artist/:id', view('artist'));
route('/album/:id', view('album'));
route('/queue', view('queue'));
route('/history', view('history'));
route('/stats', view('stats'));
route('/downloads', view('downloads'));
route('/lyrics', view('lyrics'));
route('/settings', view('settings'));

const NAV = [
  ['/', 'home', 'Home'],
  ['/artists', 'artist', 'Artists'],
  ['/queue', 'queue_music', 'Queue'],
  ['/history', 'history', 'History'],
  ['/stats', 'bar_chart', 'Stats'],
  ['/downloads', 'download', 'Downloads'],
  ['/lyrics', 'lyrics', 'Lyrics'],
  ['/settings', 'settings', 'Settings'],
];
// the phone bottom bar keeps five
const MOBILE = new Set(['/', '/artists', '/queue', '/history', '/settings']);

const COLLAPSE_KEY = 'partiality.navCollapsed';
function setCollapsed(on) {
  document.documentElement.classList.toggle('nav-collapsed', on);
  const btn = document.getElementById('brand');
  if (btn) {
    btn.setAttribute('aria-label', on ? 'Expand navigation' : 'Collapse navigation');
    btn.title = btn.getAttribute('aria-label');
    btn.setAttribute('aria-expanded', String(!on));
  }
  try { localStorage.setItem(COLLAPSE_KEY, on ? '1' : ''); } catch { /* private mode */ }
}

function buildNav() {
  const nav = document.getElementById('nav');
  nav.replaceChildren(
    h('button', { type: 'button', id: 'brand', class: 'brand', 'aria-controls': 'nav',
        onclick: () => setCollapsed(!document.documentElement.classList.contains('nav-collapsed')) },
      h('span', { class: 'brand-mark', 'aria-hidden': 'true' }, icon('graphic_eq')),
      h('span', { class: 'brand-name' }, 'Gooseneck')),
    h('ul', { class: 'nav-list' },
      NAV.map(([path, ic, label]) => h('li', { class: MOBILE.has(path) ? 'mobile' : '' },
        h('a', { class: 'nav-item', href: '#' + path, title: label, dataset: { path } },
          h('span', { class: 'nav-icon' }, icon(ic)), h('span', { class: 'nav-label' }, label))))),
    h('div', { class: 'nav-foot' },
      h('span', { class: 'conn', id: 'conn' }, h('i'), 'Connecting…')));
  on('connection', (ok) => {
    const el = document.getElementById('conn');
    el.classList.toggle('ok', ok);
    el.lastChild.textContent = ok ? 'Ready' : 'Reconnecting to the player…';
  });
  let saved = false;
  try { saved = !!localStorage.getItem(COLLAPSE_KEY); } catch { /* private mode */ }
  setCollapsed(saved);
}

function markNav(path) {
  for (const a of document.querySelectorAll('.nav-item')) {
    const p = a.dataset.path;
    const active = p === '/' ? path === '/' || path.startsWith('/search')
      : path.startsWith(p) || (p === '/artists' && path.startsWith('/artist/'));
    if (active) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current');
  }
}

// ---- search bar --------------------------------------------------------------------

function buildTopbar() {
  const input = h('input', { type: 'search', placeholder: 'Search for a singer', 'aria-label': 'Search for a singer', autocomplete: 'off', spellcheck: 'false' });
  let t;
  input.addEventListener('input', () => {
    input.parentElement.classList.toggle('has-text', !!input.value);
    clearTimeout(t);
    t = setTimeout(() => {
      const q = input.value.trim();
      if (q) go('/search/' + encodeURIComponent(q));
      else if (current().path.startsWith('/search')) go('/');
    }, 180);
  });
  addEventListener('keydown', (e) => {
    if (e.key === '/' && !/input|textarea/i.test(document.activeElement?.tagName)) {
      e.preventDefault();
      input.focus();
    }
  });
  addEventListener('hashchange', () => {
    const { path } = current();
    if (!path.startsWith('/search')) { input.value = ''; input.parentElement?.classList.remove('has-text'); }
  });
  const { path } = current();
  if (path.startsWith('/search/')) input.value = decodeURIComponent(path.slice(8));
  queueMicrotask(() => input.parentElement.classList.toggle('has-text', !!input.value));
  // once the page scrolls, the bar floats over content: shrink it to a round search button
  const main = document.getElementById('main');
  const bar = document.getElementById('topbar');
  main.addEventListener('scroll', () => bar.classList.toggle('floating', main.scrollTop > 24), { passive: true });
  bar.replaceChildren(
    h('label', { class: 'searchbar' }, icon('search'), input, h('kbd', { 'aria-hidden': 'true' }, '/')));
}

// ---- render --------------------------------------------------------------------------

let renderToken = 0;
const scrolls = new Map(); // hash -> where #main was scrolled, so Back returns to the same spot

async function render() {
  const token = ++renderToken;
  const { path, params } = current();
  const host = document.getElementById('view');
  markNav(path);
  const m = match(path);
  if (!m) {
    clear(host).append(empty('explore_off', 'Nothing here.', h('a', { class: 'btn tonal', href: '#/' }, 'Go home')));
    return;
  }
  host.setAttribute('aria-busy', 'true');
  const slow = setTimeout(() => token === renderToken && clear(host).append(loading()), 120);
  try {
    const mod = await m.load();
    const el = await mod.default(m.args, params, () => token !== renderToken);
    if (token !== renderToken) return; // navigated away meanwhile
    clearTimeout(slow);
    clear(host).append(el);
    host.classList.remove('enter');
    void host.offsetWidth; // restart the entrance animation
    host.classList.add('enter');
    if (!params.has('keep')) document.getElementById('main').scrollTo({ top: scrolls.get(location.hash || '#/') ?? 0 });
  } catch (e) {
    clearTimeout(slow);
    if (token !== renderToken) return;
    console.error(e);
    clear(host).append(empty('cloud_off', plain(e.message) || 'This page didn’t load. Try again in a moment.',
      h('button', { type: 'button', class: 'btn tonal', onclick: render }, icon('refresh'), 'Try again')));
  } finally {
    if (token === renderToken) host.removeAttribute('aria-busy');
  }
}

// ---- go -----------------------------------------------------------------------------

buildNav();
buildTopbar();
mountPlayer(document.getElementById('pill'), document.getElementById('full'), () => showSide('now'));
mountSide(document.getElementById('side'));
connect();
on('download_done', (r) => toast(`Downloads finished: ${r.downloaded} saved${r.skipped ? `, ${r.skipped} you already had` : ''}${r.failed ? `, ${r.failed} couldn’t be saved` : ''}`, r.failed ? 'error' : 'info'));
addEventListener('hashchange', (e) => {
  scrolls.set(new URL(e.oldURL).hash || '#/', document.getElementById('main').scrollTop);
  render();
});
render();

// expose for debugging in the console
window.partiality = { state };
