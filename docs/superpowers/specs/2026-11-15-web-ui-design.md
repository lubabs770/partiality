# partiality — a web UI for gooseneck

## Context

gooseneck has a TUI and a CLI. Sam wants a browser UI on top of it, styled after the
"Metrolist Desktop Home" design canvas, in the **Material 3 Expressive** style: its shape set
(cookie, scallop, pill, morphs), Material Symbols Rounded icons, M3 color roles, plus
dark / AMOLED / light themes, a left nav and a floating now-playing pill. Decisions so far:

- **Remote control**: the browser drives the existing mpv daemon, and audio plays on the host.
- **Full TUI parity**: every page the TUI has.
- **Reach**: localhost by default; `--tailscale` adds the tailnet IP. There is no login: tailnet ACLs are the auth.
- **Two repos**:
  - **gooseneck** gets the API (`goose serve`). It is the only code that can reach `internal/library`.
  - **partiality** (new, public, `lubabs770/partiality`) is the UI only: static files with no build step.

A durable copy of this spec goes to `docs/superpowers/specs/2026-11-15-web-ui-design.md` in partiality after approval.

## Architecture

```
browser ──HTTP/JSON──▶ goose serve (gooseneck: internal/web) ──▶ internal/library ──▶ mpv / SQLite / YTM
   ▲    ◀──SSE /api/events── one goroutine polls Lib.Now + Queue every 1s, pushes on change
   └── static UI files (partiality) served by the same process: `goose serve --ui <dir>`
```

Same origin for UI and API, so there is no CORS and the Origin guard stays strict.

### gooseneck side (`player/`)

- New package `internal/web`, built on stdlib `net/http` (Go 1.22+ `ServeMux` method+path patterns).
- New command `goose serve` in `internal/cli/web.go`, registered in `root.go`. Flags:
  - `--addr` (default `127.0.0.1:7777`)
  - `--tailscale`
  - `--ui <dir>` (serve partiality's files at `/`; without it the process is API only)
  - `--open`
- One long-lived `*library.Lib` shared by all handlers.
- The LLM.md rule still holds: handlers call only `library` / `catalog` / `store` / `scrobble`. Logic the web needs that lives only in `internal/cli` gets moved into `library`, not copied. Known candidates:
  - play-target resolution (`cli/play.go`)
  - `top` and `history`
  - download list/rm resolution
  - catalog update
  - config get/set wrappers

### partiality side (`~/code/partiality`)

- Plain static site: `index.html`, `css/` (tokens, shapes, components), `js/` (ES modules: `api.js`, `events.js`, `router.js`, `views/*.js`), and `icons/` (if any are self-hosted).
- No Node and no bundler. Material Symbols Rounded and Roboto Flex come from Google Fonts.
- M3 Expressive shapes are SVG `clip-path` paths in `css/shapes.css`:
  - cookie: the play-all FAB
  - scallop: artist avatars on hover
  - pill/stadium: buttons and the now-playing pill
  - morph: play/pause transitions via `clip-path` animation
- Theme tokens come straight from the canvas's `dark`/`amoled`/`light` maps, written as M3 role variables (`--md-sys-color-*`).
- README: run `goose serve --ui ~/code/partiality --tailscale`.

## API (gooseneck, one route per existing CLI action)

| Route | Backed by |
|---|---|
| `GET /api/home` | `DB.RecentArtists`, `DB.TopArtists`, `DB.History` → Quick picks / Listen again / Favorite artists |
| `GET /api/search?q=&tag=&catalog=` | `Cat.Search`, `Cat.Subset`, `catalog.FindTag` |
| `GET /api/tags`, `GET /api/catalogs` | `catalog.TagKeys`, `Cat.Names` |
| `GET /api/artist/{id}?fresh=` | `Lib.Artist` (+ `IsDownloaded` marks) |
| `GET /api/album/{browseId}?fresh=` | `Lib.Album` |
| `GET /api/now`, `GET /api/queue` | `Lib.Now`, `Lib.Queue` |
| `GET /api/lyrics?fresh=` | `Lib.Lyrics` for the current track |
| `GET /api/history`, `/api/scrobbles?range=`, `/api/scrobbles/top/{kind}`, `/api/scrobbles/stats` | `DB.History`, `Lib.LocalScrobbles()` Recent/Top/Totals |
| `GET /api/downloads` | `DB.Downloads` |
| `POST /api/play` `{artistId, albumId?, track?, songs?, mode: replace\|append\|next, shuffle, top}` | resolution moved from `cli/play.go` → `Lib.Play` |
| `POST /api/control/{pause\|resume\|toggle\|next\|prev\|stop\|shuffle}` | `Player.*` |
| `POST /api/seek {sec, absolute}`, `/api/volume {v, absolute}`, `/api/repeat {mode}` | `Player.Seek/Volume/Repeat` |
| `POST /api/queue/{jump\|rm}/{n}`, `/api/queue/clear` | `Player.Jump/Remove/Clear` |
| `POST /api/radio {artistId}` / `DELETE /api/radio` | `Lib.StartRadio` / `StopRadio` |
| `POST /api/download {artistId, albumId?, videoIds?}` / `DELETE /api/download/{videoId}` | `Lib.Download` (progress over SSE) / `RemoveDownloads` |
| `POST /api/catalog/{name}/artist`, `DELETE …/artist/{id}`, `POST /api/catalog/update` | `catalog.AddTo/RemoveFrom`, update logic moved from `cli/catalogs.go` |
| `GET/POST /api/config` (whitelisted keys only) | `config` get/set |
| `GET /art?u=<url>` | `internal/art` disk cache, fetch on a miss; only `ytimg`/`googleusercontent` hosts |

SSE `/api/events` event types:
- `now`: status + track + position, sent every 1s while playing; the client interpolates between ticks
- `queue`
- `radio`
- `download`: progress / finished
- `error`

## Pages (TUI parity, Metrolist look in M3 Expressive)

1. **Home**: search pill and tag chips (catalog tags in place of the canvas's moods). Sections:
   - Quick picks: recent tracks; a click plays from that track
   - Listen again: recent albums
   - Your favorite artists: top artists
2. **Library**: all artists in grid or list view, tag chips, catalog switcher.
3. **Artist**: header + bio, and tabs for Albums / Singles & EPs / Top songs / Related. Actions: Play, Shuffle, Radio, Download, Add to catalog.
4. **Album**: tracklist with offline markers. Per-track menu: play next, add to queue, download.
5. **Queue**: current track + upcoming. Jump / remove / clear, and radio status.
6. **History**: a Plays tab and a Listens tab (the scrobble log).
7. **Stats**: scrobble totals and top artists/tracks/albums for today, week, month, year and all time.
8. **Downloads**: list, remove, and live progress of running jobs.
9. **Lyrics**: full page with the synced line highlighted and auto-scrolled. Also shown in the expanded player.
10. **Settings**:
    - theme: dark / AMOLED / light, saved in `localStorage`
    - catalogs list
    - scrobble on/off
    - default volume
    - Scrobble *login* stays CLI-only, because it handles secrets and Last.fm's browser flow.

**Now-playing pill**
- Art with a progress ring, plus title and artist.
- Controls: prev / play-pause (shape-morphing) / next.
- Scrubber: click to seek.
- Buttons: lyrics, queue, volume popover, repeat, shuffle.

**Phone width**
- The nav becomes a bottom bar.
- The pill becomes a compact bar that expands to a full-screen player.

**Dropped from the canvas** (no gooseneck equivalent)
- the "Recognize music" mic
- the Account avatar
- the Like heart
- the user playlists section (the sidebar shows catalogs instead)

## Security (gooseneck)

- Listen only on `127.0.0.1` and, with `--tailscale`, on the IP from `tailscale ip -4`. Fail loudly if that IP is absent. Never `0.0.0.0`.
- Middleware:
  - reject requests whose `Host` isn't a bound address or the tailnet MagicDNS name (blocks DNS rebinding)
  - reject non-GET requests whose `Origin` doesn't match `Host` (blocks CSRF from other sites)
- `/art` fetches only from allow-listed image hosts, so it can't be used as an open proxy.
- Config POST accepts only whitelisted keys, and secrets are never returned.
- `--ui` serves files only from inside that directory (`http.FileServer` over `os.DirFS`).

## Error handling

- mpv not running → `/api/now` returns `{running:false}`, not a 500, and the UI shows an idle pill. Play starts mpv the same way the CLI does.
- YTM offline → library already serves the stale cache. A hard failure returns `502 {error}` and shows a toast.
- Every handler returns JSON `{error}` with a sensible status, and the UI shows one toast style.

## Files

**gooseneck** (branch `web-api`):
- `player/internal/web/server.go`: `Serve`, mux, guard middleware, JSON helpers, `--ui` file server
- `player/internal/web/api.go`: handlers
- `player/internal/web/events.go`: SSE hub + poller
- `player/internal/web/server_test.go`: guard + handler tests
- `player/internal/cli/web.go`: the command, plus registration in `root.go`
- `player/internal/library/*`: logic moved out of `cli`
- `README.md`, `LLM.md`: document `goose serve`

**partiality** (new repo):
- `index.html`
- `css/{tokens,shapes,components}.css`
- `js/{app,api,events,router}.js`
- `js/views/{home,library,artist,album,queue,history,stats,downloads,lyrics,settings}.js`
- `README.md`, `docs/superpowers/specs/2026-11-15-web-ui-design.md`

## Build order

1. gooseneck:
   - `internal/web` + guard + now/queue/controls/SSE + `goose serve`
   - browse APIs (search, tags, artist, album, home) + play
2. partiality:
   - shell (tokens, shapes, nav, now-playing pill, router)
   - pages: Home, Library, Artist, Album, Queue
3. gooseneck: remaining APIs (lyrics, history, scrobbles, downloads, radio, catalogs, config).
4. partiality: Lyrics, History, Stats, Downloads, Settings, phone layout.
5. Docs in both repos.

## Git / GitHub

- Both repos are personal, so commits use `lubabs770` with the noreply email.
- Before any `gh` action, check that the active `gh` account is `lubabs770`.
- I create the empty public repo with `gh repo create lubabs770/partiality --public` and set up `~/code/partiality` with `git init` + the remote.
- I stop before every commit and push; Sam does those.

## Verification

- gooseneck:
  - run `go vet ./... && go test ./internal/web/...` locally; it takes seconds and needs no cgo
  - guard tests: foreign Host → 403, cross-Origin POST → 403, same-origin POST → OK
  - handler tests run with `GOOSENECK_HOME=$(mktemp -d)` and a tiny `artists_json` fixture
- End to end:
  - run `GOOSENECK_HOME=… go run . serve --ui ~/code/partiality --open` and drive it with Playwright
  - flow: search → artist → play album, then pause/next/seek from the pill, queue jump, the lyrics page, a theme switch, and a phone viewport (390×844)
- Check that the TUI in another terminal reflects changes made from the web (it's the same mpv daemon).
- The cross-compile check runs in the existing `build-player.yml` once Sam pushes the `web-api` branch.
