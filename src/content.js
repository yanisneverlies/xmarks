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

.panel {
  position: fixed; z-index: 2147483646; right: 20px; bottom: 20px; width: 340px; max-width: calc(100vw - 40px);
  background: var(--bg); color: var(--text); border-radius: 16px; box-shadow: var(--shadow);
  padding: 12px 16px 16px; animation: xm-in 120ms ease-out; transform-origin: bottom right;
}
.phead { display: flex; align-items: center; justify-content: space-between; margin-bottom: 4px; }
.pbrand { font-size: 13px; font-weight: 700; color: var(--secondary); }
.pclose {
  font: inherit; font-size: 18px; line-height: 24px; width: 28px; height: 28px; margin-right: -6px;
  color: var(--secondary); background: none; border: 0; border-radius: 9999px; cursor: pointer;
}
.pclose:hover { background: var(--hover); }
.ptitle { font-size: 17px; line-height: 24px; font-weight: 700; margin-bottom: 4px; }
.pline { font-size: 15px; line-height: 20px; margin-bottom: 8px; }
.psub { font-size: 13px; line-height: 16px; color: var(--secondary); margin-bottom: 8px; }
.pwarn { color: rgb(244, 33, 46); }
.pcheck { display: flex; align-items: flex-start; gap: 8px; margin: 12px 0 4px; cursor: pointer; font-size: 15px; }
.pcheck input { flex: none; width: 16px; height: 16px; margin: 2px 0 0; accent-color: ${ACCENT}; cursor: pointer; }
.phelp { font-size: 13px; line-height: 16px; margin: 0 0 12px 24px; color: rgb(244, 33, 46); opacity: 0.85; }
.pbtns { display: flex; gap: 8px; margin-top: 12px; }
.pbtn {
  font: inherit; font-weight: 700; height: 36px; padding: 0 16px; border-radius: 9999px; cursor: pointer;
  border: 1px solid var(--border); background: none; color: var(--text);
}
.pbtn:hover { background: var(--hover); }
.pbtn.primary { flex: 1; border-color: transparent; background: ${ACCENT}; color: #fff; }
.pbtn.primary:hover { background: rgb(26, 140, 216); }
.pbar { position: relative; height: 3px; margin: 8px 0; border-radius: 9999px; overflow: hidden; background: var(--border); }
.pbar::after {
  content: ''; position: absolute; top: 0; bottom: 0; width: 40%; background: ${ACCENT};
  border-radius: 9999px; animation: xm-ind 1.3s ease-in-out infinite;
}
.pbar.still::after { animation: none; width: 0; }
@keyframes xm-ind { from { left: -40%; } to { left: 100%; } }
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

  function applyPalette(root, theme) {
    const pal = PALETTE[theme] || PALETTE.light;
    root.style.setProperty('--bg', pal.bg);
    root.style.setProperty('--text', pal.text);
    root.style.setProperty('--secondary', pal.secondary);
    root.style.setProperty('--border', pal.border);
    root.style.setProperty('--hover', pal.hover);
    root.style.setProperty('--search', pal.search);
    root.style.setProperty('--shadow', pal.shadow);
  }

  // A closed shadow root hosted by a plain <div>, removed on dispose.
  function makeHost(theme) {
    const host = document.createElement('div');
    const shadow = host.attachShadow({ mode: 'closed' });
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
    applyPalette(root, theme);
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
  // Two post layouts exist:
  //  - classic: article[data-testid="tweet"], everything keyed by data-testid (timeline, old /i/bookmarks)
  //  - xds (X History page, /i/history, Dec 2026): div[role="article"][data-href="/user/status/id"]
  //    wrapping article[role="none"], no data-testids; buttons marked with data-engagement-action.
  const POST_SEL = 'article[data-testid="tweet"], div[role="article"][data-href*="/status/"]';
  const QUOTE_SEL = 'div[role="link"], [role="article"], [data-href*="/status/"]';
  const BOOKMARK_BTN_SEL =
    '[data-testid="bookmark"], [data-testid="removeBookmark"], [data-engagement-action="bookmark"] button';

  function isXdsPost(el) {
    return !!(el && el.matches && el.matches('div[role="article"][data-href]'));
  }

  // The post that owns el: the closest post element that isn't a quote nested in another post.
  function postOf(el) {
    let p = el && el.closest(POST_SEL);
    while (p && p.parentElement) {
      const outer = p.parentElement.closest(POST_SEL);
      if (!outer) break;
      p = outer;
    }
    return p || null;
  }

  // Bookmark button state, both layouts. null when el isn't a bookmark button.
  function bookmarkBtnState(btn) {
    const tid = btn.getAttribute('data-testid');
    if (tid === 'bookmark') return false;
    if (tid === 'removeBookmark') return true;
    if (btn.closest('[data-engagement-action="bookmark"]')) return btn.getAttribute('aria-pressed') === 'true';
    return null;
  }

  function insideQuote(el, article) {
    const q = el.closest(QUOTE_SEL);
    return !!(q && q !== article && article.contains(q));
  }

  // X ids are snowflakes: the top bits are ms since 2010-11-04 (Twitter epoch).
  function snowflakeTime(id) {
    try {
      const ms = Number((BigInt(id) >> 22n) + 1288834974657n);
      return ms > 1288834974657 && ms < Date.now() + 864e5 ? new Date(ms).toISOString() : null;
    } catch (_) {
      return null;
    }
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
    if (isXdsPost(article)) {
      const m = /^\/([^/?#]+)\/status\/(\d+)/.exec(article.getAttribute('data-href') || '');
      return m ? { a: null, handle: m[1], id: m[2] } : null;
    }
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

  function scrapeXdsArticle(article, link) {
    const own = (el) => !insideQuote(el, article);
    const profileHref = '/' + link.handle.toLowerCase();
    const profileLinks = Array.from(article.querySelectorAll('a[href]')).filter(
      (a) => own(a) && (a.getAttribute('href') || '').toLowerCase() === profileHref
    );

    let authorName = '';
    let authorHandle = '';
    for (const a of profileLinks) {
      if (a.querySelector('img')) continue; // avatar link
      const t = (a.innerText || a.textContent || '').trim();
      if (!t) continue;
      if (t.startsWith('@')) {
        if (!authorHandle) authorHandle = t;
      } else if (!authorName) authorName = t;
    }
    if (!authorHandle) authorHandle = '@' + link.handle;

    let avatarUrl = '';
    for (const img of article.querySelectorAll('img[src*="pbs.twimg.com/profile_images"]')) {
      if (!own(img)) continue;
      avatarUrl = img.src;
      break;
    }

    let text = '';
    for (const t of article.querySelectorAll('div[lang]')) {
      if (!own(t)) continue;
      text = extractText(t).trim();
      break;
    }

    // Quote markup on this layout hasn't been observed yet; best effort over the nested-post selectors.
    let quoted = null;
    for (const q of article.querySelectorAll(QUOTE_SEL)) {
      if (q === article) continue;
      const qt = q.querySelector('div[lang]');
      if (!qt) continue;
      let qh = firstHandle(q);
      if (!qh) {
        const m = /^\/([^/?#]+)\/status\//.exec(q.getAttribute('data-href') || '');
        if (m) qh = '@' + m[1];
      }
      quoted = { authorHandle: qh, text: extractText(qt).trim() };
      break;
    }

    return { authorName, authorHandle, avatarUrl, text, quoted, postedAt: snowflakeTime(link.id) };
  }

  function scrapeArticle(article) {
    const link = findStatusLink(article);
    if (!link) return null;
    if (isXdsPost(article)) {
      const f = scrapeXdsArticle(article, link);
      return {
        id: link.id,
        url: 'https://x.com/' + link.handle + '/status/' + link.id,
        authorName: f.authorName,
        authorHandle: f.authorHandle,
        avatarUrl: f.avatarUrl,
        text: f.text,
        media: scrapeMedia(article),
        quoted: f.quoted,
        postedAt: f.postedAt,
        savedAt: Date.now(),
        tagIds: [],
      };
    }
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

    const media = scrapeMedia(article);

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

  function scrapeMedia(article) {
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
    return media;
  }

  // ---------- picker ----------
  let active = null;

  // Synchronous settings cache (unset until loaded; treated as "off").
  const cache = { loaded: false, xmarksOnly: false, syncBanner: true, syncRemoveFromX: false };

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
        if (prior) {
          bm.tagIds = prior.tagIds;
          bm.source = prior.source;
          bm.importRunId = prior.importRunId;
        }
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
      const btn = t.closest(BOOKMARK_BTN_SEL);
      if (!btn) return;
      const state = bookmarkBtnState(btn);
      if (state === null) return;
      const adding = !state;
      const xOnly = cache.loaded && cache.xmarksOnly;
      if (adding && xOnly) {
        // X's handler must never see this click: nothing gets bookmarked on X.
        e.preventDefault();
        e.stopImmediatePropagation();
      }
      const rect = btn.getBoundingClientRect();
      const article = postOf(btn);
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
    lastBg: null,
  };

  function findSidebarTemplate() {
    const nav =
      document.querySelector('header[role="banner"] nav[role="navigation"][aria-label]') ||
      document.querySelector('header[role="banner"] nav');
    if (!nav) return null;
    let a = nav.querySelector('a[href="/i/bookmarks"]') || nav.querySelector('a[href="/i/history"]') || nav.querySelector('a[data-testid="AppTabBar_Profile_Link"]');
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
    sidebar.item = buildSidebarItem(tpl);
    tpl.top.after(sidebar.item);
  }

  // One rAF-coalesced MutationObserver shared by the sidebar item and the sync panel route check.
  const watch = { observer: null, raf: 0, mq: null };

  function runChecks() {
    watch.raf = 0;
    try {
      if (sidebar.on) checkSidebar();
      if (syncUi.enabled) checkRoute();
    } catch (_) {}
  }

  function scheduleCheck() {
    if (watch.raf) return;
    watch.raf = requestAnimationFrame(runChecks);
  }

  function onSchemeChange() {
    sidebar.lastBg = null;
    scheduleCheck();
  }

  function ensureWatcher() {
    if (watch.observer || !document.body) return;
    watch.observer = new MutationObserver(scheduleCheck);
    watch.observer.observe(document.body, { childList: true, subtree: true });
    window.addEventListener('popstate', scheduleCheck);
    try {
      watch.mq = matchMedia('(prefers-color-scheme: dark)');
      watch.mq.addEventListener('change', onSchemeChange);
    } catch (_) {}
    scheduleCheck();
  }

  function releaseWatcher() {
    if (sidebar.on || syncUi.enabled) return;
    if (watch.observer) watch.observer.disconnect();
    watch.observer = null;
    if (watch.raf) cancelAnimationFrame(watch.raf);
    watch.raf = 0;
    window.removeEventListener('popstate', scheduleCheck);
    if (watch.mq) watch.mq.removeEventListener('change', onSchemeChange);
    watch.mq = null;
  }

  function mountSidebar() {
    if (sidebar.on || !document.body) return;
    sidebar.on = true;
    ensureWatcher();
    scheduleCheck();
  }

  function unmountSidebar() {
    sidebar.on = false;
    sidebar.lastBg = null;
    removeSidebarItem();
    releaseWatcher();
  }

  function applySidebarSetting(enabled) {
    if (enabled) mountSidebar();
    else unmountSidebar();
  }

  // ---------- sync from X's Bookmarks page ----------
  const SYNC_PATHS = ['/i/bookmarks', '/i/history'];
  const FLUSH_AT = 25;
  const KNOWN_STREAK_STOP = 25;
  const NO_NEW_STEPS = 8;
  const REMOVE_CAP = 200;
  const CAP_MSG = 'Removal limit reached (200). Use ⋯ → Clear all Bookmarks for the rest once everything is synced.';
  const CLEAR_ALL_MSG = 'To empty X’s list, use ⋯ → Clear all Bookmarks at the top of this page.';

  const syncUi = {
    enabled: false, // settings.syncBanner
    dismissed: false, // × clicked during this page visit
    panel: null, // { host, root, body, theme }
    view: 'idle', // idle | running | done | stopped | stalled | error | undone
    stats: null, // { fullImportDone, lastRunAt, total, unsorted }
    run: null, // current / last run object
    resume: null, // { anchorT, counter } continuation after a stalled/stopped full run
    undoResult: null,
    errMsg: '',
    renderTimer: 0,
  };

  const fmt = (n) => Number(n || 0).toLocaleString('en-US');

  function ago(t) {
    if (!t) return 'never';
    const s = Math.max(0, Math.round((Date.now() - t) / 1000));
    if (s < 60) return 'just now';
    const m = Math.round(s / 60);
    if (m < 60) return m + 'm ago';
    const hr = Math.round(m / 60);
    if (hr < 48) return hr + 'h ago';
    return Math.round(hr / 24) + 'd ago';
  }

  // Classic layout has primaryColumn; the History page (xds layout) has no testids, so fall back to <main>.
  function primaryColumn() {
    return document.querySelector('[data-testid="primaryColumn"]') || document.querySelector('main[role="main"], main');
  }

  // The post's own bookmark button (not one inside a quoted post).
  function ownBookmarkBtn(post) {
    for (const b of post.querySelectorAll(BOOKMARK_BTN_SEL)) {
      if (postOf(b) === post && bookmarkBtnState(b) !== null) return b;
    }
    return null;
  }

  function primaryArticles() {
    const col = primaryColumn();
    if (!col) return [];
    // Safety filter: only top-level posts whose own bookmark button says "bookmarked"
    // (classic removeBookmark, or xds aria-pressed=true). Keeps Likes / other History tabs out.
    return Array.from(col.querySelectorAll(POST_SEL)).filter((a) => {
      if (postOf(a) !== a) return false;
      const b = ownBookmarkBtn(a);
      return !!(b && bookmarkBtnState(b) === true);
    });
  }

  function isVisible(el) {
    return !!(el && (el.offsetWidth || el.offsetHeight || el.getClientRects().length));
  }

  function loadingVisible() {
    const col = primaryColumn();
    if (!col) return false;
    for (const p of col.querySelectorAll('[role="progressbar"]')) if (isVisible(p)) return true;
    return false;
  }

  // ----- route + mount -----
  function checkRoute() {
    // Exact match: /i/history is the Bookmarks tab; /i/history/likes etc. are other tabs.
    const onRoute = SYNC_PATHS.includes(location.pathname.replace(/\/+$/, ''));
    if (!onRoute) syncUi.dismissed = false;
    const want = syncUi.enabled && onRoute && !syncUi.dismissed;
    if (want && !syncUi.panel) mountPanel();
    else if (!want && syncUi.panel) unmountPanel();
    else if (want && syncUi.panel) {
      const theme = detectTheme();
      if (theme !== syncUi.panel.theme) {
        syncUi.panel.theme = theme;
        applyPalette(syncUi.panel.root, theme);
      }
    }
  }

  function applySyncSetting(enabled) {
    if (enabled === syncUi.enabled) return;
    syncUi.enabled = enabled;
    if (enabled) {
      ensureWatcher();
      scheduleCheck();
    } else {
      syncUi.dismissed = false;
      if (syncUi.panel) unmountPanel();
      releaseWatcher();
    }
  }

  function mountPanel() {
    if (!document.body) return;
    const theme = detectTheme();
    const { host, root } = makeHost(theme);
    const panel = h('div', 'panel');
    panel.setAttribute('role', 'region');
    panel.setAttribute('aria-label', 'xmarks sync');
    root.appendChild(panel);
    // Keep X's keyboard shortcuts from seeing keystrokes typed inside the panel.
    for (const type of ['keydown', 'keyup', 'keypress']) panel.addEventListener(type, (e) => e.stopPropagation());
    syncUi.panel = { host, root, panel, theme };
    if (!syncUi.run || syncUi.run.status !== 'running') {
      syncUi.resume = null;
      syncUi.view = 'idle';
      syncUi.undoResult = null;
    }
    renderPanel();
    loadStats();
  }

  function unmountPanel() {
    const run = syncUi.run;
    if (run && run.status === 'running') stopRun(run, 'stopped'); // flushes in the background
    if (syncUi.renderTimer) clearTimeout(syncUi.renderTimer);
    syncUi.renderTimer = 0;
    if (syncUi.panel) syncUi.panel.host.remove();
    syncUi.panel = null;
    syncUi.resume = null;
  }

  async function loadStats() {
    try {
      const [st, c] = await Promise.all([XM.getSyncState(), XM.countBookmarks()]);
      syncUi.stats = { fullImportDone: st.fullImportDone, lastRunAt: st.lastRunAt, total: c.total, unsorted: c.unsorted };
    } catch (err) {
      if (contextLost(err)) reportError(err);
    }
    if (syncUi.view === 'idle') renderPanel();
  }

  // ----- panel rendering (rebuilt from state; throttled for running counters) -----
  function scheduleRender() {
    if (syncUi.renderTimer || !syncUi.panel) return;
    syncUi.renderTimer = setTimeout(() => {
      syncUi.renderTimer = 0;
      renderPanel();
    }, 250);
  }

  function button(label, cls, onClick) {
    const b = h('button', 'pbtn' + (cls ? ' ' + cls : ''), label);
    b.type = 'button';
    b.addEventListener('click', onClick);
    return b;
  }

  function renderPanel() {
    const ui = syncUi.panel;
    if (!ui) return;
    const run = syncUi.run;
    const el = ui.panel;
    el.replaceChildren();

    const head = h('div', 'phead');
    head.appendChild(h('div', 'pbrand', 'xmarks'));
    const x = h('button', 'pclose', '×');
    x.type = 'button';
    x.setAttribute('aria-label', 'Hide');
    x.addEventListener('click', dismissPanel);
    head.appendChild(x);
    el.appendChild(head);

    const v = syncUi.view;
    if (v === 'idle') {
      const st = syncUi.stats;
      el.appendChild(h('div', 'ptitle', 'Sync bookmarks to xmarks'));
      let line = 'Never synced';
      if (st) {
        const counts = st.total ? ' · ' + fmt(st.total) + ' in xmarks · ' + fmt(st.unsorted) + ' unsorted' : '';
        line = st.lastRunAt ? 'Last sync ' + ago(st.lastRunAt) + counts : 'Never synced' + counts;
      }
      el.appendChild(h('div', 'psub', line));

      const label = h('label', 'pcheck');
      const cb = h('input');
      cb.type = 'checkbox';
      cb.checked = !!cache.syncRemoveFromX;
      cb.addEventListener('change', () => {
        cache.syncRemoveFromX = cb.checked;
        XM.setSettings({ syncRemoveFromX: cb.checked }).catch(reportError);
      });
      label.append(cb, h('span', null, 'Remove from X after saving'));
      el.appendChild(label);
      el.appendChild(h('div', 'phelp', 'Removes each post from X once it’s safely in xmarks. Can’t be undone on X. Max ' + REMOVE_CAP + ' per sync.'));

      const full = !(st && st.fullImportDone);
      const btns = h('div', 'pbtns');
      btns.appendChild(button(full ? 'Import all' : 'Sync new', 'primary', () => startSync()));
      el.appendChild(btns);
      if (!full) {
        const rs = button('Re-scan everything', '', () => startSync(false, true));
        rs.style.cssText = 'border:0;background:none;color:var(--secondary);font-size:13px;height:28px;padding:0 8px;margin:6px 0 0 -8px';
        el.appendChild(rs);
      }
    } else if (v === 'running' && run) {
      const paused = document.hidden;
      el.appendChild(
        h('div', 'ptitle', run.cleaning ? 'Removing leftovers from X… ' + fmt(run.pendingRemoval.size) + ' left' : paused ? 'Paused' : 'Scanning…')
      );
      let line = fmt(run.scanned) + ' seen · ' + fmt(run.added) + ' new';
      if (run.removeOn && run.removedFromX) line += ' · ' + fmt(run.removedFromX) + ' removed from X';
      el.appendChild(h('div', 'pline', line));
      el.appendChild(h('div', 'pbar' + (paused ? ' still' : '')));
      let sub = 'Keep this tab visible.';
      if (paused) sub = 'Paused, return to this tab to continue';
      else if (run.cleaning) sub = 'Keep this tab visible.';
      else {
        const eta = estimateLeft(run);
        if (eta) sub += ' ' + eta + ' left';
      }
      el.appendChild(h('div', 'psub', sub));
      if (run.capHit) el.appendChild(h('div', 'psub', CAP_MSG));
      const btns = h('div', 'pbtns');
      btns.appendChild(button('Stop', '', () => stopRun(run, 'stopped')));
      el.appendChild(btns);
    } else if (v === 'done' || v === 'stopped') {
      const n = run ? run.added : 0;
      let head1;
      if (v === 'stopped') head1 = 'Stopped. Added ' + fmt(n) + ' post' + (n === 1 ? '' : 's') + ' to xmarks.';
      else if (n === 0) head1 = 'Already up to date.';
      else head1 = 'Added ' + fmt(n) + ' post' + (n === 1 ? '' : 's') + ' to xmarks.';
      el.appendChild(h('div', 'ptitle', head1));
      if (run && run.removedFromX > 0) {
        el.appendChild(h('div', 'pline', 'Removed ' + fmt(run.removedFromX) + ' from X.'));
      }
      if (run && run.leftOnX > 0) {
        el.appendChild(h('div', 'psub', fmt(run.leftOnX) + ' couldn’t be removed from X. Run Sync again to retry.'));
      }
      if (run && run.capHit) el.appendChild(h('div', 'psub', CAP_MSG));
      if (run && v === 'done' && run.mode === 'full' && run.removedFromX === 0) {
        el.appendChild(h('div', 'psub', CLEAR_ALL_MSG));
      }
      const btns = h('div', 'pbtns');
      btns.appendChild(
        button('Sort now →', 'primary', () => {
          try {
            chrome.runtime.sendMessage({ type: 'open-library', hash: 'sort' });
          } catch (err) {
            reportError(err);
          }
        })
      );
      if (n > 0) btns.appendChild(button('Undo', '', () => undoSync(run)));
      el.appendChild(btns);
    } else if (v === 'undone') {
      const r = syncUi.undoResult || { removed: 0, keptSorted: 0 };
      el.appendChild(h('div', 'ptitle', 'Removed ' + fmt(r.removed) + ' · kept ' + fmt(r.keptSorted) + ' you’d sorted'));
      el.appendChild(h('div', 'psub', 'They’re still bookmarked on X, so the next sync will bring them back.'));
      const btns = h('div', 'pbtns');
      btns.appendChild(button('Done', '', () => resetToIdle()));
      el.appendChild(btns);
    } else if (v === 'refused') {
      el.appendChild(h('div', 'ptitle', 'Not the Bookmarks list'));
      el.appendChild(h('div', 'pline', 'No bookmarked posts found here. Open the Bookmarks tab (History → Bookmarks on newer X) and try again.'));
      const btns = h('div', 'pbtns');
      btns.appendChild(button('OK', '', () => resetToIdle()));
      el.appendChild(btns);
    } else if (v === 'stalled') {
      el.appendChild(h('div', 'ptitle', 'X stopped loading more posts.'));
      el.appendChild(h('div', 'pline', 'Saved ' + fmt(run ? run.added : 0) + ' so far. Scroll a little and press Retry, or try again in a few minutes.'));
      const btns = h('div', 'pbtns');
      btns.appendChild(button('Retry', 'primary', () => startSync(true)));
      el.appendChild(btns);
    } else if (v === 'error') {
      el.appendChild(h('div', 'ptitle', 'Sync stopped'));
      el.appendChild(h('div', 'pline', (syncUi.errMsg || 'Something went wrong.') + ' Progress is saved.'));
      const btns = h('div', 'pbtns');
      btns.appendChild(button('Retry', 'primary', () => startSync(true)));
      el.appendChild(btns);
    }
  }

  function estimateLeft(run) {
    if (run.mode !== 'full' || run.scanned < 50) return '';
    const total = run.totalHint || 0;
    const elapsed = (Date.now() - run.t0 - run.pausedMs) / 1000;
    if (elapsed < 10 || total <= run.scanned) return '';
    const rate = run.scanned / elapsed;
    const secs = (total - run.scanned) / rate;
    if (!Number.isFinite(secs)) return '';
    return secs < 90 ? '~1 min' : '~' + Math.round(secs / 60) + ' min';
  }

  function dismissPanel() {
    syncUi.dismissed = true;
    unmountPanel(); // stops + flushes a running scan first
  }

  function resetToIdle() {
    syncUi.view = 'idle';
    syncUi.undoResult = null;
    renderPanel();
    loadStats();
  }

  async function undoSync(run) {
    if (!run) return;
    try {
      syncUi.undoResult = await XM.undoImportRun(run.id);
      syncUi.view = 'undone';
      renderPanel();
      loadStats();
    } catch (err) {
      reportError(err);
    }
  }

  // ----- scanner -----
  const visWaiters = new Set();
  document.addEventListener('visibilitychange', () => {
    const run = syncUi.run;
    if (document.hidden && run) run.sawHidden = true;
    if (!document.hidden) for (const fn of Array.from(visWaiters)) fn();
    if (run && run.status === 'running') scheduleRender();
  });

  function sleep(run, ms) {
    return new Promise((resolve) => {
      let t = 0;
      const done = () => {
        clearTimeout(t);
        run.wakers.delete(done);
        resolve();
      };
      t = setTimeout(done, ms);
      run.wakers.add(done);
    });
  }

  function wakeAll(run) {
    for (const fn of Array.from(run.wakers)) fn();
    for (const fn of Array.from(visWaiters)) fn();
  }

  async function waitVisible(run) {
    if (!document.hidden) return;
    const t = Date.now();
    scheduleRender();
    await new Promise((resolve) => {
      const done = () => {
        visWaiters.delete(done);
        run.wakers.delete(done);
        resolve();
      };
      visWaiters.add(done);
      run.wakers.add(done);
      if (!document.hidden) done();
    });
    run.pausedMs += Date.now() - t;
    scheduleRender();
  }

  function newRunState(id, mode, resume, removeOn, totalHint) {
    return {
      id,
      mode,
      status: 'running', // running | done | stopped | stalled | error
      active: true,
      finishing: false,
      anchorT: resume ? resume.anchorT : Date.now(),
      counter: resume ? resume.counter : 0, // running orderIndex
      t0: Date.now(),
      pausedMs: 0,
      totalHint,
      seen: new Set(),
      pending: [],
      scanned: 0,
      added: 0,
      removedFromX: 0,
      pendingRemoval: new Set(),
      cleaning: false,
      leftOnX: 0,
      nudged: false,
      capHit: false,
      removeOn,
      knownStreak: 0,
      noNew: 0,
      errSteps: 0,
      sawHidden: false,
      wakers: new Set(),
      flushP: Promise.resolve(),
    };
  }

  async function startSync(isRetry, forceFull) {
    if (syncUi.run && syncUi.run.status === 'running') return;
    try {
      const [st, s, c] = await Promise.all([XM.getSyncState(), XM.getSettings(), XM.countBookmarks()]);
      const keepFull = forceFull || (isRetry && syncUi.run && syncUi.run.mode === 'full');
      const mode = st.fullImportDone && !keepFull ? 'incremental' : 'full';
      const resume = isRetry && mode === 'full' ? syncUi.resume : null;
      let eligible = primaryArticles().length > 0;
      for (let i = 0; i < 10 && !eligible; i++) {
        await new Promise((r) => setTimeout(r, 500));
        eligible = primaryArticles().length > 0;
      }
      if (!eligible) {
        syncUi.view = 'refused';
        renderPanel();
        return;
      }
      const runId = await XM.startRun(mode);
      const run = newRunState(runId, mode, resume, s.syncRemoveFromX === true, c.total);
      syncUi.run = run;
      syncUi.resume = null;
      syncUi.view = 'running';
      renderPanel();
      if (!resume) {
        window.scrollTo(0, 0);
        await sleep(run, 700);
      }
      scanLoop(run); // intentionally not awaited
    } catch (err) {
      if (contextLost(err)) reportError(err);
      else {
        syncUi.errMsg = 'Couldn’t start.';
        syncUi.view = 'error';
        renderPanel();
      }
    }
  }

  function stopRun(run, status) {
    if (!run || run.status !== 'running' || !run.active) return;
    run.stopStatus = status;
    run.active = false;
    wakeAll(run);
  }

  async function scanLoop(run) {
    let lastStep = 0;
    let endStatus = 'stopped';
    let errMsg = '';
    try {
      while (run.active) {
        if (document.hidden) {
          await waitVisible(run);
          continue;
        }
        const gap = 900 + Math.random() * 400;
        const wait = lastStep + gap - Date.now();
        if (wait > 0) await sleep(run, wait);
        if (!run.active) break;
        if (document.hidden) continue;
        lastStep = Date.now();

        let outcome;
        try {
          outcome = await scanStep(run);
          run.errSteps = 0;
        } catch (err) {
          run.errSteps++;
          if (contextLost(err) || run.errSteps >= 3) {
            endStatus = 'error';
            errMsg = contextLost(err) ? 'The extension was reloaded; reload this page.' : 'Couldn’t read X’s page.';
            break;
          }
          continue;
        }
        scheduleRender();
        if (outcome === 'known-streak') {
          endStatus = 'done';
          break;
        }
        if (run.noNew > 0 && xErrorCell()) {
          endStatus = 'stalled';
          break;
        }
        if (run.noNew >= NO_NEW_STEPS) {
          if (!run.nudged) {
            // Removals can empty the visible list: nudge X's loader once before deciding.
            run.nudged = true;
            const el = document.documentElement;
            window.scrollTo(0, Math.max(el.scrollHeight, document.body.scrollHeight));
            window.scrollBy(0, -200);
            await sleep(run, 400);
            window.scrollTo(0, Math.max(el.scrollHeight, document.body.scrollHeight));
            await sleep(run, 1500);
            if (hasUnseen(run)) {
              run.noNew = 0;
              run.nudged = false;
              continue;
            }
          }
          // "done" needs the END to be visible: final wait with no growth, last article fully on screen.
          const sh = () => Math.max(document.documentElement.scrollHeight, document.body ? document.body.scrollHeight : 0);
          const h0 = sh();
          window.scrollTo(0, h0);
          await sleep(run, 3000);
          if (!run.active) break;
          if (sh() > h0 || hasUnseen(run)) {
            run.noNew = 0;
            run.nudged = false;
            continue;
          }
          window.scrollTo(0, sh());
          const arts = primaryArticles();
          const last = arts.length ? arts[arts.length - 1] : null;
          let endVisible = false;
          if (last) {
            const r = last.getBoundingClientRect();
            endVisible = r.bottom <= window.innerHeight + 2 && r.top < window.innerHeight && r.bottom > 0;
          }
          const atBottom = window.scrollY + window.innerHeight >= sh() - 50;
          endStatus = atBottom && endVisible && !loadingVisible() && !xErrorCell() ? 'done' : 'stalled';
          break;
        }
      }
    } catch (err) {
      endStatus = 'error';
      errMsg = 'Unexpected error.';
    }
    if (!run.active) endStatus = run.stopStatus || 'stopped';
    await finishScan(run, endStatus, errMsg);
  }

  async function finishScan(run, endStatus, errMsg) {
    let status = endStatus;
    // Final flush (a failure here downgrades a clean finish to an error).
    try {
      await flush(run);
    } catch (err) {
      if (status === 'done') status = 'error';
      if (!errMsg) errMsg = contextLost(err) ? 'The extension was reloaded; reload this page.' : 'Couldn’t save to xmarks.';
    }
    if (status === 'done' && run.removeOn && run.pendingRemoval.size && !run.capHit && run.errSteps === 0) {
      run.cleaning = true;
      scheduleRender();
      try {
        for (let pass = 0; pass < 2 && run.active && run.pendingRemoval.size && !run.capHit; pass++) {
          await cleanupPass(run);
        }
      } catch (_) {}
      run.cleaning = false;
    }
    run.leftOnX = run.removeOn ? run.pendingRemoval.size : 0;
    run.active = false;
    run.finishing = false;
    run.status = status;
    if ((status === 'stalled' || status === 'stopped' || status === 'error') && run.mode === 'full') {
      syncUi.resume = { anchorT: run.anchorT, counter: run.counter };
    }
    try {
      await XM.finishRun(run.id, {
        status,
        scanned: run.scanned,
        added: run.added,
        removedFromX: run.removedFromX,
        leftOnX: run.leftOnX,
      });
    } catch (_) {}
    if (syncUi.run === run && syncUi.panel) {
      syncUi.view = status;
      syncUi.errMsg = errMsg;
      renderPanel();
      loadStats();
    }
  }

  function waitForNew(run, ms) {
    return new Promise((resolve) => {
      const col = primaryColumn() || document.body;
      let timer = 0;
      let sched = false;
      let mo = null;
      const done = () => {
        clearTimeout(timer);
        if (mo) mo.disconnect();
        run.wakers.delete(done);
        resolve();
      };
      mo = new MutationObserver(() => {
        if (sched) return;
        sched = true;
        requestAnimationFrame(() => {
          sched = false;
          if (hasUnseen(run)) done();
        });
      });
      mo.observe(col, { childList: true, subtree: true });
      timer = setTimeout(done, ms);
      run.wakers.add(done);
    });
  }

  // X's load-failure cell: a visible button below the last article, outside any article. Never clicked.
  function xErrorCell() {
    const col = primaryColumn();
    if (!col) return false;
    const arts = primaryArticles();
    if (!arts.length) return false;
    const lastBottom = arts[arts.length - 1].getBoundingClientRect().bottom;
    for (const b of col.querySelectorAll('button, [role="button"]')) {
      if (b.closest('article, [role="article"]') || !isVisible(b)) continue;
      if (b.getBoundingClientRect().top >= lastBottom - 1) return true;
    }
    return false;
  }

  function hasUnseen(run) {
    for (const a of primaryArticles()) {
      const l = findStatusLink(a);
      if (l && !run.seen.has(l.id)) return true;
    }
    return false;
  }

  // One scan step: collect, scrape, buffer, scroll, wait. Returns 'known-streak' to end an incremental run.
  async function scanStep(run) {
    if (run.sawHidden) {
      run.sawHidden = false;
      run.noNew = 0; // a throttled background tab says nothing about the list ending
    }
    const articles = primaryArticles();
    const fresh = []; // { id, article }
    const inStep = new Set();
    for (const a of articles) {
      const l = findStatusLink(a);
      if (!l || run.seen.has(l.id) || inStep.has(l.id)) continue;
      inStep.add(l.id);
      fresh.push({ id: l.id, article: a });
    }
    if (fresh.length) {
      run.noNew = 0;
      const known = await XM.hasBookmarks(fresh.map((f) => f.id));
      for (const f of fresh) run.seen.add(f.id); // only after the lookup succeeded
      for (const f of fresh) {
        const orderIndex = run.counter++;
        run.scanned++;
        if (known.has(f.id)) {
          run.knownStreak++;
          continue;
        }
        run.knownStreak = 0;
        const rec = scrapeArticle(f.article);
        if (!rec || rec.id !== f.id) continue;
        rec.savedAt = Math.max(1, run.anchorT - orderIndex);
        rec.tagIds = [];
        run.pending.push(rec);
      }
      if (run.pending.length >= FLUSH_AT || (run.removeOn && run.pending.length)) await flush(run);
      if (run.removeOn) await removeStepPosts(run, fresh.map((f) => f.id));
      if (run.mode === 'incremental' && run.knownStreak >= KNOWN_STREAK_STOP) return 'known-streak';
    } else {
      run.noNew++;
    }

    // Scroll: last article to the bottom of the viewport; go to the page bottom once things look stuck.
    // Only scroll when the re-queried DOM has no unseen articles (a shifted list may have pulled some in).
    if (run.active && hasUnseen(run)) return 'ok';
    if (run.active) {
      if (run.noNew >= 2) {
        const doc = document.scrollingElement || document.documentElement;
        window.scrollTo(0, Math.max(doc.scrollHeight, document.body ? document.body.scrollHeight : 0));
      } else {
        const cur = primaryArticles(); // re-query: removals may have detached the old refs
        if (cur.length) cur[cur.length - 1].scrollIntoView({ block: 'end' });
      }
      await waitForNew(run, 3000);
    }
    return 'ok';
  }

  // Serialised: writes the pending buffer, queues confirmed ids for removal, saves live counters.
  function flush(run) {
    const p = run.flushP.then(() => doFlush(run));
    run.flushP = p.catch(() => {});
    return p;
  }

  async function doFlush(run) {
    const batch = run.pending.splice(0);
    if (batch.length) {
      let res;
      try {
        res = await XM.addSyncedBookmarks(batch, run.id);
      } catch (err) {
        run.pending.unshift(...batch); // keep them for the next flush
        throw err;
      }
      const added = res.added;
      run.added += added.length;
    }
    await XM.updateSyncState({
      run: { id: run.id, scanned: run.scanned, added: run.added, removedFromX: run.removedFromX, status: 'running' },
    });
    scheduleRender();
  }

  // ----- remove from X (opt-in, paced, capped) -----
  // Runs inline in the scan step, before scrolling further, for the posts first seen in that step.
  // Target: every scanned post that is confirmed present in xmarks (verified right before clicking).
  function clickRemove(article) {
    const btn = ownBookmarkBtn(article);
    if (!btn || bookmarkBtnState(btn) !== true) return false;
    btn.click(); // untrusted: our own click listener ignores it
    return true;
  }

  function afterRemoval(run, id) {
    run.pendingRemoval.delete(id);
    run.removedFromX++;
    if (run.removedFromX >= REMOVE_CAP) run.capHit = true;
    scheduleRender();
    return sleep(run, 1500 + Math.random() * 500);
  }

  async function removeStepPosts(run, ids) {
    if (!run.removeOn || !ids.length) return;
    const confirmed = await XM.hasBookmarks(ids);
    for (const id of ids) {
      if (!run.active || run.errSteps > 0) return;
      if (run.removedFromX >= REMOVE_CAP) {
        run.capHit = true;
        return;
      }
      if (!confirmed.has(id)) continue;
      if (document.hidden) {
        await waitVisible(run);
        if (!run.active) return;
      }
      let clicked = false;
      for (const a of primaryArticles()) { // fresh query: earlier clicks shift the list
        const l = findStatusLink(a);
        if (!l || l.id !== id) continue;
        clicked = clickRemove(a);
        break;
      }
      if (clicked) await afterRemoval(run, id);
      else run.pendingRemoval.add(id); // scrolled/virtualised away; cleanup pass retries
    }
  }

  // After a clean end: walk the list again from the top and remove leftovers.
  async function cleanupPass(run) {
    window.scrollTo(0, 0);
    await sleep(run, 1500);
    const walked = new Set();
    let noNew = 0;
    while (run.active && run.pendingRemoval.size && !run.capHit && noNew < NO_NEW_STEPS) {
      if (document.hidden) {
        await waitVisible(run);
        continue;
      }
      let fresh = 0;
      for (const a of primaryArticles()) {
        if (!run.active || run.capHit) break;
        const l = findStatusLink(a);
        if (!l) continue;
        if (!walked.has(l.id)) {
          walked.add(l.id);
          fresh++;
        }
        if (!run.pendingRemoval.has(l.id)) continue;
        const ok = await XM.hasBookmarks([l.id]);
        if (!ok.has(l.id)) {
          run.pendingRemoval.delete(l.id);
          continue;
        }
        if (clickRemove(a)) await afterRemoval(run, l.id);
      }
      noNew = fresh ? 0 : noNew + 1;
      scheduleRender();
      const cur = primaryArticles();
      if (noNew >= 2) window.scrollTo(0, Math.max(document.documentElement.scrollHeight, document.body.scrollHeight));
      else if (cur.length) cur[cur.length - 1].scrollIntoView({ block: 'end' });
      await sleep(run, 1500 + Math.random() * 400);
    }
  }


  try {
    chrome.storage.onChanged.addListener((changes, areaName) => {
      if (areaName !== 'local' || !changes.settings) return;
      const nv = changes.settings.newValue;
      cache.loaded = true;
      cache.xmarksOnly = !!(nv && nv.xmarksOnly === true);
      cache.syncRemoveFromX = !!(nv && nv.syncRemoveFromX === true);
      applySidebarSetting(!(nv && nv.showSidebarButton === false));
      applySyncSetting(!(nv && nv.syncBanner === false));
    });
  } catch (_) {}

  XM.getSettings()
    .then((s) => {
      cache.loaded = true;
      cache.xmarksOnly = s.xmarksOnly === true;
      cache.syncRemoveFromX = s.syncRemoveFromX === true;
      applySidebarSetting(s.showSidebarButton !== false);
      applySyncSetting(s.syncBanner !== false);
    })
    .catch(() => {});

  // Mirror X's theme on load.
  mirrorTheme(detectTheme());
})();
