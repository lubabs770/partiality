import { h, icon, iconButton, bidi, empty, section } from '../dom.js';
import { api, act, plain } from '../api.js';
import { live, state } from '../state.js';

const mb = (b) => (b / 1e6).toFixed(1) + ' MB';

export default async function downloads() {
  const active = h('div');
  const list = h('div');

  const drawActive = () => {
    const evs = [...state.jobs.values()];
    active.replaceChildren(evs.length ? section('Downloading', `${evs.filter((e) => e.done).length} of ${evs[0].total} done`,
      h('div', { class: 'rows' }, evs.map((e) => h('div', { class: 'row dl' + (e.error ? ' failed' : '') },
        h('span', { class: 'row-icon' }, icon(e.error ? 'error' : e.done ? 'download_done' : 'downloading')),
        h('span', { class: 'row-text' },
          h('span', { class: 'row-title' }, bidi(e.song.title)),
          h('span', { class: 'row-meta' }, plain(e.error) || (e.skipped ? 'already downloaded' : e.done ? 'done' : `${Math.round(e.percent)}%`))),
        h('progress', { max: '100', value: String(e.done ? 100 : e.percent), 'aria-label': 'Progress' }))))) : '');
  };

  const load = async () => {
    const { dir, tracks } = await api.downloads();
    if (!tracks.length) {
      list.replaceChildren(empty('download', 'Nothing downloaded yet. Use Download on an album or artist.'), h('p', { class: 'row-meta center' }, dir));
      return;
    }
    const groups = new Map();
    for (const t of tracks) {
      const k = `${t.artist || 'Unknown'} · ${t.album || '—'}`;
      if (!groups.has(k)) groups.set(k, []);
      groups.get(k).push(t);
    }
    const total = tracks.reduce((n, t) => n + t.size, 0);
    list.replaceChildren(
      h('p', { class: 'row-meta' }, `${tracks.length} tracks · ${mb(total)} · ${dir}`),
      ...[...groups].map(([name, ts]) => section(name, `${ts.length} track${ts.length === 1 ? '' : 's'} · ${mb(ts.reduce((n, t) => n + t.size, 0))}`,
        iconButton('delete', `Remove ${name}`, async () => {
          if (await act(() => api.removeDownloads(ts.map((t) => t.video_id)), (r) => `Removed ${r.removed} files`)) load();
        }, { class: 'icon-btn head-action' }),
        h('div', { class: 'rows' }, ts.map((t) => h('div', { class: 'row' },
          h('span', { class: 'row-icon' }, icon('music_note')),
          h('span', { class: 'row-text' }, h('span', { class: 'row-title' }, bidi(t.title))),
          h('span', { class: 'row-meta' }, mb(t.size)),
          iconButton('close', `Remove ${t.title}`, async () => {
            if (await act(() => api.removeDownloads([t.video_id]))) load();
          })))))));
  };

  const page = h('div', { class: 'page' }, h('h1', { class: 'display' }, 'Downloads'), active, list);
  drawActive();
  await load();
  live(page, 'download', drawActive);
  live(page, 'download_done', () => { load(); });
  return page;
}

