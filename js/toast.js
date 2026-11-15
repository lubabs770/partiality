import { h, icon } from './dom.js';

let host;

export function toast(text, kind = 'info') {
  host ??= document.getElementById('toasts');
  const el = h('div', { class: `toast ${kind}`, role: kind === 'error' ? 'alert' : 'status' },
    icon(kind === 'error' ? 'error' : 'check_circle'), h('span', {}, text));
  host.append(el);
  setTimeout(() => el.classList.add('out'), 3600);
  setTimeout(() => el.remove(), 4000);
}
