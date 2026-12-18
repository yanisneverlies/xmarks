# Contributing to xmarks

Thanks for looking. xmarks is small on purpose: plain JavaScript, no dependencies, no build step. Please keep it that way.

## Setup

1. Fork and clone the repo.
2. Load the folder unpacked (see [README](README.md#install-load-unpacked)).
3. Edit, then hit reload on the extension card in `chrome://extensions` and refresh x.com.

If you also have the store version installed, turn it off while testing so you don't get two pickers.

## Ground rules (non-negotiable)

These keep the privacy claims in the README true. A PR that breaks one won't be merged.

1. **No network.** No `fetch`, `XMLHttpRequest`, `WebSocket`, `sendBeacon`, remote scripts or remote fonts in extension code. The CSP sets `connect-src 'none'`; don't loosen it.
2. **No new permissions.** `storage` and `unlimitedStorage` only. No `host_permissions`, `tabs`, `scripting`, `activeTab` or `web_accessible_resources`.
3. **No HTML from data.** Never use `innerHTML`, `outerHTML`, `insertAdjacentHTML` or `document.write` with anything derived from a page, storage or an import. Use `textContent`, and `createElementNS` for SVG.
4. **Closed shadow roots** for anything injected into x.com, removed when not in use where possible.
5. **Sanitize on write.** Every record goes through `store.js` sanitizers. Links must stay restricted to https X/Twitter hosts.
6. **Imports are untrusted.** Validate and re-sanitize every field.

The full contracts are in [docs/design/SPEC.md](docs/design/SPEC.md) and the later SPEC files.

## Fixing breakage from X's markup changes

Most bugs will be "X changed its page". When fixing one:

- Prefer `data-testid` and ARIA attributes over class names; X's class names are generated and change often.
- Keep a fallback for the old selector when it costs little, since X rolls changes out gradually.
- Scrape defensively: a missing piece should become `null`, never throw.
- Say in the PR which X page and layout you tested on, and the date.

## Pull requests

- One change per PR, with a short description of what and why.
- Test by hand on x.com in at least one Chromium browser: bookmark, un-bookmark (with Undo), the library, and sync if you touched it. There is no automated test suite yet.
- Match the existing code style (2-space indent, single quotes, semicolons).
- Bump `manifest.json`'s `version` only when cutting a release.

## Reporting bugs

Open an issue with your browser and version, what you did, what you expected, and what happened. For security problems, see [SECURITY.md](SECURITY.md) instead.
