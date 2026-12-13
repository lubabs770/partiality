import { h, icon, section } from '../dom.js';
import { api, act } from '../api.js';
import { chips, tonal } from '../ui.js';
import { THEMES, getTheme, applyTheme } from '../theme.js';

const LABEL = { auto: 'Match system', dark: 'Dark', amoled: 'AMOLED', light: 'Light' };

export default async function settings() {
  const [cfg, catalogs] = await Promise.all([api.config(), api.catalogs()]);

  const toggle = (key, label, hint) => {
    const input = h('input', { type: 'checkbox', role: 'switch', checked: cfg[key] !== 'false' });
    input.addEventListener('change', () => act(() => api.setConfig(key, input.checked), `${label} ${input.checked ? 'on' : 'off'}`));
    return h('label', { class: 'setting' },
      h('span', { class: 'setting-text' }, h('span', { class: 'row-title' }, label), h('span', { class: 'row-meta' }, hint)),
      h('span', { class: 'switch' }, input, h('span', { class: 'switch-track', 'aria-hidden': 'true' }, h('span', { class: 'switch-thumb' }))));
  };

  const vol = h('input', { type: 'range', min: '0', max: '130', value: cfg.volume, class: 'scrub', 'aria-label': 'Starting volume' });
  const volLabel = h('span', { class: 'row-meta' }, cfg.volume + '%');
  const fill = () => vol.style.setProperty('--fill', vol.value / 1.3 + '%');
  fill();
  vol.addEventListener('input', () => { volLabel.textContent = vol.value + '%'; fill(); });
  vol.addEventListener('change', () => act(() => api.setConfig('volume', vol.value), 'Starting volume saved'));

  const services = cfg.scrobble_services || [];

  return h('div', { class: 'page settings' },
    h('h1', { class: 'display' }, 'Settings'),
    section('Theme', 'This browser only',
      chips(THEMES.map((k) => ({ key: k, label: LABEL[k] })), getTheme(), applyTheme, 'Theme')),
    section('Playback', null,
      h('label', { class: 'setting' },
        h('span', { class: 'setting-text' }, h('span', { class: 'row-title' }, 'Starting volume'), h('span', { class: 'row-meta' }, 'How loud music starts when you open Gooseneck')),
        h('span', { class: 'setting-range' }, vol, volLabel))),
    // listening services and catalogs: for whoever set Gooseneck up, folded away
    h('details', { class: 'advanced' },
      h('summary', {}, 'Advanced'),
      section('Scrobbling', services.length ? `Sending to: ${services.join(', ')}` : 'No services connected',
        toggle('scrobble', 'Scrobbling', 'Master switch for every service'),
        toggle('local_scrobble', 'Local listening log', 'Powers History › Listens and Stats'),
        h('p', { class: 'row-meta' }, 'Connect ListenBrainz or Last.fm from a terminal: ', h('code', {}, 'goose scrobble login listenbrainz'))),
      section('Catalogs', null,
        tonal('sync', 'Update catalogs', () => act(() => api.catalogUpdate(), (r) => 'Updated: ' + Object.entries(r).map(([k, v]) => `${k} ${v}`).join(', ')), 'head-action'),
        h('div', { class: 'rows' }, catalogs.map((c) => h('div', { class: 'row' },
          h('span', { class: 'row-icon' }, icon(c.editable ? 'bookmark' : c.url ? 'link' : 'library_music')),
          h('span', { class: 'row-text' },
            h('span', { class: 'row-title' }, c.name),
            h('span', { class: 'row-meta' }, c.editable ? 'personal — add artists from their page' : c.url ? 'followed' : 'main catalog')),
          h('span', { class: 'row-meta' }, `${c.count ?? 0} artists`)))),
        h('p', { class: 'row-meta' }, 'Make a personal catalog from a terminal: ', h('code', {}, 'goose catalog new mine')))));
}
