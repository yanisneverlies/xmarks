# xmarks — change set 3: "xmarks only" mode (keep X's bookmarks at zero)

Read SPEC.md and SPEC-2.md first; all security rules still apply. No new permissions.

## Design decision (already made — do not change)
Do NOT bookmark on X and then programmatically un-bookmark (two network requests, two X toasts, flicker, races with React re-rendering the button). Instead, when the mode is on, **intercept the click so X never bookmarks at all**: no request reaches X, no X toast, X's bookmark list stays empty, and as a side benefit X never learns what you saved.

## Setting
- `settings.xmarksOnly: boolean`, default `false`. Add to `sanitizeSettings` / `setSettings` in store.js (same pattern as `loadMedia` / `showSidebarButton`).
- Library "Settings & data" box, new toggle row placed FIRST (it's the most behaviour-changing one): **"Save to xmarks only"** — helper text: "X's bookmark button saves here instead. Nothing is bookmarked on X, so X's list stays empty."

## content.js
- Keep a synchronous settings cache: load once on start (`XM.getSettings()`), update on `chrome.storage.onChanged` (reuse the listener SPEC-2 added for `showSidebarButton` if present — one listener, not two).
- Move the click listener from `document` capture to `window` capture (runs before X's React root listeners). Keep `isTrusted` check.
- When the click target is `[data-testid="bookmark"]` (adding) AND `cache.xmarksOnly`:
  - `e.preventDefault(); e.stopImmediatePropagation();` — X's handler must never see it.
  - Run the normal add flow (scrape → putBookmark preserving existing tagIds → open picker).
- When `xmarksOnly` is on and the target is `[data-testid="removeBookmark"]` (a post bookmarked on X before the mode was enabled): do NOT intercept. Let X remove it, and do NOT delete it from xmarks in this mode (the user is clearing X's list, not their library). Instead: if the post isn't in xmarks yet, scrape + save it (unsorted) and toast "Moved to xmarks"; if it is, toast "Removed from X · kept in xmarks". No picker.
- When `xmarksOnly` is off: behaviour unchanged from today.
- If the settings cache hasn't loaded yet when a click arrives (first ~ms after page load), treat as off.

## Picker additions (both modes)
- If the post was already in xmarks before the picker opened, show a "Remove" text button at the left of the footer (red `rgb(244, 33, 46)`, bold 15px, pill hover `rgba(244,33,46,0.1)`). It deletes from xmarks, closes the picker, and shows the existing "Removed from xmarks" toast with Undo. (In xmarks-only mode this is the only in-page way to remove a post, since X's button never toggles to "removeBookmark".)
- In xmarks-only mode the close toast says "Saved to xmarks only · memes" (or "· unsorted").

## README.md
Usage: one bullet describing "Save to xmarks only". Privacy: one line that in this mode X receives no bookmark request at all.

## Known limits (do not build, just list in your report)
X's share-menu "Bookmark" item and the `b` keyboard shortcut are not intercepted; existing X bookmarks are not bulk-migrated.
