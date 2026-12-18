'use strict';
// Content script for x.com / twitter.com. No network, no page globals, DOM built via textContent only.
(function () {
  const XM = globalThis.XM_STORE;
  if (!XM) return;

  const SVGNS = 'http://www.w3.org/2000/svg';
  const FONT = 'TwitterChirp, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif';

  const PALETTE = {
    light: {
      bg: '#fff', text: '#0f1419', secondary: '#536471', border: '#eff3f4',
      hover: 'rgba(15,20,25,0.1)', search: '#eff3f4',
      shadow: 'rgba(101,119,134,0.2) 0 0 15px, rgba(101,119,134,0.15) 0 0 3px 1px',
    },
    dim: {
      bg: '#15202b', text: '#f7f9f9', secondary: '#8b98a5', border: '#38444d',
      hover: 'rgba(247,249,249,0.1)', search: '#273340',
      shadow: 'rgba(255,255,255,0.2) 0 0 15px, rgba(255,255,255,0.15) 0 0 3px 1px',
    },
    dark: {
      bg: '#000', text: '#e7e9ea', secondary: '#71767b', border: '#2f3336',
      hover: 'rgba(231,233,234,0.1)', search: '#202327',
      shadow: 'rgba(255,255,255,0.2) 0 0 15px, rgba(255,255,255,0.15) 0 0 3px 1px',
    },
  };
  const ACCENT = 'rgb(29, 155, 240)';

  const CSS = `
:host { all: initial; }
* { box-sizing: border-box; }
.root { font: 15px/20px ${FONT}; color: var(--text); }
.backdrop { position: fixed; inset: 0; z-index: 2147483647; }
.menu {
  position: fixed; z-index: 2147483647; width: 300px;
  background: var(--bg); color: var(--text); border-radius: 16px;
  box-shadow: var(--shadow); overflow: hidden;
  animation: xm-in 120ms ease-out; transform-origin: top right;
}
.menu.above { transform-origin: bottom right; }
@keyframes xm-in { from { opacity: 0; transform: scale(0.96); } to { opacity: 1; transform: scale(1); } }
.head { display: flex; align-items: center; justify-content: space-between; padding: 12px 16px 8px; }
.title { font-size: 15px; line-height: 20px; font-weight: 700; }
.lib {
  font: inherit; font-size: 13px; font-weight: 700; color: ${ACCENT};
  background: none; border: 0; border-radius: 9999px; padding: 2px 8px; margin-right: -8px; cursor: pointer;
}
.lib:hover { background: rgba(29,155,240,0.1); }
.searchwrap { padding: 0 12px 8px; }
.input {
  width: 100%; height: 40px; padding: 0 16px; font: inherit; color: var(--text);
  background: var(--search); border: 1px solid transparent; border-radius: 9999px; outline: none;
}
.input::placeholder { color: var(--secondary); }
.input:focus { background: var(--bg); border-color: ${ACCENT}; }
.list { overflow-y: auto; overscroll-behavior: contain; border-top: 1px solid var(--border); }
.row {
  display: flex; align-items: center; gap: 12px; width: 100%; min-height: 44px; padding: 12px 16px;
  font: inherit; font-weight: 700; color: var(--text); text-align: left;
  background: none; border: 0; cursor: pointer;
}
.row:hover, .row.hl { background: var(--hover); }
.hint { flex: none; width: 16px; text-align: center; font-size: 13px; font-weight: 400; color: var(--secondary); }
.name { flex: 1; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.row svg { flex: none; }
.empty { padding: 16px; color: var(--secondary); font-size: 15px; }
.foot { display: flex; justify-content: flex-end; padding: 12px 16px; border-top: 1px solid var(--border); }
.done {
  font: inherit; font-weight: 700; height: 36px; padding: 0 16px; border: 0; border-radius: 9999px;
  background: var(--text); color: var(--bg); cursor: pointer;
}
.done:hover { opacity: 0.9; }
.foot { align-items: center; }
.foot.has-remove { justify-content: space-between; }
.remove {
  font: inherit; font-weight: 700; height: 36px; padding: 0 12px; border: 0; border-radius: 9999px;
  background: none; color: rgb(244, 33, 46); cursor: pointer;
}
.remove:hover { background: rgba(244,33,46,0.1); }
.toast {
  position: fixed; z-index: 2147483647; left: 50%; bottom: 32px; transform: translateX(-50%);
  display: flex; align-items: center; gap: 16px; max-width: calc(100vw - 32px);
  background: ${ACCENT}; color: #fff; font: 15px/20px ${FONT};
  padding: 12px; border-radius: 4px; animation: xm-fade 150ms ease-out;
}
.toast span { overflow: hidden; text-overflow: ellipsis; }
.toast button { font: inherit; font-weight: 700; color: #fff; background: none; border: 0; padding: 0; cursor: pointer; }
.toast button:hover { text-decoration: underline; }
@keyframes xm-fade { from { opacity: 0; } to { opacity: 1; } }
`;

  // ---------- tiny DOM helpers (textContent only) ----------
  function h(tag, cls, text) {
    const el = document.createElement(tag);
    if (cls) el.className = cls;
    if (text != null) el.textContent = text;
    return el;
  }

  function icon(d, size, opts) {
    const o = opts || {};
    const s = document.createElementNS(SVGNS, 'svg');
    s.setAttribute('viewBox', '0 0 24 24');
    s.setAttribute('width', String(size));
    s.setAttribute('height', String(size));
    s.setAttribute('aria-hidden', 'true');
    const p = document.createElementNS(SVGNS, 'path');
    p.setAttribute('d', d);
    if (o.stroke) {
      p.setAttribute('fill', 'none');
      p.setAttribute('stroke', o.color || 'currentColor');
      p.setAttribute('stroke-width', '2');
      p.setAttribute('stroke-linecap', 'round');
    } else {
      p.setAttribute('fill', o.color || 'currentColor');
    }
    s.appendChild(p);
    return s;
  }
  const CHECK = 'M9.64 18.952l-5.55-4.861 1.317-1.504 3.951 3.459 8.459-10.948L19.4 6.32 9.64 18.952z';
  const PLUS = 'M12 5v14M5 12h14';

  // A closed shadow root hosted by a plain <div>, removed on dispose.
  function makeHost(theme) {
    const host = document.createElement('div');
    const shadow = host.attachShadow({ mode: 'closed' });
    const pal = PALETTE[theme] || PALETTE.light;
    try {
      const sheet = new CSSStyleSheet();
      sheet.replaceSync(CSS);
      shadow.adoptedStyleSheets = [sheet];
    } catch (_) {
      const st = document.createElement('style');
      st.textContent = CSS;
      shadow.appendChild(st);
    }
    const root = h('div', 'root');
    root.style.setProperty('--bg', pal.bg);
    root.style.setProperty('--text', pal.text);
    root.style.setProperty('--secondary', pal.secondary);
    root.style.setProperty('--border', pal.border);
    root.style.setProperty('--hover', pal.hover);
    root.style.setProperty('--search', pal.search);
    root.style.setProperty('--shadow', pal.shadow);
    shadow.appendChild(root);
    document.documentElement.appendChild(host);
    return { host, root };
  }

  // ---------- theme ----------
  function detectTheme() {
    let bg = '';
    try {
      bg = getComputedStyle(document.body).backgroundColor.replace(/\s+/g, '');
    } catch (_) {}
    if (bg === 'rgb(255,255,255)') return 'light';
    if (bg === 'rgb(21,32,43)') return 'dim';
    if (bg === 'rgb(0,0,0)') return 'dark';
    const m = /rgba?\((\d+),(\d+),(\d+)/.exec(bg);
    if (m) {
      const lum = (Number(m[1]) * 299 + Number(m[2]) * 587 + Number(m[3]) * 114) / 1000;
      return lum > 140 ? 'light' : lum > 12 ? 'dim' : 'dark';
    }
    return 'light';
  }

  async function mirrorTheme(theme) {
    try {
      const s = await XM.getSettings();
      if (s.xTheme !== theme) await XM.setSettings({ xTheme: theme });
    } catch (_) {}
  }

  // ---------- toast ----------
  let toastState = null;
  function showToast(message, action) {
    if (toastState) toastState.dispose();
    const { host, root } = makeHost(detectTheme());
    const t = h('div', 'toast');
    t.setAttribute('role', 'status');
    t.appendChild(h('span', null, message));
    let timer = 0;
    const dispose = () => {
      clearTimeout(timer);
      host.remove();
      if (toastState && toastState.host === host) toastState = null;
    };
    if (action) {
      const b = h('button', null, action.label);
      b.type = 'button';
      b.addEventListener('click', () => {
        dispose();
        try {
          action.run();
        } catch (_) {}
      });
      t.appendChild(b);
    }
    root.appendChild(t);
    timer = setTimeout(dispose, action ? 6000 : 3000);
    toastState = { host, dispose };
  }

  function contextLost(err) {
    return err && /context invalidated/i.test(String(err.message || err));
  }
  function reportError(err) {
    if (contextLost(err)) showToast('xmarks was updated. Reload this page to keep saving.');
    else showToast('xmarks: something went wrong');
  }

  // ---------- scraping ----------
  function insideQuote(el, article) {
    const q = el.closest('div[role="link"]');
    return !!(q && q !== article && article.contains(q));
  }

  function extractText(el) {
    let out = '';
    (function walk(n) {
      for (const c of n.childNodes) {
        if (c.nodeType === 3) out += c.nodeValue;
        else if (c.nodeType === 1) {
          if (c.tagName === 'IMG') out += c.getAttribute('alt') || '';
          else if (c.tagName === 'BR') out += '\n';
          else walk(c);
        }
      }
    })(el);
    return out;
  }

  function findStatusLink(article) {
    const links = article.querySelectorAll('a[href*="/status/"]');
    for (const a of links) {
      if (!a.querySelector('time')) continue;
      if (insideQuote(a, article)) continue;
      const m = /^\/([^/?#]+)\/status\/(\d+)/.exec(a.getAttribute('href') || '');
      if (m) return { a, handle: m[1], id: m[2] };
    }
    return null;
  }

  function firstHandle(scope) {
    for (const s of scope.querySelectorAll('span')) {
      const t = (s.textContent || '').trim();
      if (t.startsWith('@')) return t;
    }
    return '';
  }

  function scrapeArticle(article) {
    const link = findStatusLink(article);
    if (!link) return null;
    const time = link.a.querySelector('time');
    let postedAt = null;
    const dt = time && time.getAttribute('datetime');
    if (dt && Number.isFinite(Date.parse(dt))) postedAt = new Date(dt).toISOString();

    let authorName = '';
    let authorHandle = '';
    for (const un of article.querySelectorAll('[data-testid="User-Name"]')) {
      if (insideQuote(un, article)) continue;
      const first = un.querySelector('span');
      authorName = first ? (first.innerText || first.textContent || '').trim() : '';
      authorHandle = firstHandle(un);
      break;
    }
    if (!authorHandle) authorHandle = '@' + link.handle;

    const av = article.querySelector('img[src*="pbs.twimg.com/profile_images"]');
    const avatarUrl = av ? av.src : '';

    let text = '';
    for (const t of article.querySelectorAll('[data-testid="tweetText"]')) {
      if (insideQuote(t, article)) continue;
      text = extractText(t).trim();
      break;
    }

    let quoted = null;
    for (const q of article.querySelectorAll('div[role="link"]')) {
      const qt = q.querySelector('[data-testid="tweetText"]');
      if (!qt) continue;
      quoted = { authorHandle: firstHandle(q), text: extractText(qt).trim() };
      break;
    }

    const media = [];
    const seen = new Set();
    const add = (kind, url) => {
      if (url && !seen.has(url)) {
        seen.add(url);
        media.push({ kind, url });
      }
    };
    for (const img of article.querySelectorAll('img[src*="pbs.twimg.com/media"]')) {
      if (insideQuote(img, article)) continue;
      try {
        const u = new URL(img.src);
        u.searchParams.set('name', 'small');
        add('image', u.toString());
      } catch (_) {}
    }
    for (const v of article.querySelectorAll('video[poster]')) {
      if (insideQuote(v, article)) continue;
      add('video', v.getAttribute('poster'));
    }

    return {
      id: link.id,
      url: 'https://x.com/' + link.handle + '/status/' + link.id,
      authorName,
      authorHandle,
      avatarUrl,
      text,
      media,
      quoted,
      postedAt,
      savedAt: Date.now(),
      tagIds: [],
    };
  }

  // ---------- picker ----------
  let active = null;

  // Synchronous settings cache (unset until loaded; treated as "off").
  const cache = { loaded: false, xmarksOnly: false };

  function openPicker(rect, tweetId, opts) {
    if (active) active.close();
    return buildPicker(rect, tweetId, opts || {});
  }

  async function buildPicker(rect, tweetId, opts) {
    const [tags0, bm0] = await Promise.all([XM.getTags(), XM.getBookmark(tweetId)]);
    const theme = detectTheme();
    mirrorTheme(theme);

    let tags = tags0.slice();
    const selected = new Set(bm0 ? bm0.tagIds : []);
    const xOnly = !!opts.xmarksOnly;
    let removed = false;
    let query = '';
    let hl = -1;
    let items = [];
    let closed = false;
    let saving = Promise.resolve();

    const { host, root } = makeHost(theme);
    const backdrop = h('div', 'backdrop');
    const menu = h('div', 'menu');
    menu.setAttribute('role', 'dialog');
    menu.setAttribute('aria-label', 'Add to category');

    const head = h('div', 'head');
    head.appendChild(h('div', 'title', 'Add to category'));
    const lib = h('button', 'lib', 'Library ↗');
    lib.type = 'button';
    lib.addEventListener('click', () => {
      try {
        chrome.runtime.sendMessage({ type: 'open-library' });
      } catch (err) {
        reportError(err);
      }
      close();
    });
    head.appendChild(lib);

    const sw = h('div', 'searchwrap');
    const input = h('input', 'input');
    input.type = 'text';
    input.placeholder = 'Search or create';
    input.maxLength = 80;
    input.autocomplete = 'off';
    input.spellcheck = false;
    input.setAttribute('aria-label', 'Search or create category');
    sw.appendChild(input);

    const list = h('div', 'list');
    const foot = h('div', 'foot');
    const done = h('button', 'done', 'Done');
    done.type = 'button';
    done.addEventListener('click', () => close());
    if (bm0) {
      foot.classList.add('has-remove');
      const rm = h('button', 'remove', 'Remove');
      rm.type = 'button';
      rm.addEventListener('click', () => {
        if (closed) return;
        removed = true;
        saving = saving
          .then(() => XM.deleteBookmark(tweetId))
          .then(() => {
            showToast('Removed from xmarks', {
              label: 'Undo',
              run: () => XM.putBookmark(bm0).catch(reportError),
            });
          })
          .catch(reportError);
        close();
      });
      foot.appendChild(rm);
    }
    foot.appendChild(done);

    menu.append(head, sw, list, foot);
    root.append(backdrop, menu);

    // Position: below the button, flipped above if there is no room.
    const MAXH = 400;
    const margin = 8;
    const below = window.innerHeight - rect.bottom - margin;
    const above = rect.top - margin;
    const flip = below < Math.min(MAXH, 260) && above > below;
    const avail = Math.max(160, (flip ? above : below) - 4);
    let left = rect.right - 300;
    left = Math.max(margin, Math.min(left, window.innerWidth - 300 - margin));
    menu.style.left = left + 'px';
    if (flip) {
      menu.classList.add('above');
      menu.style.bottom = window.innerHeight - rect.top + 4 + 'px';
    } else {
      menu.style.top = rect.bottom + 4 + 'px';
    }
    list.style.maxHeight = Math.max(88, Math.min(280, avail - 150)) + 'px';

    function collapse(s) {
      return s.replace(/\s+/g, ' ').trim();
    }

    function computeItems() {
      const q = collapse(query).toLowerCase();
      const out = tags
        .filter((t) => !q || t.name.toLowerCase().includes(q))
        .map((t) => ({ type: 'tag', tag: t }));
      if (q && !tags.some((t) => t.name.toLowerCase() === q)) {
        out.push({ type: 'create', name: collapse(query).slice(0, XM.LIMITS.tagName) });
      }
      return out;
    }

    function renderList() {
      const top = list.scrollTop;
      items = computeItems();
      if (hl >= items.length) hl = items.length - 1;
      list.replaceChildren();
      if (!items.length) {
        list.appendChild(h('div', 'empty', 'No categories yet. Type a name to create one.'));
        return;
      }
      let n = 0;
      items.forEach((it, i) => {
        const row = h('button', 'row' + (i === hl ? ' hl' : ''));
        row.type = 'button';
        row.setAttribute('role', 'menuitemcheckbox');
        if (it.type === 'tag') {
          n++;
          const on = selected.has(it.tag.id);
          row.setAttribute('aria-checked', on ? 'true' : 'false');
          row.appendChild(h('span', 'hint', n <= 9 ? String(n) : ''));
          row.appendChild(h('span', 'name', it.tag.name));
          if (on) row.appendChild(icon(CHECK, 20, { color: ACCENT }));
        } else {
          row.appendChild(icon(PLUS, 16, { stroke: true, color: ACCENT }));
          row.appendChild(h('span', 'name', 'Create “' + it.name + '”'));
        }
        row.addEventListener('mousedown', (e) => e.preventDefault());
        row.addEventListener('click', () => activate(it));
        list.appendChild(row);
      });
      list.scrollTop = top;
      const cur = list.children[hl];
      if (cur && cur.scrollIntoView) cur.scrollIntoView({ block: 'nearest' });
    }

    function persist() {
      const ids = Array.from(selected);
      saving = saving.then(() => XM.setBookmarkTags(tweetId, ids)).catch(reportError);
    }

    async function activate(it) {
      if (it.type === 'tag') {
        if (selected.has(it.tag.id)) selected.delete(it.tag.id);
        else selected.add(it.tag.id);
        persist();
        renderList();
      } else {
        const tag = await XM.createTag(it.name).catch(reportError);
        if (!tag) return;
        if (!tags.some((t) => t.id === tag.id)) tags.push(tag);
        selected.add(tag.id);
        query = '';
        input.value = '';
        hl = -1;
        persist();
        renderList();
      }
      input.focus();
    }

    function close() {
      if (closed) return;
      closed = true;
      active = null;
      document.removeEventListener('keydown', onDocKey, true);
      host.remove();
      if (removed) return;
      saving.then(() => {
        const names = tags.filter((t) => selected.has(t.id)).map((t) => t.name);
        let msg;
        if (xOnly) {
          const shown = names.length <= 3 ? names.join(', ') : names.slice(0, 2).join(', ') + ' +' + (names.length - 2) + ' more';
          msg = 'Saved to xmarks only · ' + (names.length ? shown : 'unsorted');
        } else if (!names.length) msg = 'Saved to xmarks (unsorted)';
        else if (names.length <= 3) msg = 'Saved to ' + names.join(', ');
        else msg = 'Saved to ' + names.slice(0, 2).join(', ') + ' +' + (names.length - 2) + ' more';
        showToast(msg);
      });
    }

    // Keep X's own keyboard shortcuts from seeing keystrokes typed into the picker.
    for (const type of ['keydown', 'keyup', 'keypress']) {
      root.addEventListener(type, (e) => e.stopPropagation());
    }
    root.addEventListener('keydown', (e) => {
      if (e.isComposing) return;
      const k = e.key;
      if (k === 'Escape') {
        e.preventDefault();
        close();
      } else if (k === 'ArrowDown' || k === 'ArrowUp') {
        e.preventDefault();
        if (!items.length) return;
        if (k === 'ArrowDown') hl = hl < 0 ? 0 : (hl + 1) % items.length;
        else hl = hl <= 0 ? items.length - 1 : hl - 1;
        renderList();
      } else if (k === 'Enter') {
        e.preventDefault();
        if (hl >= 0 && items[hl]) activate(items[hl]);
        else close();
      } else if (/^[1-9]$/.test(k) && input.value === '' && !e.ctrlKey && !e.metaKey && !e.altKey) {
        e.preventDefault();
        const it = items.filter((x) => x.type === 'tag')[Number(k) - 1];
        if (it) activate(it);
      }
    });
    // Escape even if focus drifted out of the picker.
    function onDocKey(e) {
      if (e.key === 'Escape' && !closed) {
        e.stopPropagation();
        close();
      }
    }
    document.addEventListener('keydown', onDocKey, true);

    input.addEventListener('input', () => {
      query = input.value;
      hl = collapse(query) ? 0 : -1;
      renderList();
    });
    backdrop.addEventListener('mousedown', (e) => {
      e.preventDefault();
      e.stopPropagation();
      close();
    });
    backdrop.addEventListener('wheel', (e) => e.preventDefault(), { passive: false });
    backdrop.addEventListener('contextmenu', (e) => e.preventDefault());

    renderList();
    input.focus();
    active = { close };
  }

  // ---------- click capture ----------
  async function onBookmarkClick(adding, article, rect, xOnly) {
    if (!article) {
      showToast('Couldn’t read this post');
      return;
    }
    const bm = scrapeArticle(article);
    if (!bm) {
      showToast('Couldn’t read this post');
      return;
    }
    try {
      if (adding) {
        const prior = await XM.getBookmark(bm.id);
        if (prior) bm.tagIds = prior.tagIds;
        await XM.putBookmark(bm);
        await openPicker(rect, bm.id, { xmarksOnly: xOnly });
      } else if (xOnly) {
        // X removes its own bookmark (not intercepted); keep the xmarks library intact.
        const prior = await XM.getBookmark(bm.id);
        if (prior) {
          showToast('Removed from X · kept in xmarks');
        } else {
          await XM.putBookmark(bm);
          showToast('Moved to xmarks');
        }
      } else {
        const prior = await XM.getBookmark(bm.id);
        if (!prior) return;
        await XM.deleteBookmark(bm.id);
        showToast('Removed from xmarks', {
          label: 'Undo',
          run: () => XM.putBookmark(prior).catch(reportError),
        });
      }
    } catch (err) {
      reportError(err);
    }
  }

  window.addEventListener(
    'click',
    (e) => {
      if (!e.isTrusted) return;
      const t = e.target;
      if (!t || typeof t.closest !== 'function') return;
      const btn = t.closest('[data-testid="bookmark"],[data-testid="removeBookmark"]');
      if (!btn) return;
      const adding = btn.getAttribute('data-testid') === 'bookmark';
      const xOnly = cache.loaded && cache.xmarksOnly;
      if (adding && xOnly) {
        // X's handler must never see this click: nothing gets bookmarked on X.
        e.preventDefault();
        e.stopImmediatePropagation();
      }
      const rect = btn.getBoundingClientRect();
      const article = btn.closest('article[data-testid="tweet"]');
      onBookmarkClick(adding, article, rect, xOnly);
    },
    true
  );

  // ---------- sidebar item ----------
  // Same glyph as the library wordmark (filled bookmark).
  const SIDEBAR_GLYPH = 'M6 4h12a1 1 0 0 1 1 1v16l-7-4-7 4V5a1 1 0 0 1 1-1z';

  const sidebar = {
    on: false,
    item: null,
    observer: null,
    raf: 0,
    lastBg: null,
    mq: null,
  };

  function findSidebarTemplate() {
    const nav =
      document.querySelector('header[role="banner"] nav[role="navigation"][aria-label]') ||
      document.querySelector('header[role="banner"] nav');
    if (!nav) return null;
    let a = nav.querySelector('a[href="/i/bookmarks"]') || nav.querySelector('a[data-testid="AppTabBar_Profile_Link"]');
    if (!a) {
      for (const c of nav.querySelectorAll('a[role="link"]')) {
        if (c !== sidebar.item && c.querySelector('svg') && leafTextEls(c).length) {
          a = c;
          break;
        }
      }
    }
    if (!a) return null;
    let top = a;
    while (top.parentElement && top.parentElement !== nav) top = top.parentElement;
    if (top.parentElement !== nav) return null;
    return { nav, a, top };
  }

  // Elements with no element children and non-empty text (X's label spans).
  function leafTextEls(root) {
    const out = [];
    for (const el of root.querySelectorAll('*')) {
      if (el.childElementCount === 0 && el.textContent.trim() && !(el instanceof SVGElement)) out.push(el);
    }
    return out;
  }

  function openLibraryFromSidebar(e) {
    if (!e.isTrusted) return;
    e.preventDefault();
    e.stopPropagation();
    try {
      chrome.runtime.sendMessage({ type: 'open-library' });
    } catch (err) {
      reportError(err);
    }
  }

  function buildSidebarItem(tpl) {
    // Detect "active" (bold) styling on the template label before cloning it away.
    let bold = false;
    const tplLeaves = leafTextEls(tpl.a);
    if (tplLeaves.length) {
      const w = parseInt(getComputedStyle(tplLeaves[0]).fontWeight, 10);
      bold = Number.isFinite(w) && w >= 700;
    }

    const el = tpl.a.cloneNode(true);
    for (const n of [el, ...el.querySelectorAll('*')]) {
      n.removeAttribute('id');
      n.removeAttribute('data-testid');
      for (const attr of Array.from(n.attributes)) {
        if (attr.name.startsWith('aria-')) n.removeAttribute(attr.name);
      }
    }
    el.removeAttribute('href');
    el.removeAttribute('target');
    el.removeAttribute('rel');
    el.setAttribute('role', 'link');
    el.setAttribute('tabindex', '0');
    el.setAttribute('aria-label', 'xmarks');

    const svg = el.querySelector('svg');
    if (svg) {
      while (svg.firstChild) svg.removeChild(svg.firstChild);
      svg.setAttribute('viewBox', '0 0 24 24');
      const p = document.createElementNS(SVGNS, 'path');
      // Outline, like X's inactive nav icons (a filled icon reads as "current page" on X).
      p.setAttribute('d', SIDEBAR_GLYPH + ' M9 9h6 M9 12.5h4');
      p.setAttribute('fill', 'none');
      p.setAttribute('stroke', 'currentColor');
      p.setAttribute('stroke-width', '2');
      p.setAttribute('stroke-linejoin', 'round');
      p.setAttribute('stroke-linecap', 'round');
      svg.appendChild(p);
    }

    const leaves = leafTextEls(el);
    if (leaves.length) {
      const label = leaves[0];
      label.textContent = 'xmarks';
      if (bold) label.style.fontWeight = '400';
      for (let i = 1; i < leaves.length; i++) leaves[i].remove(); // count badges etc.
    }

    el.addEventListener('click', openLibraryFromSidebar, true);
    el.addEventListener('auxclick', (e) => {
      if (e.button === 1) openLibraryFromSidebar(e);
    }, true);
    el.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' || e.key === ' ') openLibraryFromSidebar(e);
    }, true);
    return el;
  }

  function removeSidebarItem() {
    if (sidebar.item) sidebar.item.remove();
    sidebar.item = null;
  }

  function checkSidebar() {
    sidebar.raf = 0;
    if (!sidebar.on) return;
    const tpl = findSidebarTemplate();
    if (!tpl) {
      removeSidebarItem();
      return;
    }
    const bg = document.body ? getComputedStyle(document.body).backgroundColor : '';
    const it = sidebar.item;
    if (it && it.isConnected && it.previousElementSibling === tpl.top && bg === sidebar.lastBg) return;
    removeSidebarItem();
    sidebar.lastBg = bg;
    // Rebuild from a fresh clone (theme may have changed classes). Template is the live X link.
    const fresh = findSidebarTemplate();
    if (!fresh) return;
    sidebar.item = buildSidebarItem(fresh);
    fresh.top.after(sidebar.item);
  }

  function scheduleSidebarCheck() {
    if (sidebar.raf || !sidebar.on) return;
    sidebar.raf = requestAnimationFrame(checkSidebar);
  }

  function onSchemeChange() {
    sidebar.lastBg = null;
    scheduleSidebarCheck();
  }

  function mountSidebar() {
    if (sidebar.on || !document.body) return;
    sidebar.on = true;
    sidebar.observer = new MutationObserver(scheduleSidebarCheck);
    sidebar.observer.observe(document.body, { childList: true, subtree: true });
    try {
      sidebar.mq = matchMedia('(prefers-color-scheme: dark)');
      sidebar.mq.addEventListener('change', onSchemeChange);
    } catch (_) {}
    scheduleSidebarCheck();
  }

  function unmountSidebar() {
    sidebar.on = false;
    if (sidebar.observer) sidebar.observer.disconnect();
    sidebar.observer = null;
    if (sidebar.raf) cancelAnimationFrame(sidebar.raf);
    sidebar.raf = 0;
    if (sidebar.mq) sidebar.mq.removeEventListener('change', onSchemeChange);
    sidebar.mq = null;
    sidebar.lastBg = null;
    removeSidebarItem();
  }

  function applySidebarSetting(enabled) {
    if (enabled) mountSidebar();
    else unmountSidebar();
  }

  try {
    chrome.storage.onChanged.addListener((changes, areaName) => {
      if (areaName !== 'local' || !changes.settings) return;
      const nv = changes.settings.newValue;
      cache.loaded = true;
      cache.xmarksOnly = !!(nv && nv.xmarksOnly === true);
      applySidebarSetting(!(nv && nv.showSidebarButton === false));
    });
  } catch (_) {}

  XM.getSettings()
    .then((s) => {
      cache.loaded = true;
      cache.xmarksOnly = s.xmarksOnly === true;
      applySidebarSetting(s.showSidebarButton !== false);
    })
    .catch(() => {});

  // Mirror X's theme on load.
  mirrorTheme(detectTheme());
})();
