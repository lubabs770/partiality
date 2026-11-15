import { h, section, empty } from '../dom.js';
import { api } from '../api.js';
import { artistCard, grid } from '../ui.js';

export default async function search({ q }) {
  const found = await api.search({ q, limit: 60 });
  if (!found.length) return empty('search_off', `No artists match “${q}”.`);
  const [best, ...rest] = found;
  return h('div', { class: 'page' },
    section('Top result', null, h('div', { class: 'top-result' }, artistCard(best))),
    rest.length ? section('Artists', `${rest.length} more`, grid('artists', rest.map(artistCard))) : null);
}
