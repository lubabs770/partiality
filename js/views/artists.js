import { h, icon, iconButton, art, bidi, empty } from '../dom.js';
import { api } from '../api.js';
import { chips, artistCard } from '../ui.js';
import { link } from '../router.js';

const PAGE = 120;
const VIEW_KEY = 'partiality.artistsView';

function savedView() {
  try { return localStorage.getItem(VIEW_KEY) || 'grid'; } catch { return 'grid'; }
}

export default async function artists(_, params) {
  const [tags, catalogs] = await Promise.all([api.tags(), api.catalogs()]);
  let tag = params.get('tag') || '';
  let cat = params.get('catalog') || '';
  let filter = '';
  let mode = savedView();

  const count = h('span', { class: 'count-label' });
  const list = h('div');
  const sentinel = h('div', { class: 'sentinel' });
  let all = [], shown = 0;

  const more = () => {
    const next = all.slice(shown, shown + PAGE);
    shown += next.length;
    const target = list.firstChild;
    target.append(...next.map((a) => mode === 'grid' ? artistCard(a) : listRow(a)));
  };
  const io = new IntersectionObserver((es) => { if (es[0].isIntersecting && shown < all.length) more(); }, { rootMargin: '600px' });

  async function load() {
    all = await api.search({ q: filter, tag, catalog: cat });
    shown = 0;
    count.textContent = `${all.length.toLocaleString()} artist${all.length === 1 ? '' : 's'}`;
    list.replaceChildren(all.length
      ? h('div', { class: mode === 'grid' ? 'grid artists' : 'rows', role: 'list' })
      : empty('person_search', 'No artists here.'));
    if (all.length) more();
    io.observe(sentinel);
  }

  const filterInput = h('input', { type: 'search', placeholder: 'Filter', 'aria-label': 'Filter artists', class: 'filter' });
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
    list, sentinel);
  await load();
  return page;
}

function listRow(a) {
  return h('a', { class: 'row', role: 'listitem', href: link('/artist/' + encodeURIComponent(a.id)) },
    art(a.thumb, a.name, 'round sm'),
    h('span', { class: 'row-title' }, bidi(a.name)),
    h('span', { class: 'row-meta' }, (a.tags || []).join(' · ')),
    icon('chevron_right'));
}
