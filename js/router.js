// Hash router: #/artist/<id>?tab=albums -> views.artist({ id }, params)

const routes = [];

export function route(pattern, load) {
  const keys = [];
  const re = new RegExp('^' + pattern.replace(/:(\w+)/g, (_, k) => (keys.push(k), '([^/]+)')) + '$');
  routes.push({ re, keys, load });
}

export function current() {
  const raw = location.hash.slice(1) || '/';
  const [path, qs = ''] = raw.split('?');
  return { path, params: new URLSearchParams(qs) };
}

export function match(path) {
  for (const r of routes) {
    const m = path.match(r.re);
    if (m) {
      const args = {};
      r.keys.forEach((k, i) => (args[k] = decodeURIComponent(m[i + 1])));
      return { load: r.load, args };
    }
  }
  return null;
}

export const go = (path) => { location.hash = path; };

export const link = (path) => '#' + path;

// openArtist: the side panel claims artist links on wide screens; elsewhere it's a page.
let artistOpener = null;
export const setArtistOpener = (fn) => { artistOpener = fn; };
export const openArtist = (id) => artistOpener?.(id) || go('/artist/' + encodeURIComponent(id));
