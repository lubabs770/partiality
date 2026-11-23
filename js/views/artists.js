import { h, icon, iconButton, art, bidi, empty } from '../dom.js';
import { api } from '../api.js';
import { chips, artistCard } from '../ui.js';
import { link } from '../router.js';

const VIEW_KEY = 'partiality.artistsView';

function savedView() {
  try { return localStorage.getItem(VIEW_KEY) || 'grid'; } catch { return 'grid'; }
}

// bucket: the A–Z rail letter a name files under (Hebrew names share one).
const bucket = (name) => {
  const c = (name.trim()[0] || '#').toUpperCase();
  return /[A-Z]/.test(c) ? c : /[֐-׿]/.test(c) ? 'א' : '#';
};

export default async function artists(_, params) {
  const [tags, catalogs] = await Promise.all([api.tags(), api.catalogs()]);
  let tag = params.get('tag') || '';
  let cat = params.get('catalog') || '';
  let filter = params.get('q') || '';
  let mode = savedView();
  let token = 0;

  const count = h('span', { class: 'count-label' });
  const list = h('div', { class: 'artists-list' });
  const bubble = h('span', { class: 'az-bubble', 'aria-hidden': 'true' });
  const rail = h('nav', { class: 'az-rail', 'aria-label': 'Jump to letter' });

  // every artist renders at once (~1650): images are lazy, so this beats paging
  async function load() {
    const t = ++token;
    const all = await api.search({ q: filter, tag, catalog: cat });
    if (t !== token) return;
    if (location.hash.startsWith('#/artists')) { // keep filters in the URL so Back restores them
      const qs = new URLSearchParams(Object.entries({ tag, catalog: cat, q: filter }).filter(([, v]) => v)).toString();
      history.replaceState(null, '', '#/artists' + (qs ? '?' + qs : ''));
    }
    count.textContent = `${all.length.toLocaleString()} artist${all.length === 1 ? '' : 's'}`;
    const items = all.map((a) => mode === 'grid' ? artistCard(a) : listRow(a));
    list.replaceChildren(all.length
      ? h('div', { class: mode === 'grid' ? 'grid artists' : 'rows', role: 'list' }, items)
      : empty('person_search', 'No artists here.'));
    const firsts = new Map();
    all.forEach((a, i) => { const b = bucket(a.name); if (!firsts.has(b)) firsts.set(b, items[i]); });
    rail.hidden = all.length < 40 || firsts.size < 3;
    rail.replaceChildren(...[...firsts].map(([l, el]) =>
      h('button', { type: 'button', dataset: { l }, 'aria-label': `Jump to ${l}`, onclick: () => el.scrollIntoView({ block: 'start' }) }, l)), bubble);
    rail.firsts = firsts;
  }

  // drag along the rail to scrub through the alphabet
  let scrubbing = false;
  const scrubTo = (e) => {
    const r = rail.getBoundingClientRect();
    const b = document.elementFromPoint(r.left + r.width / 2, e.clientY)?.closest('.az-rail button');
    if (!b) return;
    rail.firsts.get(b.dataset.l)?.scrollIntoView({ block: 'start' });
    bubble.textContent = b.dataset.l;
    bubble.style.top = (b.offsetTop + b.offsetHeight / 2) + 'px';
  };
  rail.addEventListener('pointerdown', (e) => { scrubbing = true; rail.setPointerCapture(e.pointerId); rail.classList.add('scrubbing'); scrubTo(e); });
  rail.addEventListener('pointermove', (e) => scrubbing && scrubTo(e));
  const stop = () => { scrubbing = false; rail.classList.remove('scrubbing'); };
  rail.addEventListener('pointerup', stop);
  rail.addEventListener('pointercancel', stop);

  const filterInput = h('input', { type: 'search', placeholder: 'Filter', 'aria-label': 'Filter artists', class: 'filter', value: filter });
  let t;
  filterInput.addEventListener('input', () => { clearTimeout(t); t = setTimeout(() => { filter = filterInput.value.trim(); load(); }, 150); });

  const catSelect = h('select', { 'aria-label': 'Catalog', class: 'select' },
    h('option', { value: '' }, 'All catalogs'),
    catalogs.map((c) => h('option', { value: c.name, selected: c.name === cat }, `${c.name} (${c.count ?? 0})`)));
  catSelect.addEventListener('change', () => { cat = catSelect.value; load(); });

  const toggle = iconButton(mode === 'grid' ? 'view_list' : 'grid_view', 'Toggle grid or list', () => {
    mode = mode === 'grid' ? 'list' : 'grid';
    try { localStorage.setItem(VIEW_KEY, mode); } catch { /* ignore */ }
    toggle.firstChild.textContent = mode === 'grid' ? 'view_list' : 'grid_view';
    load();
  });

  const page = h('div', { class: 'page' },
    h('div', { class: 'page-head' },
      h('h1', { class: 'display' }, 'Artists'),
      h('div', { class: 'head-tools' }, count, catalogs.length > 1 ? catSelect : null, filterInput, toggle)),
    chips([{ key: '', label: 'All' }, ...tags], tag, (k) => { tag = k; load(); }, 'Tags'),
    h('div', { class: 'artists-body' }, list, rail));
  accelerateWheel(page);
  await load();
  return page;
}

// accelerateWheel: the longer you keep scrolling, the faster it goes (up to 4×);
// short scrolls stay native. Lives as long as the page is on screen.
function accelerateWheel(page) {
  const main = document.getElementById('main');
  let start = 0, last = 0, seen = false;
  const onWheel = (e) => {
    if (!page.isConnected) { if (seen) main.removeEventListener('wheel', onWheel); return; }
    seen = true;
    if (e.ctrlKey || Math.abs(e.deltaX) > Math.abs(e.deltaY)) return;
    const now = performance.now();
    if (now - last > 160) start = now; // a pause ends the streak
    last = now;
    const boost = Math.min(3, Math.max(0, (now - start - 350) / 500));
    if (!boost) return;
    e.preventDefault();
    const px = e.deltaMode === 1 ? e.deltaY * 40 : e.deltaMode === 2 ? e.deltaY * main.clientHeight : e.deltaY;
    main.scrollTop += px * (1 + boost);
  };
  main.addEventListener('wheel', onWheel, { passive: false });
}

function listRow(a) {
  return h('a', { class: 'row', role: 'listitem', href: link('/artist/' + encodeURIComponent(a.id)) },
    art(a.thumb, a.name, 'round sm'),
    h('span', { class: 'row-title' }, bidi(a.name)),
    h('span', { class: 'row-meta' }, (a.tags || []).join(' · ')),
    icon('chevron_right'));
}
