# xmarks 0.2 — Sync from X's Bookmarks page

Read SPEC.md, SPEC-2.md, SPEC-3.md first. All security rules still apply in full: no network APIs in extension code, no innerHTML/outerHTML/insertAdjacentHTML, textContent only, createElementNS for SVG, closed shadow roots for anything injected into x.com, no new permissions, no web_accessible_resources.

## Problem
Users bookmark all day in X's mobile app; xmarks only sees desktop clicks. Some users have **thousands** of X bookmarks (design for 10,000). We pull them in by reading X's own Bookmarks page (x.com/i/bookmarks) as X renders it. The extension makes no requests; X's page loads its own data while we scroll it.

## Principles (non-negotiable)
1. **Capture ≠ sort ≠ remove.** Sync only copies posts into xmarks as Unsorted. Sorting happens later in the library's Sort mode. Removing from X is a separate opt-in.
2. **Everything we add is undoable.** Every sync is an import run with an id, and "Undo import" deletes exactly that run's posts. Removing from X is the only irreversible action, so it is off by default, capped, and clearly labelled.
3. **Feature can be switched off** by `settings.syncBanner` (default true). Off = zero sync UI on x.com, behaviour identical to 0.1.
4. **Built for 10k posts.** Batched writes, bounded memory, coalesced re-renders, resumable.

## Data model (store.js; content-agent owns this file)

Bookmark record gains two optional fields. Whitelist them in `sanitizeBookmark`, and carry them through `importAll`/`exportAll`:
- `source: 'click' | 'x-sync'`, default `'click'`.
- `importRunId: string | null`, default `null`. Validate with `/^[A-Za-z0-9-]{1,64}$/`.

New key `syncState`, sanitised like settings:
```
{ fullImportDone: boolean,            // false until one run reached the end of X's list
  lastRunAt: number|null,
  runs: Array<{ id, startedAt, finishedAt|null, mode:'full'|'incremental',
                scanned, added, removedFromX, status:'running'|'done'|'stopped'|'stalled'|'error' }> }  // keep newest 20
```
New settings (add to sanitizeSettings/setSettings like the other booleans):
- `syncBanner: true`
- `syncRemoveFromX: false`
- `sortAutoAdvance: true` (used by the library's Sort mode; the library agent reads/writes it via setSettings)

New store API (exact names; the library agent codes against these):
- `hasBookmarks(ids: string[]) -> Promise<Set<string>>`: one `storage.get` of the `bm:` keys and returns which exist.
- `addSyncedBookmarks(records: object[], runId: string) -> Promise<{ added: string[] }>`: sanitises each record and **skips ids that already exist**, so it never overwrites tags of a known post. Sets `source:'x-sync'` and `importRunId:runId`, `tagIds: []`, and writes all new ones in ONE `storage.set`. Serialised through the existing `serial()` queue.
- `getSyncState()`, `updateSyncState(patch)`.
- `startRun(mode) -> Promise<runId>` (uuid) and `finishRun(runId, stats)`: maintain `runs[]` and `lastRunAt`. `finishRun` with `status:'done'` and `mode:'full'` sets `fullImportDone = true`.
- `undoImportRun(runId) -> Promise<{ removed: number, keptSorted: number }>`: deletes every bookmark whose `importRunId === runId` **and** `tagIds.length === 0`. Posts the user already sorted are kept and counted in `keptSorted`. Use one `storage.get(null)` and one `storage.remove([...])`. Mark the run `status:'undone'` (add that status).
- `countBookmarks() -> Promise<{ total, unsorted }>`: one pass.

## Content side (src/content.js; content-agent)

### Route detection
X is a single-page app. In the existing rAF-coalesced MutationObserver check, also compare `location.pathname`. Mount the sync panel when the path is exactly `/i/bookmarks` and `settings.syncBanner` is true. Unmount on leaving (stop any running scan and flush first).

### Panel UI
A closed shadow host fixed bottom-right (right 20px, bottom 20px), width 340px. X dropdown styling: same theme colours, radius 16px and shadow as the picker. Header "xmarks" plus a small × (hides the panel for this page visit only).

States:
1. **Idle**
   - Title: "Sync bookmarks to xmarks".
   - Line: "Last sync 2h ago · 4,812 in xmarks · 312 unsorted", or "Never synced". Use `countBookmarks`.
   - Checkbox: "Remove from X after saving", bound to `settings.syncRemoveFromX`. Helper text in red-ish secondary: "Can't be undone on X. Max 200 per sync."
   - Primary pill button (accent): "Import all" if `!fullImportDone`, else "Sync new".
2. **Running**
   - "Scanning… 1,240 seen · 1,108 new" plus a thin accent progress line (indeterminate).
   - Secondary text: "Keep this tab visible. ~4 min left", estimated from the rate so far, only when `mode==='full'`.
   - Button "Stop".
3. **Done**
   - "Added 312 posts to xmarks." plus `removedFromX` if > 0.
   - Buttons: "Sort now →" (sends `{type:'open-library', hash:'sort'}`; extend background.js to accept `hash: 'sort'` and open `library.html#sort`) and "Undo" (calls `undoImportRun`, then shows the result: "Removed 312 · kept 0 you'd sorted").
   - If `mode==='full'` and done and `removedFromX === 0`, add an info line: "To empty X's list, use ⋯ → Clear all Bookmarks at the top of this page." We never automate that.
4. **Paused**: when `document.hidden` the scan pauses (timers + X both throttle in background tabs). Text: "Paused, return to this tab to continue". Resume on `visibilitychange`.
5. **Stalled**: "X stopped loading more posts. Progress is saved. Try again in a few minutes." Button "Retry".

### Scanner
- Scope: articles inside `[data-testid="primaryColumn"]` only.
- Each step:
  1. Collect `article[data-testid="tweet"]` there.
  2. Scrape with the existing `scrapeArticle`.
  3. Skip ids already in the run's `seen` Set (X virtualises the list; the same article can reappear).
  4. Push new ones to a pending buffer with `orderIndex` = running counter. Set `savedAt = run.startedAt - orderIndex` so the library preserves X's newest-first order.
- Flush when the buffer has ≥ 25 records, and at stop/end:
  1. `hasBookmarks(ids)` → split into known / unknown.
  2. `addSyncedBookmarks(unknown, runId)`.
  3. Update counters.
  - Memory: the buffer is cleared after flush, and only the `seen` Set (ids) persists for the run.
- Scrolling: scroll the last collected article into view (`block:'end'`), then wait for either new article ids to appear (MutationObserver) or a timeout. Minimum gap between steps 900ms + random 0–400ms jitter. Never faster.
- Incremental stop (`fullImportDone === true`): stop with `done` after **25 consecutive already-known** posts in X's order. Robust to a few reorderings.
- Full mode: continue past known posts (fast: no writes) until the end of the list.
- End / stall detection: 8 consecutive steps with no new ids:
  - if `scrollY + innerHeight >= document.body.scrollHeight - 50` and no `[role="progressbar"]` is visible in the primary column, the list has ended → `done`;
  - otherwise → `stalled`.
- On every flush: `updateSyncState` with the run's live counters, so a closed tab loses at most one buffer of < 25 posts.
- Robustness: wrap each step in try/catch. 3 consecutive step errors → status `error` with a short message. Never throw out of the scanner.

### Remove from X (opt-in)
- Only when `settings.syncRemoveFromX` is true at run start.
- Queue only posts that were **newly added this run AND confirmed written**: after `addSyncedBookmarks` resolves, `hasBookmarks` re-check of those ids.
- One removal per 1500ms + jitter 0–500ms:
  1. Find the article whose status link id matches.
  2. If it's still in the DOM, `.click()` its `[data-testid="removeBookmark"]` button. Our own listener ignores untrusted events, so this doesn't trigger xmarks' remove logic.
  3. If the article was virtualised away, skip it (count `skippedRemoval`).
- Hard cap 200 removals per run. When hit, stop removing (keep scanning) and show "Removal limit reached (200). Use ⋯ → Clear all Bookmarks for the rest once everything is synced."
- Never remove anything in a run whose status ends `error`.

## Library side (library.js / library.css; library-agent; must NOT edit store.js, content.js, library.html)

### Sort mode (the core of handling thousands)
Route `#sort`. It replaces the center column with a focused triage view; Esc or a "Done" button returns to the previous filter.
- Queue snapshot on entry: ids of unsorted posts (`tagIds.length === 0`), newest first. Snapshotting means tagging doesn't reshuffle the queue mid-session.
- Header: "Sort" (20px bold) plus "12 of 312" plus a thin accent progress bar.
- Body: the current post rendered with the existing list-card renderer (reuse; don't duplicate), at the same 600px width.
- Below it, a tag bar: the user's categories as pills with number hints 1–9 (first 9 tags) and a "Search or create" input (same behaviour as the picker: type to filter, Enter to create and assign).
- Keys:
  - `1–9` toggle tags on the current post (autosave via `setBookmarkTags`); a pressed pill shows selected state.
  - `Enter` / `→` / `j` = next.
  - `←` / `k` = previous.
  - `s` = skip (next without tagging).
  - `x` = remove from xmarks (undo toast).
  - `o` = open on X in a new tab.
  - `Esc` = exit.
  - Keys are ignored while the input has focus, except Enter/Esc.
- Auto-advance: setting `settings.sortAutoAdvance` (default **true**, added to store.js by the content agent): after a digit toggles a tag ON, advance after 250ms. A small "Auto-advance" toggle in the Sort header writes it via `XM.setSettings`.
- Finishing the queue: empty state "All sorted." with a button back to All.
- Prefetch: create (not attach) `Image` objects for the next 2 posts' media when `loadMedia` is on.
- Entry points:
  - a "Sort (N)" pill button in the header when the current filter is Unsorted or All and N > 0;
  - the `#sort` deep link;
  - a small count badge on the "Unsorted" nav item (already shows count; keep).

### Sync section in the settings box
A new runtime-built row group (same pattern as the toggles), titled "Sync from X":
- Status line: "Last sync 2h ago · 4,812 imported", or "Never". From `getSyncState` + `countBookmarks`.
- Button "Open X Bookmarks": `chrome.tabs.create({ url: 'https://x.com/i/bookmarks' })` (no permission needed).
- Toggle "Show sync panel on X's Bookmarks page" → `settings.syncBanner`.
- "Undo last import" (only if the newest run with `added > 0` isn't `undone`): `confirm()` text "Remove N posts imported on <date>? Posts you've already sorted are kept." Then `undoImportRun`, and show the result in a toast.

### Performance at 10k
- `chrome.storage.onChanged`: if the only changed key is `syncState`, update the sync status row only. Otherwise coalesce full refreshes to at most one per 1000ms (trailing).
- Precompute a lowercase search haystack per bookmark once per data load (Map by id). Search filters over that.
- Nav counts in a single pass over the list.
- Rendering stays chunked (existing IntersectionObserver sentinel).

## Manifest / docs (Claude handles; agents don't touch)
Version 0.2.0. README section on Sync, and a note: when testing an unpacked dev build, disable the store-installed xmarks first, or both will inject into x.com.

## Out of scope
Background/automatic sync, the X API, automating "Clear all Bookmarks", tests.
