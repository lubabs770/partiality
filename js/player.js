// The floating now-playing pill and the full-screen player it expands into.

import { h, icon, iconButton, art, bidi, fmtTime, hue } from './dom.js';
import { api, act } from './api.js';
import { state, on, position, duration, patchNow } from './state.js';
import { link } from './router.js';
import { popover } from './ui.js';

const REPEAT_NEXT = { off: 'all', all: 'one', one: 'off' };
const REPEAT_ICON = { off: 'repeat', all: 'repeat_on', one: 'repeat_one_on' };

function syncPlay(btn, idle, paused) {
  btn.classList.toggle('paused', idle || !!paused);
  btn.firstChild.textContent = idle || paused ? 'play_arrow' : 'pause';
  btn.setAttribute('aria-label', idle || paused ? 'Play' : 'Pause');
}

function controls(big = false) {
  const playBtn = h('button', {
    type: 'button', class: 'play-morph' + (big ? ' big' : ''), 'aria-label': 'Play',
    onclick: () => {
      patchNow({ paused: !state.now.paused });
      act(() => api.control('toggle'));
    },
  }, icon('play_arrow'));
  const prev = iconButton('skip_previous', 'Previous', () => act(() => api.control('prev')), { class: 'icon-btn tonal-pill' });
  const next = iconButton('skip_next', 'Next', () => act(() => api.control('next')), { class: 'icon-btn tonal-pill' });
  return { el: h('div', { class: 'transport' }, prev, playBtn, next), playBtn };
}

// scrubber: a real range input so it's keyboard- and screen-reader-friendly
function scrubber() {
  const input = h('input', { type: 'range', min: '0', max: '1000', value: '0', step: '1', 'aria-label': 'Seek', class: 'scrub' });
  let dragging = false;
  input.addEventListener('pointerdown', () => (dragging = true));
  input.addEventListener('change', () => {
    dragging = false;
    const sec = (input.value / 1000) * duration();
    patchNow({ position: sec });
    act(() => api.seek(sec, true));
  });
  const cur = h('span', { class: 'time' }, '0:00');
  const tot = h('span', { class: 'time' }, '0:00');
  const update = () => {
    const d = duration(), p = position();
    if (!dragging) input.value = d ? String(Math.round((p / d) * 1000)) : '0';
    input.style.setProperty('--fill', (input.value / 10) + '%');
    cur.textContent = fmtTime(dragging ? (input.value / 1000) * d : p);
    tot.textContent = fmtTime(d);
  };
  return { el: h('div', { class: 'scrubber' }, cur, input, tot), update };
}

function volumePopover(anchor) {
  const v = Math.round(state.now.volume ?? 80);
  const range = h('input', { type: 'range', min: '0', max: '130', value: String(v), 'aria-label': 'Volume', class: 'scrub' });
  const label = h('span', { class: 'time' }, v + '%');
  const fill = () => range.style.setProperty('--fill', (range.value / 1.3) + '%');
  fill();
  range.addEventListener('input', () => { label.textContent = range.value + '%'; fill(); });
  range.addEventListener('change', () => act(() => api.volume(Number(range.value), true)));
  popover(anchor, h('div', { class: 'menu volume-pop', role: 'dialog', 'aria-label': 'Volume' },
    icon('volume_down'), range, label));
}

function extras({ links = true } = {}) {
  const repeat = iconButton('repeat', 'Repeat: off', () => {
    const m = REPEAT_NEXT[state.now.repeat || 'off'];
    patchNow({ repeat: m });
    act(() => api.repeat(m));
  });
  const shuffle = iconButton('shuffle', 'Shuffle queue', () => act(() => api.control('shuffle'), 'Queue shuffled'));
  const vol = iconButton('volume_up', 'Volume', (e) => volumePopover(e.currentTarget));
  const lyrics = h('a', { class: 'icon-btn', href: link('/lyrics'), 'aria-label': 'Lyrics', title: 'Lyrics' }, icon('lyrics'));
  const queue = h('a', { class: 'icon-btn', href: link('/queue'), 'aria-label': 'Queue', title: 'Queue' }, icon('queue_music'));
  const update = () => {
    const m = state.now.repeat || 'off';
    repeat.firstChild.textContent = REPEAT_ICON[m];
    repeat.setAttribute('aria-label', 'Repeat: ' + m);
    repeat.title = 'Repeat: ' + m;
    repeat.classList.toggle('on', m !== 'off');
  };
  return { el: h('div', { class: 'extras' }, links ? [lyrics, queue] : null, vol, repeat, shuffle), update };
}

function info(onOpen) {
  const cover = h('button', { type: 'button', class: 'pill-art', 'aria-label': 'Open player', onclick: onOpen });
  const title = h('span', { class: 'pill-title' });
  const sub = h('a', { class: 'pill-sub' });
  const update = () => {
    const t = state.now.track || {};
    const idle = !state.now.running || state.now.idle;
    cover.querySelector('.art')?.remove();
    cover.append(art(idle ? '' : t.thumb, t.title || '', 'round'));
    title.replaceChildren(bidi(idle ? 'Nothing playing' : (t.title || state.now.media_title || '…')));
    sub.replaceChildren(bidi(idle ? (state.connected ? 'Pick something to play' : 'Starting the music player…') : (t.artist || '')));
    if (t.artist_id && !idle) sub.href = link('/artist/' + encodeURIComponent(t.artist_id)); else sub.removeAttribute('href');
  };
  return { el: h('div', { class: 'pill-info' }, cover, h('div', { class: 'pill-text' }, title, sub)), update, cover };
}

// mountPlayer: openHook may claim the "open player" action (the side panel does on wide screens).
export function mountPlayer(pillHost, fullHost, openHook) {
  const open = () => openHook?.() || openFull(fullHost);
  const i = info(open);
  const c = controls();
  const s = scrubber();
  const x = extras();
  const ring = h('span', { class: 'ring', 'aria-hidden': 'true' });
  i.cover.append(ring);
  pillHost.replaceChildren(i.el, h('div', { class: 'pill-center' }, c.el, s.el), x.el);

  const sync = () => {
    const n = state.now;
    const idle = !n.running || n.idle;
    pillHost.classList.toggle('idle', idle);
    document.body.classList.toggle('paused', idle || !!n.paused);
    // tint the page glow by what's playing
    if (!idle && n.track?.title) document.documentElement.style.setProperty('--glow', `hsl(${hue(n.track.album || n.track.title)} 55% 50% / 0.2)`);
    syncPlay(c.playBtn, idle, n.paused);
    i.update();
    x.update();
  };
  on('now', sync);
  on('track', sync);
  on('connection', sync);
  sync();

  const tick = () => {
    s.update();
    const d = duration();
    ring.style.setProperty('--p', d ? (position() / d) * 100 + '%' : '0%');
    requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
  mountFull(fullHost);
}

// ---- now playing: big art, title, scrubber, transport (full-screen player and side panel)

export function nowPlaying(opts = {}) {
  const cover = h('div', { class: 'full-art' });
  const title = h('h2', { class: 'full-title' });
  const sub = h('a', { class: 'full-sub' });
  const c = controls(true);
  const s = scrubber();
  const x = extras(opts);
  const el = h('div', { class: 'np' }, cover, h('div', { class: 'full-meta' }, title, sub), s.el, c.el, x.el);
  let shown;
  const sync = () => {
    const n = state.now, t = n.track || {};
    const idle = !n.running || n.idle;
    const key = idle ? '' : `${t.thumb}|${t.title}`;
    if (key !== shown) { shown = key; cover.replaceChildren(art(idle ? '' : t.thumb, t.title || '', 'sunny')); }
    cover.classList.toggle('paused', idle || !!n.paused);
    title.replaceChildren(bidi(idle ? 'Nothing playing' : t.title || n.media_title || ''));
    sub.replaceChildren(bidi(idle ? '' : t.artist || ''));
    if (t.artist_id && !idle) sub.href = link('/artist/' + encodeURIComponent(t.artist_id)); else sub.removeAttribute('href');
    syncPlay(c.playBtn, idle, n.paused);
    x.update();
  };
  on('now', sync);
  on('connection', sync);
  sync();
  const tick = () => { if (el.offsetParent) s.update(); requestAnimationFrame(tick); };
  requestAnimationFrame(tick);
  return el;
}

function mountFull(host) {
  const close = iconButton('expand_more', 'Close player', () => closeFull(host), { class: 'icon-btn close' });
  host.replaceChildren(h('div', { class: 'full-inner' }, close, nowPlaying()));
  addEventListener('hashchange', () => { if (!host.hidden) closeFull(host); });
}

function openFull(host) {
  host.hidden = false;
  document.body.classList.add('full-open');
  host.querySelector('.close')?.focus();
  addEventListener('keydown', escClose);
}

function closeFull(host) {
  host.hidden = true;
  document.body.classList.remove('full-open');
  removeEventListener('keydown', escClose);
}

function escClose(e) {
  if (e.key === 'Escape') closeFull(document.getElementById('full'));
}

