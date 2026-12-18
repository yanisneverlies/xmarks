'use strict';
// Shared data layer. Classic script; defines globalThis.XM_STORE.
// Works in the content script, the service worker and the library page.
(function (root) {
  const SAFE_HOSTS = new Set([
    'x.com',
    'twitter.com',
    'mobile.twitter.com',
    'pbs.twimg.com',
    'abs.twimg.com',
    'video.twimg.com',
  ]);
  const LIMITS = {
    text: 10000,
    name: 200,
    url: 2000,
    tagName: 40,
    media: 20,
    tagIds: 200,
    importBytes: 50 * 1024 * 1024,
    importTags: 10000,
    importBookmarks: 500000,
  };
  const ID_RE = /^[A-Za-z0-9_-]{1,64}$/;
  const TWEET_ID_RE = /^\d{1,25}$/;
  const BM_PREFIX = 'bm:';
  const RUN_ID_RE = /^[A-Za-z0-9-]{1,64}$/;
  const RUN_STATUSES = ['running', 'done', 'stopped', 'stalled', 'error', 'undone'];
  const MAX_RUNS = 20;
  const THEMES = ['light', 'dim', 'dark'];
  const DEFAULT_TAGS = ['memes', 'design references', 'articles', 'study'];

  // ---------- sanitising ----------
  function str(v, max) {
    if (typeof v === 'string') return v.slice(0, max);
    if (typeof v === 'number' || typeof v === 'boolean') return String(v).slice(0, max);
    return '';
  }

  function isSafeUrl(u) {
    if (typeof u !== 'string' || u.length === 0 || u.length > LIMITS.url) return false;
    let p;
    try {
      p = new URL(u);
    } catch (_) {
      return false;
    }
    return (
      p.protocol === 'https:' &&
      SAFE_HOSTS.has(p.hostname) &&
      p.username === '' &&
      p.password === '' &&
      p.port === ''
    );
  }

  function safeUrl(u) {
    return isSafeUrl(u) ? u : '';
  }

  function cleanName(v) {
    return str(v, 1000).replace(/\s+/g, ' ').trim().slice(0, LIMITS.tagName).trim();
  }

  function cleanIdList(arr) {
    if (!Array.isArray(arr)) return [];
    const out = [];
    const seen = new Set();
    for (const v of arr) {
      if (typeof v !== 'string' || !ID_RE.test(v) || seen.has(v)) continue;
      seen.add(v);
      out.push(v);
      if (out.length >= LIMITS.tagIds) break;
    }
    return out;
  }

  function sanitizeTag(raw) {
    if (!raw || typeof raw !== 'object') return null;
    const id = typeof raw.id === 'string' && ID_RE.test(raw.id) ? raw.id : '';
    const name = cleanName(raw.name);
    if (!id || !name) return null;
    const createdAt = Number.isFinite(raw.createdAt) && raw.createdAt > 0 ? raw.createdAt : Date.now();
    return { id, name, createdAt };
  }

  function sanitizeMedia(arr) {
    if (!Array.isArray(arr)) return [];
    const out = [];
    const seen = new Set();
    for (const m of arr) {
      if (out.length >= LIMITS.media) break;
      if (!m || typeof m !== 'object') continue;
      const kind = m.kind === 'video' ? 'video' : m.kind === 'image' ? 'image' : '';
      const url = safeUrl(m.url);
      if (!kind || !url || seen.has(url)) continue;
      seen.add(url);
      out.push({ kind, url });
    }
    return out;
  }

  function sanitizeQuoted(q) {
    if (!q || typeof q !== 'object' || Array.isArray(q)) return null;
    const authorHandle = str(q.authorHandle, LIMITS.name);
    const text = str(q.text, LIMITS.text);
    if (!authorHandle && !text) return null;
    return { authorHandle, text };
  }

  function sanitizeBookmark(raw) {
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
    const id = str(raw.id, 30);
    if (!TWEET_ID_RE.test(id)) return null;
    let postedAt = null;
    if (typeof raw.postedAt === 'string') {
      const t = Date.parse(raw.postedAt);
      if (Number.isFinite(t)) postedAt = new Date(t).toISOString();
    }
    return {
      id,
      url: safeUrl(raw.url),
      authorName: str(raw.authorName, LIMITS.name),
      authorHandle: str(raw.authorHandle, LIMITS.name),
      avatarUrl: safeUrl(raw.avatarUrl),
      text: str(raw.text, LIMITS.text),
      media: sanitizeMedia(raw.media),
      quoted: sanitizeQuoted(raw.quoted),
      postedAt,
      savedAt: Number.isFinite(raw.savedAt) && raw.savedAt > 0 ? raw.savedAt : Date.now(),
      tagIds: cleanIdList(raw.tagIds),
      source: raw.source === 'x-sync' ? 'x-sync' : 'click',
      importRunId: typeof raw.importRunId === 'string' && RUN_ID_RE.test(raw.importRunId) ? raw.importRunId : null,
    };
  }

  function cnt(v) {
    return Number.isFinite(v) && v >= 0 ? Math.min(Math.floor(v), 1e9) : 0;
  }
  function ts(v) {
    return Number.isFinite(v) && v > 0 ? v : null;
  }

  function sanitizeRun(raw) {
    if (!raw || typeof raw !== 'object') return null;
    if (typeof raw.id !== 'string' || !RUN_ID_RE.test(raw.id)) return null;
    return {
      id: raw.id,
      startedAt: ts(raw.startedAt) || Date.now(),
      finishedAt: ts(raw.finishedAt),
      mode: raw.mode === 'full' ? 'full' : 'incremental',
      scanned: cnt(raw.scanned),
      added: cnt(raw.added),
      removedFromX: cnt(raw.removedFromX),
      leftOnX: cnt(raw.leftOnX),
      status: RUN_STATUSES.includes(raw.status) ? raw.status : 'error',
    };
  }

  // runs[] is ordered NEWEST FIRST, capped at MAX_RUNS.
  function sanitizeSyncState(raw) {
    const r = raw && typeof raw === 'object' ? raw : {};
    const runs = Array.isArray(r.runs) ? r.runs.map(sanitizeRun).filter(Boolean) : [];
    runs.sort((a, b) => b.startedAt - a.startedAt);
    return {
      fullImportDone: r.fullImportDone === true,
      lastRunAt: ts(r.lastRunAt),
      runs: runs.slice(0, MAX_RUNS),
    };
  }

  function sanitizeSettings(raw) {
    const r = raw && typeof raw === 'object' ? raw : {};
    return {
      loadMedia: typeof r.loadMedia === 'boolean' ? r.loadMedia : true,
      showSidebarButton: typeof r.showSidebarButton === 'boolean' ? r.showSidebarButton : true,
      xmarksOnly: typeof r.xmarksOnly === 'boolean' ? r.xmarksOnly : false,
      syncBanner: typeof r.syncBanner === 'boolean' ? r.syncBanner : true,
      syncRemoveFromX: typeof r.syncRemoveFromX === 'boolean' ? r.syncRemoveFromX : false,
      sortAutoAdvance: typeof r.sortAutoAdvance === 'boolean' ? r.sortAutoAdvance : true,
      theme: THEMES.includes(r.theme) ? r.theme : null, // manual choice; null = follow X
      xTheme: THEMES.includes(r.xTheme) ? r.xTheme : null, // last theme seen on X
    };
  }

  // ---------- storage plumbing ----------
  const area = () => chrome.storage.local;

  // Serialise read-modify-write operations originating from this JS context.
  let chain = Promise.resolve();
  function serial(fn) {
    const p = chain.then(fn);
    chain = p.catch(() => {});
    return p;
  }

  function uuid() {
    return crypto.randomUUID();
  }

  async function rawTags() {
    const { tags } = await area().get('tags');
    if (!Array.isArray(tags)) return null;
    return tags.map(sanitizeTag).filter(Boolean);
  }

  // ---------- public API ----------
  function ensureDefaults() {
    return serial(async () => {
      const got = await area().get(['tags', 'settings']);
      const patch = {};
      let tags = null;
      if (!Array.isArray(got.tags)) {
        const now = Date.now();
        tags = DEFAULT_TAGS.map((name, i) => ({ id: uuid(), name, createdAt: now + i }));
        patch.tags = tags;
      }
      if (!got.settings || typeof got.settings !== 'object') {
        patch.settings = sanitizeSettings(null);
      }
      if (Object.keys(patch).length) await area().set(patch);
      return tags || (await rawTags()) || [];
    });
  }

  async function getTags() {
    const tags = await rawTags();
    if (tags === null) return ensureDefaults();
    return tags;
  }

  function createTag(name) {
    return serial(async () => {
      const n = cleanName(name);
      if (!n) return null;
      const tags = (await rawTags()) || [];
      const lower = n.toLowerCase();
      const existing = tags.find((t) => t.name.toLowerCase() === lower);
      if (existing) return existing;
      const tag = { id: uuid(), name: n, createdAt: Date.now() };
      tags.push(tag);
      await area().set({ tags });
      return tag;
    });
  }

  function renameTag(id, name) {
    return serial(async () => {
      const n = cleanName(name);
      if (!n || typeof id !== 'string') return null;
      const tags = (await rawTags()) || [];
      const lower = n.toLowerCase();
      if (tags.some((t) => t.id !== id && t.name.toLowerCase() === lower)) return null;
      const tag = tags.find((t) => t.id === id);
      if (!tag) return null;
      tag.name = n;
      await area().set({ tags });
      return tag;
    });
  }

  function deleteTag(id) {
    return serial(async () => {
      if (typeof id !== 'string') return;
      const tags = ((await rawTags()) || []).filter((t) => t.id !== id);
      await area().set({ tags });
      const all = await area().get(null);
      const updates = {};
      for (const key of Object.keys(all)) {
        if (!key.startsWith(BM_PREFIX)) continue;
        const bm = sanitizeBookmark(all[key]);
        if (bm && bm.tagIds.includes(id)) {
          bm.tagIds = bm.tagIds.filter((x) => x !== id);
          updates[key] = bm;
        }
      }
      if (Object.keys(updates).length) await area().set(updates);
    });
  }

  async function getBookmark(id) {
    if (typeof id !== 'string' || !TWEET_ID_RE.test(id)) return null;
    const got = await area().get(BM_PREFIX + id);
    return sanitizeBookmark(got[BM_PREFIX + id]);
  }

  function putBookmark(bm) {
    const clean = sanitizeBookmark(bm);
    if (!clean) return Promise.reject(new Error('Invalid bookmark'));
    return area()
      .set({ [BM_PREFIX + clean.id]: clean })
      .then(() => clean);
  }

  function setBookmarkTags(id, tagIds) {
    return serial(async () => {
      const bm = await getBookmark(id);
      if (!bm) return null;
      bm.tagIds = cleanIdList(tagIds);
      await area().set({ [BM_PREFIX + bm.id]: bm });
      return bm;
    });
  }

  async function deleteBookmark(id) {
    if (typeof id !== 'string' || !TWEET_ID_RE.test(id)) return;
    await area().remove(BM_PREFIX + id);
  }

  async function listBookmarks() {
    const all = await area().get(null);
    const out = [];
    for (const key of Object.keys(all)) {
      if (!key.startsWith(BM_PREFIX)) continue;
      const bm = sanitizeBookmark(all[key]);
      if (bm) out.push(bm);
    }
    out.sort((a, b) => b.savedAt - a.savedAt);
    return out;
  }

  async function getSettings() {
    const { settings } = await area().get('settings');
    return sanitizeSettings(settings);
  }

  function setSettings(patch) {
    return serial(async () => {
      const { settings } = await area().get('settings');
      const cur = sanitizeSettings(settings);
      const p = patch && typeof patch === 'object' ? patch : {};
      if ('loadMedia' in p && typeof p.loadMedia === 'boolean') cur.loadMedia = p.loadMedia;
      if ('showSidebarButton' in p && typeof p.showSidebarButton === 'boolean') cur.showSidebarButton = p.showSidebarButton;
      if ('xmarksOnly' in p && typeof p.xmarksOnly === 'boolean') cur.xmarksOnly = p.xmarksOnly;
      if ('syncBanner' in p && typeof p.syncBanner === 'boolean') cur.syncBanner = p.syncBanner;
      if ('syncRemoveFromX' in p && typeof p.syncRemoveFromX === 'boolean') cur.syncRemoveFromX = p.syncRemoveFromX;
      if ('sortAutoAdvance' in p && typeof p.sortAutoAdvance === 'boolean') cur.sortAutoAdvance = p.sortAutoAdvance;
      if ('theme' in p && (p.theme === null || THEMES.includes(p.theme))) cur.theme = p.theme;
      if ('xTheme' in p && THEMES.includes(p.xTheme)) cur.xTheme = p.xTheme;
      await area().set({ settings: cur });
      return cur;
    });
  }

  // ---------- sync (import from X's Bookmarks page) ----------
  function validIds(ids) {
    const out = [];
    if (!Array.isArray(ids)) return out;
    const seen = new Set();
    for (const id of ids) {
      if (typeof id !== 'string' || !TWEET_ID_RE.test(id) || seen.has(id)) continue;
      seen.add(id);
      out.push(id);
    }
    return out;
  }

  // Which of these tweet ids already exist as bookmarks. One storage.get.
  async function hasBookmarks(ids) {
    const list = validIds(ids);
    const found = new Set();
    if (!list.length) return found;
    const keys = list.map((id) => BM_PREFIX + id);
    const got = await area().get(keys);
    for (const id of list) {
      if (got[BM_PREFIX + id] && typeof got[BM_PREFIX + id] === 'object') found.add(id);
    }
    return found;
  }

  // Insert-only: never overwrites an existing bookmark. One storage.set for all new ones.
  function addSyncedBookmarks(records, runId) {
    return serial(async () => {
      if (typeof runId !== 'string' || !RUN_ID_RE.test(runId)) throw new Error('Invalid run id');
      const clean = [];
      const seen = new Set();
      for (const raw of Array.isArray(records) ? records : []) {
        const bm = sanitizeBookmark(raw);
        if (!bm || seen.has(bm.id)) continue;
        seen.add(bm.id);
        bm.tagIds = [];
        bm.source = 'x-sync';
        bm.importRunId = runId;
        clean.push(bm);
      }
      if (!clean.length) return { added: [] };
      const existing = await hasBookmarks(clean.map((b) => b.id));
      const writes = {};
      const added = [];
      for (const bm of clean) {
        if (existing.has(bm.id)) continue;
        writes[BM_PREFIX + bm.id] = bm;
        added.push(bm.id);
      }
      if (added.length) await area().set(writes);
      return { added };
    });
  }

  async function getSyncState() {
    const { syncState } = await area().get('syncState');
    return sanitizeSyncState(syncState);
  }

  // patch: { fullImportDone?, lastRunAt?, run?: { id, ...fields of one run to merge } }
  // (a `runs` array is NOT accepted; use startRun/finishRun or the `run` merge).
  function updateSyncState(patch) {
    return serial(() => updateSyncStateLocked(patch));
  }

  async function updateSyncStateLocked(patch) {
    const { syncState } = await area().get('syncState');
    const cur = sanitizeSyncState(syncState);
    const p = patch && typeof patch === 'object' ? patch : {};
    if (typeof p.fullImportDone === 'boolean') cur.fullImportDone = p.fullImportDone;
    if (p.lastRunAt === null || ts(p.lastRunAt)) cur.lastRunAt = ts(p.lastRunAt);
    if (p.run && typeof p.run === 'object' && typeof p.run.id === 'string') {
      const r = cur.runs.find((x) => x.id === p.run.id);
      if (r) {
        const q = p.run;
        if ('scanned' in q) r.scanned = cnt(q.scanned);
        if ('added' in q) r.added = cnt(q.added);
        if ('removedFromX' in q) r.removedFromX = cnt(q.removedFromX);
        if ('finishedAt' in q) r.finishedAt = ts(q.finishedAt);
        if (RUN_STATUSES.includes(q.status)) r.status = q.status;
      }
    }
    await area().set({ syncState: cur });
    return cur;
  }

  function startRun(mode) {
    return serial(async () => {
      const id = uuid();
      const now = Date.now();
      const { syncState } = await area().get('syncState');
      const cur = sanitizeSyncState(syncState);
      cur.runs.unshift({
        id,
        startedAt: now,
        finishedAt: null,
        mode: mode === 'full' ? 'full' : 'incremental',
        scanned: 0,
        added: 0,
        removedFromX: 0,
        leftOnX: 0,
        status: 'running',
      });
      cur.runs = cur.runs.slice(0, MAX_RUNS);
      cur.lastRunAt = now;
      await area().set({ syncState: cur });
      return id;
    });
  }

  // stats: { status?, scanned?, added?, removedFromX? }; status defaults to 'done'.
  function finishRun(runId, stats) {
    return serial(async () => {
      const { syncState } = await area().get('syncState');
      const cur = sanitizeSyncState(syncState);
      const r = cur.runs.find((x) => x.id === runId);
      if (!r) return cur;
      const s = stats && typeof stats === 'object' ? stats : {};
      r.status = RUN_STATUSES.includes(s.status) && s.status !== 'running' ? s.status : 'done';
      if ('scanned' in s) r.scanned = cnt(s.scanned);
      if ('added' in s) r.added = cnt(s.added);
      if ('removedFromX' in s) r.removedFromX = cnt(s.removedFromX);
      if ('leftOnX' in s) r.leftOnX = cnt(s.leftOnX);
      r.finishedAt = Date.now();
      cur.lastRunAt = r.finishedAt;
      if (r.status === 'done' && r.mode === 'full') cur.fullImportDone = true;
      await area().set({ syncState: cur });
      return cur;
    });
  }

  // Deletes the run's posts that are still unsorted; sorted ones are kept.
  function undoImportRun(runId) {
    return serial(async () => {
      if (typeof runId !== 'string' || !RUN_ID_RE.test(runId)) return { removed: 0, keptSorted: 0 };
      const all = await area().get(null);
      const doomed = [];
      let keptSorted = 0;
      for (const key of Object.keys(all)) {
        if (!key.startsWith(BM_PREFIX)) continue;
        const v = all[key];
        if (!v || typeof v !== 'object' || v.importRunId !== runId) continue;
        if (Array.isArray(v.tagIds) && v.tagIds.length > 0) keptSorted++;
        else doomed.push(key);
      }
      if (doomed.length) await area().remove(doomed);
      const st = all.syncState && typeof all.syncState === 'object' ? sanitizeSyncState(all.syncState) : null;
      if (st) {
        const r = st.runs.find((x) => x.id === runId);
        if (r) {
          r.status = 'undone';
          await area().set({ syncState: st });
        }
      }
      return { removed: doomed.length, keptSorted };
    });
  }

  async function countBookmarks() {
    const all = await area().get(null);
    let total = 0;
    let unsorted = 0;
    for (const key of Object.keys(all)) {
      if (!key.startsWith(BM_PREFIX)) continue;
      const v = all[key];
      if (!v || typeof v !== 'object') continue;
      total++;
      if (!Array.isArray(v.tagIds) || v.tagIds.length === 0) unsorted++;
    }
    return { total, unsorted };
  }

  async function exportAll() {
    const [tags, bookmarks] = await Promise.all([getTags(), listBookmarks()]);
    return {
      format: 'xmarks',
      version: 1,
      exportedAt: new Date().toISOString(),
      tags,
      bookmarks,
    };
  }

  // Merge import. Throws Error with a user-presentable message on invalid input.
  function importAll(obj) {
    return serial(async () => {
      if (!obj || typeof obj !== 'object' || Array.isArray(obj)) throw new Error('Not an xmarks export.');
      if (obj.format !== 'xmarks') throw new Error('Not an xmarks export.');
      if (obj.version !== 1) throw new Error('Unsupported export version.');
      if (!Array.isArray(obj.tags) || !Array.isArray(obj.bookmarks)) throw new Error('Malformed export.');
      if (obj.tags.length > LIMITS.importTags || obj.bookmarks.length > LIMITS.importBookmarks) {
        throw new Error('Export is too large.');
      }

      // Tags: union by case-insensitive name.
      const tags = (await rawTags()) || [];
      const byName = new Map(tags.map((t) => [t.name.toLowerCase(), t]));
      const usedIds = new Set(tags.map((t) => t.id));
      const idMap = new Map(); // imported id -> local id
      let tagsAdded = 0;
      for (const rt of obj.tags) {
        if (!rt || typeof rt !== 'object') continue;
        const name = cleanName(rt.name);
        if (!name || typeof rt.id !== 'string' || rt.id.length > 200) continue;
        const lower = name.toLowerCase();
        let local = byName.get(lower);
        if (!local) {
          const wanted = ID_RE.test(rt.id) && !usedIds.has(rt.id) ? rt.id : uuid();
          const createdAt = Number.isFinite(rt.createdAt) && rt.createdAt > 0 ? rt.createdAt : Date.now();
          local = { id: wanted, name, createdAt };
          tags.push(local);
          byName.set(lower, local);
          usedIds.add(wanted);
          tagsAdded++;
        }
        idMap.set(rt.id, local.id);
      }

      // Bookmarks: union by id, union tagIds.
      const all = await area().get(null);
      const writes = {};
      let bookmarksAdded = 0;
      let bookmarksMerged = 0;
      let skipped = 0;
      for (const rb of obj.bookmarks) {
        const bm = sanitizeBookmark(rb);
        if (!bm) {
          skipped++;
          continue;
        }
        const mapped = [];
        if (Array.isArray(rb.tagIds)) {
          for (const t of rb.tagIds) {
            const lid = typeof t === 'string' ? idMap.get(t) : undefined;
            if (lid && !mapped.includes(lid)) mapped.push(lid);
          }
        }
        bm.tagIds = mapped.slice(0, LIMITS.tagIds);
        const key = BM_PREFIX + bm.id;
        const prior = writes[key] || sanitizeBookmark(all[key]);
        if (prior) {
          const union = cleanIdList(prior.tagIds.concat(bm.tagIds));
          prior.tagIds = union;
          writes[key] = prior;
          bookmarksMerged++;
        } else {
          writes[key] = bm;
          bookmarksAdded++;
        }
      }

      await area().set({ tags });
      const keys = Object.keys(writes);
      for (let i = 0; i < keys.length; i += 500) {
        const batch = {};
        for (const k of keys.slice(i, i + 500)) batch[k] = writes[k];
        await area().set(batch);
      }
      return { tagsAdded, bookmarksAdded, bookmarksMerged, skipped };
    });
  }

  root.XM_STORE = Object.freeze({
    LIMITS,
    isSafeUrl,
    ensureDefaults,
    getTags,
    createTag,
    renameTag,
    deleteTag,
    getBookmark,
    putBookmark,
    setBookmarkTags,
    deleteBookmark,
    listBookmarks,
    getSettings,
    setSettings,
    exportAll,
    importAll,
    hasBookmarks,
    addSyncedBookmarks,
    getSyncState,
    updateSyncState,
    startRun,
    finishRun,
    undoImportRun,
    countBookmarks,
  });
})(globalThis);
