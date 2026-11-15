import { h, iconButton, art, bidi, fmtTime } from '../dom.js';
import { api, act } from '../api.js';
import { trackList, tonal, cookieFab, menu } from '../ui.js';
import { link, go } from '../router.js';

export default async function album({ id }, params) {
  const { album: al, downloaded } = await api.album(id, params.has('fresh'));
  const total = al.tracks.reduce((n, t) => n + (t.duration || 0), 0);
  const offline = al.tracks.filter((t) => downloaded[t.video_id]).length;
  const meta = [al.kind, al.year, `${al.tracks.length} track${al.tracks.length === 1 ? '' : 's'}`, al.length || (total ? fmtTime(total) : '')]
    .filter(Boolean).join(' • ');

  const more = iconButton('more_horiz', 'More', (e) => menu(e.currentTarget, [
    { icon: 'playlist_play', label: 'Play next', run: () => act(() => api.play({ album_id: id }, 'next'), 'Playing next') },
    { icon: 'queue_music', label: 'Add to queue', run: () => act(() => api.play({ album_id: id }, 'append'), 'Added to queue') },
    offline ? { icon: 'delete', label: 'Remove downloads', run: () => act(() => api.removeDownloads(al.tracks.map((t) => t.video_id)), (r) => `Removed ${r.removed} files`) } : null,
    { icon: 'refresh', label: 'Refresh from YouTube Music', run: () => go(`/album/${encodeURIComponent(id)}?fresh=1`) },
  ]));

  return h('div', { class: 'page' },
    h('header', { class: 'hero album-hero' },
      art(al.thumb, al.title, 'squircle hero-art'),
      h('div', { class: 'hero-text' },
        h('div', { class: 'kicker' }, meta),
        h('h1', { class: 'display hero-title' }, bidi(al.title)),
        al.artist_id
          ? h('a', { class: 'hero-artist', href: link('/artist/' + encodeURIComponent(al.artist_id)) }, bidi(al.artist))
          : h('span', { class: 'hero-artist' }, bidi(al.artist || '')),
        offline ? h('div', { class: 'kicker offline-note' }, `${offline} of ${al.tracks.length} downloaded`) : null,
        h('div', { class: 'hero-actions' },
          cookieFab('Play album', () => act(() => api.play({ album_id: id }), `Playing ${al.title}`)),
          tonal('shuffle', 'Shuffle', () => act(() => api.play({ album_id: id }, 'replace', true), 'Shuffling')),
          tonal(offline === al.tracks.length ? 'download_done' : 'download', offline === al.tracks.length ? 'Downloaded' : 'Download',
            () => act(() => api.download({ album_id: id }), 'Download started')),
          more))),
    trackList(al.tracks, {
      downloaded, showArt: false, showArtist: false,
      playFrom: (i) => api.play({ album_id: id, track: i }),
    }));
}
