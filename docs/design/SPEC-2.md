# xmarks — change set 2

Read SPEC.md for the original contracts (security rules still apply in full: no network, no innerHTML with data, textContent only, closed shadow roots, no web_accessible_resources, no new permissions).

## 1. Bug: "New category" input shifts the whole left nav ~15px left

Root cause (already diagnosed): `.nav-edit` row is 52px tall (6px padding + 40px input) vs 48px for `.nav-main` rows (12px padding + 24px line). On short windows that tips `.left-inner` (`height:100vh; overflow-y:auto`) into overflow, a classic (space-taking) scrollbar appears on macOS with "show scrollbars: always" / mouse attached, and all rows shift left by the scrollbar width.

Fix both halves:
- `.left-inner`: hide the scrollbar but keep it scrollable, like X's own sidebar: `scrollbar-width: none;` plus `.left-inner::-webkit-scrollbar { display: none; }`.
- Make the edit row exactly the same box as a nav row so swapping them never changes layout: `.nav-edit` height 48px total, same horizontal padding (12px), same gap (20px), same 26px icon; the input must fit inside 24px of content height + its own padding — e.g. `.nav-edit { padding: 6px 12px; height: 48px; box-sizing: border-box }`, `.nav-edit input { height: 36px; font-size: 20px; line-height: 24px; padding: 0 8px; margin-left: -9px }` (the -9px = 8px padding + 1px border so the typed text starts exactly where the "New category" label text started). Input border radius 4px, accent border — keep.
- Same treatment for the rename input (it reuses .nav-edit — verify).
- Acceptance: swapping "New category" ↔ input changes no other element's bounding box (x, y, width) by even 1px, at a viewport of 1400x560 (where the nav nearly fills the height) in a browser with classic scrollbars.

## 2. Feature: "xmarks" item in X's left sidebar

Goal: one click from anywhere on X to the library, looking 100% native.

### Placement & look — clone X's own nav item
- Find X's primary nav: `nav[role="navigation"][aria-label]` inside `header[role="banner"]` (fallback: first `header[role="banner"] nav`).
- Template = the Bookmarks link inside it: `a[href="/i/bookmarks"]`. If absent (X sometimes moves Bookmarks into "More"), template = `a[data-testid="AppTabBar_Profile_Link"]`, and if that's absent too, any `a[role="link"]` in the nav that contains both an `svg` and a text span. If none: render nothing (do not invent a floating button).
- `template.cloneNode(true)` → our item. Cloning copies X's class names, so theme colours, hover, focus ring and X's responsive icon-only collapse all come for free. Then sanitise the clone:
  - remove every `id`, `data-testid`, `aria-*` except set our own `aria-label="xmarks"`; remove `href` (a `chrome-extension://` URL can't be opened from a page anyway) and set `role="link"`, `tabindex="0"`.
  - replace the icon: inside the clone's `svg`, remove all children and append ONE path built with `createElementNS` using the same bookmark glyph as the library wordmark (copy the path `d` constant from library.js). Keep the svg's existing classes/attrs (viewBox 0 0 24 24 — set it explicitly).
  - replace the label: find the deepest element whose textContent equals the template's visible label (e.g. "Bookmarks") and set `textContent = 'xmarks'`. If X ever renders the label with a count badge or extra node, leave those removed.
  - remove any "active" styling X applied if the template was the current page (bold label): if the template's label span has computed `font-weight` ≥ 700 because you're on /i/bookmarks, set the clone's label `style.fontWeight = '400'`. (Cheap and good enough.)
- Insert directly after the template's top-level nav child (Bookmarks → right under Bookmarks; Profile → right under Profile).

### Behaviour
- click / Enter / Space on it → `preventDefault()`, `stopPropagation()`, `chrome.runtime.sendMessage({type:'open-library'})`. Use a capture-phase listener on the item itself. If the context is invalidated (extension reloaded), show the existing "Reload this page" toast.
- Middle-click / ctrl/cmd-click: same as click (we can't link to chrome-extension:// from the page).

### Staying alive in X's React app
- X re-renders and swaps the nav (route changes, resizes, theme changes). Use ONE `MutationObserver` on `document.body` (`childList: true, subtree: true`), coalesced to at most one check per animation frame. Each check is O(1)-ish: if our item `isConnected` and its previous sibling is still the current template's top-level child → do nothing; otherwise remove the stale item (if any) and rebuild from a fresh clone (theme may have changed classes).
- Also rebuild on `matchMedia('(prefers-color-scheme: dark)')` change and when X's body background changes — easiest: in the same check, compare `getComputedStyle(document.body).backgroundColor` to the last value and rebuild if it differs.
- The observer must disconnect and the item be removed when the setting is turned off (below).

### Setting: let privacy-max users turn it off
- New boolean `settings.showSidebarButton`, default `true`. Add to `sanitizeSettings` and `setSettings` in store.js (same pattern as `loadMedia`).
- Library right-hand "Settings & data" box: new toggle row "Show xmarks in X's sidebar", helper text: "Adds a link under Bookmarks on x.com. X's page can see that it's there."
- content.js listens to `chrome.storage.onChanged` for `settings` and mounts/unmounts live, no reload needed.

### Privacy note for README.md
Add one line under Privacy: the sidebar link is a persistent element in X's page, so X's scripts can detect it; turn it off in settings if that matters to you. The category picker remains transient.

## Out of scope
Floating buttons, keyboard shortcut changes, anything else. No tests.
