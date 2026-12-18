# xmarks — tagged bookmarks for X (Chrome MV3 extension)

Zero dependencies, zero build step, plain JS. Everything stays in `chrome.storage.local`. The extension makes NO network requests of its own.

## Files
```
manifest.json
src/store.js        shared data layer (classic script, defines globalThis.XM_STORE)
src/content.js      runs on x.com / twitter.com
src/background.js   service worker: action click -> open library tab
library.html / library.css / library.js
icons/16.png 32.png 48.png 128.png   (generate with Python PIL: black rounded square, white bookmark glyph)
README.md           short: install (Load unpacked), usage, privacy model
```

## manifest.json (hard requirements)
- `manifest_version: 3`, name "xmarks", version "0.1.0".
- `permissions`: `["storage", "unlimitedStorage"]` ONLY. No `tabs`, no `host_permissions`, no `activeTab`, no `scripting`.
- `content_scripts`: matches `https://x.com/*`, `https://twitter.com/*`; js `["src/store.js","src/content.js"]`; `run_at: document_idle`. No CSS file (styles live inside a shadow root).
- NO `web_accessible_resources` (prevents sites fingerprinting the extension by probing its resources).
- `background.service_worker: src/background.js`.
- `action` with default_title "Open xmarks library", icons.
- `commands`: `_execute_action` suggested key `Alt+Shift+B`.
- `content_security_policy.extension_pages`:
  `"script-src 'self'; object-src 'none'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'; connect-src 'none'; img-src 'self' data: https://pbs.twimg.com https://abs.twimg.com; media-src 'none'; font-src 'self'; style-src 'self'"`
  (If Chrome rejects any directive at load, drop only that directive.)

## background.js
- `chrome.action.onClicked` -> `chrome.tabs.create({ url: chrome.runtime.getURL('library.html') })`. If a library tab is already open we can't see it without `tabs` permission — just open a new one; fine.
- `chrome.runtime.onMessage`: handle `{type:'open-library', tag?}` from content script the same way (append `#tag=<id>`).
- `chrome.runtime.onInstalled` (reason install): call `XM_STORE.ensureDefaults()` — import store via `importScripts('store.js')` (service worker is classic, not module).

## Data model (store.js)
Keys in chrome.storage.local:
- `tags`: `Array<{ id: string, name: string, createdAt: number }>` — defaults seeded once: `memes`, `design references`, `articles`, `study`. id = `crypto.randomUUID()`.
- `bm:<tweetId>`: one key per bookmark (avoids read-modify-write races between tabs):
  ```
  { id, url, authorName, authorHandle, avatarUrl, text, media: [{kind:'image'|'video', url}],
    quoted: { authorHandle, text } | null, postedAt: ISO string|null, savedAt: number, tagIds: string[] }
  ```
- `settings`: `{ loadMedia: true, theme: 'light'|'dim'|'dark'|null }` (theme is mirrored from X by content script).

API (all async, Promise-based):
`ensureDefaults()`, `getTags()`, `createTag(name)` (trim, collapse spaces, max 40 chars, case-insensitive dedupe -> return existing), `renameTag(id,name)`, `deleteTag(id)` (also strips id from every bookmark), `getBookmark(id)`, `putBookmark(bm)`, `setBookmarkTags(id, tagIds)`, `deleteBookmark(id)`, `listBookmarks()` (sorted savedAt desc), `getSettings()`, `setSettings(patch)`, `exportAll()` -> plain object `{format:'xmarks', version:1, exportedAt, tags, bookmarks}`, `importAll(obj)` -> MERGE (union tags by name, bookmarks by id, union tagIds), with strict validation (see Security).
Sanitize every string field on write: coerce to string, cap length (text 10k, names 200, urls 2k). URLs must pass `isSafeUrl`: `https:` only and hostname in {x.com, twitter.com, mobile.twitter.com, pbs.twimg.com, abs.twimg.com, video.twimg.com}; else drop the field.

## content.js — behaviour
1. **Capture bookmark clicks.** One `click` listener on `document`, capture phase. Target = `e.target.closest('[data-testid="bookmark"],[data-testid="removeBookmark"]')`. Do NOT preventDefault — X's own bookmark still happens.
   - `bookmark` (adding): scrape the enclosing `article[data-testid="tweet"]`, `putBookmark` (preserve existing tagIds if already stored), then open the picker anchored to the button.
   - `removeBookmark`: delete from store, show a small toast "Removed from xmarks" with an Undo button (Undo re-puts the old record; it does not re-bookmark on X).
   - Also handle X's "b" keyboard shortcut? NO — out of scope.
2. **Scrape** (all defensive; missing pieces become null/empty, never throw):
   - Tweet URL/id: the `a[href*="/status/"]` that contains a `time` element; id = digits after `/status/`. `postedAt` = that time's `datetime`. If none (rare), bail with a toast "Couldn't read this post".
   - Author: inside `[data-testid="User-Name"]` — display name = first span text; handle = the text starting with `@`.
   - avatarUrl: first `img[src*="pbs.twimg.com/profile_images"]` in the article.
   - text: `[data-testid="tweetText"]` innerText (first one that is NOT inside a quoted tweet). Quoted tweet: a nested `div[role="link"]` containing a second tweetText -> `{authorHandle, text}`.
   - media: `img[src*="pbs.twimg.com/media"]` -> normalize url to `name=small` (keep format param). Videos: `video[poster]` -> `{kind:'video', url: poster}`. Dedupe.
3. **Picker UI** — closed shadow root on a single host element `<div>` appended to `document.documentElement` only while open, removed on close (no persistent DOM footprint). Matches X's menu styling:
   - Width 300px, border-radius 16px, theme colours mirrored from X (detect via `getComputedStyle(document.body).backgroundColor`: `rgb(255, 255, 255)`=light, `rgb(21, 32, 43)`=dim, `rgb(0, 0, 0)`=dark). Shadow like X menus: light `rgba(101,119,134,0.2) 0 0 15px, rgba(101,119,134,0.15) 0 0 3px 1px`; dark/dim `rgba(255,255,255,0.2) 0 0 15px, rgba(255,255,255,0.15) 0 0 3px 1px`. Accent `rgb(29,155,240)`. Font stack: `TwitterChirp, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif` (Chirp is already loaded by the page; we load nothing).
   - Colours: light bg #fff text #0f1419 secondary #536471 border #eff3f4 hover rgba(15,20,25,0.1); dim bg #15202b text #f7f9f9 secondary #8b98a5 border #38444d hover rgba(247,249,249,0.1); dark bg #000 text #e7e9ea secondary #71767b border #2f3336 hover rgba(231,233,234,0.1).
   - Positioned below the button (flip above if no room), fixed position, z-index 2147483647. Fade/scale-in 120ms.
   - Content: header "Add to category" (15px bold) + small "Library ↗" link button (sends `open-library` message). Input "Search or create" (autofocus). List of tags as rows: number hint 1–9 at left, name, check mark at right when selected (accent colour). Rows filtered by input. If input text doesn't match an existing tag exactly: row `Create "…"`.
   - Interaction: click row toggles tag (multi-select allowed). Keys: digits 1–9 toggle the nth visible tag (only when input is empty), ArrowUp/Down move highlight, Enter on highlight toggles / creates, Enter with nothing highlighted = save & close, Esc / click outside / "Done" pill button = save & close. Autosave on every toggle (write through immediately) so closing is never lossy.
   - On close show toast at bottom-center like X's toast (accent bg, white text, 15px, radius 4px): "Saved to memes, study" or "Saved to xmarks (unsorted)".
   - All text inserted via `textContent` — never innerHTML with data.
4. **Theme mirroring**: on load and on picker open, `setSettings({theme})` if changed.
5. Must not touch page globals, page localStorage, or `window.postMessage`. No `fetch`, no `XMLHttpRequest`, no `eval`, no dynamic script injection.

## Library page (library.html) — "X-like"
Layout mirrors X's three-column web layout, theme from `settings.theme` (fallback: `prefers-color-scheme`), with a manual theme toggle in the settings panel (light/dim/dark, stored).
- **Left column (275px)**: wordmark "xmarks" (bold 23px), then nav items styled like X's sidebar (20px, pill hover, bold when active, count to the right in secondary colour): "All", "Unsorted", then each tag. "+ New category" item at bottom of list. Each tag item has a hover "⋯" that opens rename / delete (confirm()).
- **Center column (600px, border-left/right like X)**: sticky header with blurred background (X style: `backdrop-filter: blur(12px)`, semi-transparent bg) showing current filter name (20px bold) + count; below it a search input styled like X's search pill (rounded 9999px, bg #eff3f4 / #202327 dark / #273340 dim). Search matches text, author name, handle, quoted text (case-insensitive, all words must match). View toggle: List | Grid.
  - **List view**: tweet cards like X timeline: 40px round avatar, name bold + @handle · date (secondary), text (15px, line-height 20px, pre-wrap, linkify NOTHING — plain text), media grid (radius 16px, border, 1–4 images in X's 2x2 layout, max-height 510px, object-fit cover; video posters get a ▶ badge), quoted tweet in a bordered box. Below: tag chips (accent-tinted pills); action row: "Edit tags" (opens the same picker-style popover, page-native version), "Open on X ↗" (`<a target="_blank" rel="noopener noreferrer">`), "Remove" (icon button, red on hover, Undo toast).
  - **Grid view**: CSS columns masonry (3 columns), media-first cards (text-only posts show the text truncated to 6 lines), click opens on X.
  - Empty states in X style (31px bold title + secondary subtitle).
  - Render in chunks of 50 with an IntersectionObserver sentinel (thousands of bookmarks must stay snappy).
- **Right column (350px)**: "Settings & data" box (rounded 16px, bg like X's "What's happening" box): toggle "Load images from X's CDN" (explain: images load from pbs.twimg.com; off = text-only, zero requests), theme selector, "Export JSON" (Blob + `<a download>`), "Import JSON" (file input, merge, show result count), and a short "Privacy" paragraph: "Stored only in this browser. No servers, no analytics, no network requests from xmarks."
- Collapse right column under 1100px, left column to icons-only under 800px.
- Images: `<img referrerpolicy="no-referrer" loading="lazy" decoding="async">`; only rendered if `settings.loadMedia` and `isSafeUrl`. If off, show a neutral placeholder block "Image (previews off)".
- Live updates: `chrome.storage.onChanged` -> re-render (debounced 100ms).
- Deep link: `#tag=<id>` / `#unsorted` selects filter on load; filter changes update the hash.
- No inline scripts or inline styles in HTML (CSP). Set styles via classes or `el.style.x =` from JS (allowed, CSSOM is not blocked by style-src).
- System font stack only (no webfonts).

## Security requirements (non-negotiable — the reviewer will check each)
1. No network calls in any extension code (grep must find zero `fetch(`, `XMLHttpRequest`, `WebSocket`, `sendBeacon`, `EventSource`).
2. No `innerHTML`/`outerHTML`/`insertAdjacentHTML`/`document.write` with any data. (Static SVG icon strings are OK only if they are compile-time constants — prefer `createElementNS`.)
3. No `eval`, `new Function`, string `setTimeout`.
4. Every href/src from stored data goes through `isSafeUrl` at render time too (defence in depth: imported JSON is untrusted).
5. Import: reject if `format !== 'xmarks'`, if JSON > 50MB, if not arrays/objects of the expected shape; every record re-sanitised through the same write path. Unknown fields dropped.
6. `rel="noopener noreferrer"` on every external link.
7. Content script never exposes data to the page: closed shadow root, no custom events, no attributes on the host other than a random-free plain `<div>`.

## Out of scope (do not build)
Sync, accounts, X API, keyboard shortcut "b", bulk import of existing X bookmarks, tests.
