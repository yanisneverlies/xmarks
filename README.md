# xmarks

Tagged bookmarks for X (Twitter). Click X's bookmark button and a native-looking menu lets you file the post under one or more categories. Then search, filter and sort everything in a local library page.

No servers, no accounts, no analytics. Everything lives in `chrome.storage.local`, and xmarks makes no network requests of its own.

![xmarks library, dark theme](store-assets/screenshot-1-library-dark.png)

> **Status: demo / personal project.** xmarks reads X's web page as X renders it. It does not use an API. When X changes its markup, parts of xmarks (the picker, the sidebar link, sync from X's Bookmarks page) can stop working until the selectors are updated. See [When X changes its page](#when-x-changes-its-page).

## Features

- **Category picker on bookmark.** Bookmark a post and pick categories with the mouse or `1`-`9`. Type to filter or create a category.
- **Library.** Search across text, authors and quoted posts. Filter by category or "Unsorted". List view or grid view. Light, dim and dark themes.
- **Save to xmarks only.** Optionally intercept X's bookmark button so nothing is bookmarked on X at all.
- **Sync from X.** Import bookmarks you made on your phone by letting xmarks scroll X's Bookmarks page, then triage them in Sort mode.
- **Export / import JSON.** Your data, in a plain file.
- **Minimal permissions.** `storage` and `unlimitedStorage` only. No host permissions, no `tabs`, no `web_accessible_resources`.

## Install (load unpacked)

xmarks has no dependencies and no build step. The repository root is the extension.

**Chrome, Edge, Brave, Arc (Chromium)**

1. Clone or download this repository.
2. Open `chrome://extensions` (Edge: `edge://extensions`) and turn on **Developer mode**.
3. Click **Load unpacked** and select the repository folder (the one containing `manifest.json`).
4. Open x.com and bookmark a post. Open the library with the toolbar icon or `Alt+Shift+B`.

**Firefox (140+)**

1. Open `about:debugging#/runtime/this-firefox`.
2. Click **Load Temporary Add-on** and pick `manifest.json`.
3. Temporary add-ons are removed when Firefox restarts.

After editing the code, click the reload icon on the extension card and refresh x.com.

### Running a dev build next to the store version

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

See [PRIVACY.md](PRIVACY.md) for the full privacy policy.

## When X changes its page

xmarks depends on X's DOM: `data-testid` attributes such as `tweet`, `bookmark`, `removeBookmark`, `tweetText` and `User-Name`, the sidebar's `nav` structure, and the URL of the Bookmarks page. X changes these without notice. Typical symptoms:

- The picker doesn't open when you bookmark, or saved posts are missing text or author.
- The "xmarks" sidebar link disappears.
- The sync panel doesn't appear on X's Bookmarks page.

Your saved library is unaffected; it lives in extension storage and doesn't depend on X. Selectors live in `src/content.js`. If you find a break, please open an issue with what you saw and, if you can, the relevant chunk of X's HTML (remove anything personal first).

## Project layout

```
manifest.json        MV3 manifest (Chrome, Edge, Firefox)
src/store.js         data layer over chrome.storage.local, shared by every context
src/content.js       runs on x.com: picker, sidebar link, sync panel
src/background.js    service worker: opens the library
library.html/.css/.js  the library page
icons/               extension icons
scripts/package.sh   builds dist/xmarks-<version>.zip for store upload
docs/design/         the specs each version was built from (SPEC.md first)
docs/privacy.html    hosted privacy policy
store-assets/        store screenshots and promo images (mock data)
versions/0.1.0-submitted/  the exact 0.1.0 store submission, for rollback testing
```

## Packaging

```sh
bash scripts/package.sh
```

This writes `dist/xmarks-<version>.zip` with only the files the extension needs. `dist/` is gitignored. Set `XMARKS_KEY=/path/to/key.pem` to also build a signed `.crx`; never commit the key.

## Contributing

Issues and pull requests are welcome. Read [CONTRIBUTING.md](CONTRIBUTING.md) first: the security rules there are the reason the extension can claim no network access, so PRs that break them won't be merged.

## License

[MIT](LICENSE). xmarks is an independent project and is not affiliated with or endorsed by X Corp.
