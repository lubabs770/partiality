// Tiny DOM helpers. Everything user- or YouTube-supplied goes in as text,
// never as HTML.

export function h(tag, attrs = {}, ...children) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs || {})) {
    if (v == null || v === false) continue;
    if (k === 'class') el.className = v;
    else if (k === 'style' && typeof v === 'object') {
      for (const [p, val] of Object.entries(v)) {
        if (p.startsWith('--')) el.style.setProperty(p, val); // Object.assign skips custom properties
        else el.style[p] = val;
      }
    }
    else if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
    else if (k === 'dataset') Object.assign(el.dataset, v);
    else if (k in el && typeof v !== 'string') el[k] = v;
    else el.setAttribute(k, v === true ? '' : v);
  }
  append(el, children);
  return el;
}

function append(el, children) {
  for (const c of children.flat(Infinity)) {
    if (c == null || c === false) continue;
    el.append(c instanceof Node ? c : document.createTextNode(String(c)));
  }
}

export const icon = (name, attrs = {}) =>
  h('span', { class: 'icon', 'aria-hidden': 'true', ...attrs }, name);

// iconButton: a real <button> with an accessible name.
export const iconButton = (name, label, onclick, attrs = {}) =>
  h('button', { class: 'icon-btn', type: 'button', 'aria-label': label, title: label, onclick, ...attrs }, icon(name));

export function clear(el) {
  el.replaceChildren();
  return el;
}

// art: cached cover/portrait through the server, with a colour placeholder
// derived from the name while it loads (or when there is no picture).
export function art(url, name = '', cls = '') {
  const el = h('span', { class: `art ${cls}`, style: { '--seed': String(hue(name)) } });
  if (url) {
    const img = h('img', { src: '/art?u=' + encodeURIComponent(url), alt: '', loading: 'lazy', decoding: 'async' });
    img.addEventListener('error', () => img.remove());
    el.append(img);
  }
  return el;
}

export function hue(s) {
  let x = 0;
  for (const ch of s) x = (x * 31 + ch.codePointAt(0)) % 360;
  return x;
}

export function fmtTime(sec) {
  if (!isFinite(sec) || sec < 0) sec = 0;
  sec = Math.floor(sec);
  const h_ = Math.floor(sec / 3600), m = Math.floor((sec % 3600) / 60), s = sec % 60;
  const ss = String(s).padStart(2, '0');
  return h_ ? `${h_}:${String(m).padStart(2, '0')}:${ss}` : `${m}:${ss}`;
}

export function ago(iso) {
  const d = (Date.now() - new Date(iso).getTime()) / 1000;
  if (d < 60) return 'just now';
  if (d < 3600) return `${Math.floor(d / 60)} min ago`;
  if (d < 86400) return `${Math.floor(d / 3600)} h ago`;
  if (d < 86400 * 7) return `${Math.floor(d / 86400)} d ago`;
  return new Date(iso).toLocaleDateString();
}

// rtl marks Hebrew text so it lays out right-to-left inside LTR rows.
export const bidi = (text) => h('bdi', {}, text ?? '');

// section heading used across pages
export const section = (title, kicker, ...rest) =>
  h('section', { class: 'section' },
    h('header', { class: 'section-head' },
      h('div', {}, kicker ? h('div', { class: 'kicker' }, kicker) : null, h('h2', {}, title)),
      ...rest.filter((x) => x && x.classList?.contains('head-action'))),
    ...rest.filter((x) => !(x && x.classList?.contains('head-action'))));

export function empty(iconName, text, ...extra) {
  return h('div', { class: 'empty' }, icon(iconName), h('p', {}, text), ...extra);
}

export function loading() {
  return h('div', { class: 'loading', role: 'status', 'aria-label': 'Loading' },
    h('span', { class: 'loader shape-morph' }));
}
