# partiality

A web UI for [gooseneck](https://github.com/lubabs770/gooseneck), in Material 3
Expressive: shape-morphing controls, Material Symbols, and dark / AMOLED / light
themes.

It's a **remote**: music plays on the machine running gooseneck, through the
same player the TUI and `goose` CLI control. Open it on your laptop or your
phone and they all stay in sync.

<img width="5119" height="2594" alt="image" src="https://github.com/user-attachments/assets/086c6784-50fa-47fc-993c-935091772806" />


## Run it

```sh
git clone https://github.com/lubabs770/partiality ~/code/partiality
goose serve --ui ~/code/partiality --open              # this machine only
goose serve --ui ~/code/partiality --tailscale         # + your tailnet (phone)
```

`goose serve` listens on `127.0.0.1:7777` by default. `--tailscale` adds this
machine's tailnet IP and MagicDNS name. There is no login: your tailnet decides
who can reach it. It never listens on `0.0.0.0`.

## What's in it

| Page | What it does |
|---|---|
| Home | quick picks, listen again, favorite artists, tag shortcuts |
| Library | all ~1650 artists, by tag or catalog, grid or list |
| Artist | top songs, albums, singles, related; play, shuffle, radio, download, add to catalog |
| Album | tracklist with offline marks; play from any track, queue, download |
| Queue | jump, remove, shuffle, clear; radio status |
| History | plays and the local listening log |
| Stats | totals and top artists / tracks / albums by period |
| Downloads | live progress, remove |
| Lyrics | synced lyrics from LRCLIB, tap a line to seek |
| Settings | theme, starting volume, scrobbling switches, catalogs |

Keyboard: `/` focuses search, `Esc` closes menus and the full-screen player.

## How it's built

Plain HTML, CSS and ES modules, no build step and no dependencies. Fonts and
icons come from Google Fonts.

- `js/api.js`: client for gooseneck's JSON API
- `js/state.js`: live player state from `/api/events` (server-sent events)
- `js/shapes.js`: M3 Expressive shapes as equal-point polygons, so
  `clip-path` can morph between any two
- `js/views/*.js`: one module per page
- `css/tokens.css`: M3 color roles for each theme

The API is documented in gooseneck's `player/internal/web/api.go` route table.
Everything goes through it, so anything the UI does, `curl` can do too.
