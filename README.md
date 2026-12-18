# xmarks

Tagged bookmarks for X. Click X's bookmark button and a native-looking menu lets you file the post under one or more categories. Everything lives in `chrome.storage.local`; xmarks makes no network requests of its own.

## Install

1. Open `chrome://extensions` and enable Developer mode.
2. Click "Load unpacked" and select this folder.

### Testing a dev build next to the store version

Turn off the store-installed xmarks in `chrome://extensions` before loading this folder unpacked. If both are on, both run on x.com and you get two pickers. To roll back to the submitted version, load `versions/0.1.0-submitted/` instead. The dev build and the store version don't share data: each extension ID has its own storage, so testing the dev build can't touch your real library. Move data between them with Export/Import JSON.

## Use

- Bookmark a post on x.com. A picker opens: click rows or press `1`-`9` to toggle categories, type to filter or create one, `Enter` or `Esc` to finish. Every toggle saves immediately.
- Un-bookmarking a post on X removes it from xmarks (with Undo). Undo restores the xmarks record only; it does not re-bookmark on X.
- "Save to xmarks only" (library settings): X's bookmark button saves to xmarks instead and nothing is bookmarked on X, so X's own list stays empty. The picker's "Remove" button deletes a post from xmarks.
- Click the toolbar icon (or `Alt+Shift+B`) to open the library: search, filter by category, list or grid view, export and import JSON.

### Sync from X (bookmarks made on your phone)

- Open x.com/i/bookmarks on desktop (or "Open X Bookmarks" in library settings). A panel bottom-right offers "Import all" the first time, then "Sync new".
- xmarks scrolls X's Bookmarks page and copies posts in as Unsorted. It makes no requests itself; X's page loads its own data. "Sync new" stops after 25 posts in a row it already has.
- Keep the tab visible while it runs (it pauses in background tabs). A first import of 5,000 posts takes roughly 10 minutes. You can stop at any time, and progress is saved.
- Sort them in the library's Sort mode (`#sort`): `1`–`9` toggle a category, `Enter`/`→` next, `←` back, `s` skip, `x` remove, `o` open on X, `Esc` exit.
- Every sync can be undone ("Undo" in the panel or "Undo last import" in settings). Posts you've already sorted are kept.
- "Remove from X after saving" is off by default. When on, it removes newly synced posts from X's list one by one, at most 200 per sync. That part can't be undone on X. For a big first import, use X's own ⋯ → Clear all Bookmarks once everything is in xmarks.
- To switch the feature off entirely, turn off "Show sync panel on X's Bookmarks page".

## Privacy

- Permissions: `storage` and `unlimitedStorage` only. No host permissions, no tabs access.
- Data stays in this browser. No servers, no analytics.
- The library loads preview images from `pbs.twimg.com` only if "Load images from X's CDN" is on (extension CSP allows nothing else).
- The sidebar link ("xmarks" under Bookmarks on x.com) is a persistent element in X's page, so X's scripts can detect it; turn it off in the library settings if that matters to you. The category picker remains transient.
- With "Save to xmarks only" on, X receives no bookmark request at all.
- Imported JSON is untrusted: it is validated and every record re-sanitised, and every link is restricted to https X/Twitter hosts.
