'use strict';
// Library page. No network; all data goes in via textContent / attributes
// after passing through XM_STORE.isSafeUrl.
(function () {
  const XM = globalThis.XM_STORE;
  const SVGNS = 'http://www.w3.org/2000/svg';
  const CHUNK = 50;
  const MAX_IMPORT = XM.LIMITS.importBytes;

  const S = {
    tags: [],
    bms: [],
    settings: { loadMedia: true, showSidebarButton: true, xmarksOnly: false, theme: null, xTheme: null },
    filter: 'all', // 'all' | 'unsorted' | <tagId>
    query: '',
    view: 'list',
    navEdit: null, // null | 'new' | <tagId>
    list: [],
    shown: 0,
  };

  const $ = (id) => document.getElementById(id);
  const feed = $('feed');
  const sentinel = $('sentinel');

  // ---------- helpers ----------
  function h(tag, cls, text) {
    const el = document.createElement(tag);
    if (cls) el.className = cls;
    if (text != null) el.textContent = text;
    return el;
  }

  const ICONS = {
    all: 'M6 4h12a1 1 0 0 1 1 1v16l-7-4-7 4V5a1 1 0 0 1 1-1z',
    unsorted: 'M4 13l2-7h12l2 7v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1zM4 13h5l1 2h4l1-2h5',
    tag: 'M3 3h8l10 10-8 8L3 11zM7.5 7.5h.01',
    plus: 'M12 5v14M5 12h14',
    more: 'M5 12h.01M12 12h.01M19 12h.01',
    trash: 'M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3',
    edit: 'M3 3h8l10 10-8 8L3 11zM7.5 7.5h.01',
    rename: 'M4 20h4L19 9l-4-4L4 16zM13 7l4 4',
    external: 'M14 4h6v6M20 4l-9 9M18 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5',
  };
  const CHECK = 'M9.64 18.952l-5.55-4.861 1.317-1.504 3.951 3.459 8.459-10.948L19.4 6.32 9.64 18.952z';

  function icon(d, size, o) {
    const opts = o || {};
    const s = document.createElementNS(SVGNS, 'svg');
    s.setAttribute('viewBox', '0 0 24 24');
    s.setAttribute('width', String(size));
    s.setAttribute('height', String(size));
    s.setAttribute('aria-hidden', 'true');
    const p = document.createElementNS(SVGNS, 'path');
    p.setAttribute('d', d);
    if (opts.fill) {
      p.setAttribute('fill', 'currentColor');
    } else {
      p.setAttribute('fill', 'none');
      p.setAttribute('stroke', 'currentColor');
      p.setAttribute('stroke-width', opts.thick ? '3' : '2');
      p.setAttribute('stroke-linecap', 'round');
      p.setAttribute('stroke-linejoin', 'round');
    }
    s.appendChild(p);
    return s;
  }

  function plural(n, one, many) {
    return n.toLocaleString() + ' ' + (n === 1 ? one : many);
  }

  function tagById(id) {
    return S.tags.find((t) => t.id === id) || null;
  }

  function validTagIds(bm) {
    return bm.tagIds.filter((id) => tagById(id));
  }

  function bmUrl(bm) {
    if (XM.isSafeUrl(bm.url)) return bm.url;
    const fallback = 'https://x.com/i/status/' + bm.id;
    return XM.isSafeUrl(fallback) ? fallback : '';
  }

  function fmtDate(iso) {
    if (!iso) return '';
    const d = new Date(iso);
    if (!Number.isFinite(d.getTime())) return '';
    const sameYear = d.getFullYear() === new Date().getFullYear();
    return d.toLocaleDateString(undefined, sameYear ? { month: 'short', day: 'numeric' } : { month: 'short', day: 'numeric', year: 'numeric' });
  }

  // ---------- toast ----------
  let toastTimer = 0;
  function toast(message, action) {
    const box = $('toasts');
    clearTimeout(toastTimer);
    box.replaceChildren();
    const t = h('div', 'toast');
    t.appendChild(h('span', null, message));
    if (action) {
      const b = h('button', null, action.label);
      b.type = 'button';
      b.addEventListener('click', () => {
        box.replaceChildren();
        action.run();
      });
      t.appendChild(b);
    }
    box.appendChild(t);
    toastTimer = setTimeout(() => box.replaceChildren(), action ? 6000 : 3000);
  }

  function fail(err) {
    toast(String((err && err.message) || 'Something went wrong'));
  }

  // ---------- generic popover menu ----------
  function openMenu(rect, build, cls) {
    const backdrop = h('div', 'menu-backdrop');
    const menu = h('div', 'menu' + (cls ? ' ' + cls : ''));
    document.body.append(backdrop, menu);
    let closed = false;
    function close() {
      if (closed) return;
      closed = true;
      backdrop.remove();
      menu.remove();
      document.removeEventListener('keydown', onKey, true);
      window.removeEventListener('resize', close);
    }
    function onKey(e) {
      if (e.key === 'Escape') {
        e.stopPropagation();
        close();
      }
    }
    document.addEventListener('keydown', onKey, true);
    window.addEventListener('resize', close);
    backdrop.addEventListener('mousedown', (e) => {
      e.preventDefault();
      close();
    });
    backdrop.addEventListener('wheel', (e) => e.preventDefault(), { passive: false });
    backdrop.addEventListener('contextmenu', (e) => e.preventDefault());
    build(menu, close);

    const margin = 8;
    const mw = menu.offsetWidth;
    const mh = menu.offsetHeight;
    const below = window.innerHeight - rect.bottom - margin;
    const flip = below < mh && rect.top - margin > below;
    let left = rect.right - mw;
    left = Math.max(margin, Math.min(left, window.innerWidth - mw - margin));
    menu.style.left = left + 'px';
    if (flip) {
      menu.classList.add('above');
      menu.style.bottom = window.innerHeight - rect.top + 4 + 'px';
    } else {
      menu.style.top = Math.max(margin, rect.bottom + 4) + 'px';
    }
    return close;
  }

  // ---------- tag picker popover (page-native twin of the in-page picker) ----------
  function openTagPicker(rect, bm) {
    const selected = new Set(bm.tagIds);
    const tags = S.tags.slice();
    let query = '';
    let hl = -1;
    let items = [];
    let saving = Promise.resolve();

    openMenu(
      rect,
      (menu, close) => {
        const head = h('div', 'pk-head', 'Add to category');
        const sw = h('div', 'pk-searchwrap');
        const input = h('input', 'pk-input');
        input.type = 'text';
        input.placeholder = 'Search or create';
        input.maxLength = 80;
        input.autocomplete = 'off';
        input.spellcheck = false;
        input.setAttribute('aria-label', 'Search or create category');
        sw.appendChild(input);
        const list = h('div', 'pk-list');
        const foot = h('div', 'pk-foot');
        const done = h('button', 'pk-done', 'Done');
        done.type = 'button';
        done.addEventListener('click', close);
        foot.appendChild(done);
        menu.classList.add('picker');
        menu.append(head, sw, list, foot);

        const collapse = (s) => s.replace(/\s+/g, ' ').trim();

        function computeItems() {
          const q = collapse(query).toLowerCase();
          const out = tags.filter((t) => !q || t.name.toLowerCase().includes(q)).map((t) => ({ type: 'tag', tag: t }));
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
            list.appendChild(h('div', 'pk-empty', 'No categories yet. Type a name to create one.'));
            return;
          }
          let n = 0;
          items.forEach((it, i) => {
            const row = h('button', 'pk-row' + (i === hl ? ' hl' : ''));
            row.type = 'button';
            if (it.type === 'tag') {
              n++;
              row.appendChild(h('span', 'pk-hint', n <= 9 ? String(n) : ''));
              row.appendChild(h('span', 'pk-name', it.tag.name));
              if (selected.has(it.tag.id)) row.appendChild(icon(CHECK, 20, { fill: true }));
            } else {
              row.appendChild(icon(ICONS.plus, 16));
              row.appendChild(h('span', 'pk-name', 'Create “' + it.name + '”'));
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
          saving = saving.then(() => XM.setBookmarkTags(bm.id, ids)).catch(fail);
        }

        async function activate(it) {
          if (it.type === 'tag') {
            if (selected.has(it.tag.id)) selected.delete(it.tag.id);
            else selected.add(it.tag.id);
          } else {
            let tag = null;
            try {
              tag = await XM.createTag(it.name);
            } catch (err) {
              fail(err);
            }
            if (!tag) return;
            if (!tags.some((t) => t.id === tag.id)) tags.push(tag);
            selected.add(tag.id);
            query = '';
            input.value = '';
            hl = -1;
          }
          persist();
          renderList();
          input.focus();
        }

        menu.addEventListener('keydown', (e) => {
          if (e.isComposing) return;
          const k = e.key;
          if (k === 'ArrowDown' || k === 'ArrowUp') {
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
        input.addEventListener('input', () => {
          query = input.value;
          hl = collapse(query) ? 0 : -1;
          renderList();
        });

        renderList();
        // Focus after the menu is positioned and visible.
        setTimeout(() => input.focus(), 0);
      },
      'picker'
    );
  }

  // ---------- data ----------
  function indexBm(bm) {
    bm._h = [bm.text, bm.authorName, bm.authorHandle, bm.quoted ? bm.quoted.text : '', bm.quoted ? bm.quoted.authorHandle : '']
      .join('\n')
      .toLowerCase();
  }

  async function load() {
    await XM.ensureDefaults();
    const [tags, bms, settings] = await Promise.all([XM.getTags(), XM.listBookmarks(), XM.getSettings()]);
    S.tags = tags;
    S.bms = bms;
    bms.forEach(indexBm);
    S.settings = settings;
  }

  function applyTheme() {
    const t = S.settings.theme || S.settings.xTheme || (matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light');
    document.documentElement.dataset.theme = t;
  }

  function filtered() {
    let list = S.bms;
    if (S.filter === 'unsorted') list = list.filter((b) => validTagIds(b).length === 0);
    else if (S.filter !== 'all') list = list.filter((b) => b.tagIds.includes(S.filter));
    const words = S.query.toLowerCase().split(/\s+/).filter(Boolean);
    if (words.length) list = list.filter((b) => words.every((w) => b._h.includes(w)));
    return list;
  }

  // ---------- hash routing ----------
  function parseHash() {
    const hash = location.hash.slice(1);
    if (hash === 'unsorted') return 'unsorted';
    const m = /^tag=([A-Za-z0-9_-]{1,64})$/.exec(hash);
    return m ? m[1] : 'all';
  }
  function hashFor(filter) {
    if (filter === 'all') return '#all';
    if (filter === 'unsorted') return '#unsorted';
    return '#tag=' + filter;
  }
  function setFilter(f) {
    if (hashFor(f) === location.hash) return;
    location.hash = hashFor(f);
  }
  function syncFilterFromHash() {
    let f = parseHash();
    if (f !== 'all' && f !== 'unsorted' && !tagById(f)) f = 'all';
    S.filter = f;
  }

  // ---------- nav ----------
  function counts() {
    const byTag = new Map();
    let unsorted = 0;
    for (const b of S.bms) {
      const ids = validTagIds(b);
      if (!ids.length) unsorted++;
      for (const id of ids) byTag.set(id, (byTag.get(id) || 0) + 1);
    }
    return { all: S.bms.length, unsorted, byTag };
  }

  function navItem(key, label, iconPath, count, tag) {
    const wrap = h('div', 'nav-item' + (S.filter === key ? ' active' : '') + (tag ? ' has-more' : ''));
    const main = h('button', 'nav-main');
    main.type = 'button';
    main.title = label;
    main.appendChild(icon(iconPath, 26));
    main.appendChild(h('span', 'label', label));
    main.appendChild(h('span', 'count', count ? count.toLocaleString() : ''));
    if (S.filter === key) main.setAttribute('aria-current', 'page');
    main.addEventListener('click', () => setFilter(key));
    wrap.appendChild(main);
    if (tag) {
      const more = h('button', 'nav-more');
      more.type = 'button';
      more.title = 'More';
      more.setAttribute('aria-label', 'More actions for ' + label);
      more.appendChild(icon(ICONS.more, 20, { thick: true }));
      more.addEventListener('click', (e) => {
        e.stopPropagation();
        openMenu(more.getBoundingClientRect(), (menu, close) => {
          const ren = h('button', 'menu-item');
          ren.type = 'button';
          ren.append(icon(ICONS.rename, 20), h('span', null, 'Rename'));
          ren.addEventListener('click', () => {
            close();
            S.navEdit = tag.id;
            renderNav();
          });
          const del = h('button', 'menu-item danger');
          del.type = 'button';
          del.append(icon(ICONS.trash, 20), h('span', null, 'Delete'));
          del.addEventListener('click', async () => {
            close();
            if (!confirm('Delete category "' + tag.name + '"? Bookmarks stay in your library.')) return;
            try {
              await XM.deleteTag(tag.id);
              if (S.filter === tag.id) setFilter('all');
            } catch (err) {
              fail(err);
            }
          });
          menu.append(ren, del);
        });
      });
      wrap.appendChild(more);
    }
    return wrap;
  }

  function editRow(initial, onCommit) {
    const wrap = h('div', 'nav-item');
    const row = h('div', 'nav-edit');
    row.appendChild(icon(ICONS.tag, 26));
    const input = h('input');
    input.type = 'text';
    input.value = initial;
    input.maxLength = XM.LIMITS.tagName;
    input.placeholder = 'Category name';
    input.setAttribute('aria-label', 'Category name');
    let finished = false;
    const finish = async (commit) => {
      if (finished) return;
      finished = true;
      const v = input.value;
      S.navEdit = null;
      if (commit && v.trim()) {
        try {
          await onCommit(v);
        } catch (err) {
          fail(err);
        }
      }
      renderNav();
    };
    input.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') {
        e.preventDefault();
        finish(true);
      } else if (e.key === 'Escape') {
        e.preventDefault();
        finish(false);
      }
    });
    input.addEventListener('blur', () => finish(false));
    row.appendChild(input);
    wrap.appendChild(row);
    setTimeout(() => {
      input.focus();
      input.select();
    }, 0);
    return wrap;
  }

  function renderNav() {
    const nav = $('nav');
    const c = counts();
    const frag = document.createDocumentFragment();
    frag.appendChild(navItem('all', 'All', ICONS.all, c.all));
    frag.appendChild(navItem('unsorted', 'Unsorted', ICONS.unsorted, c.unsorted));
    for (const tag of S.tags) {
      if (S.navEdit === tag.id) {
        frag.appendChild(
          editRow(tag.name, async (v) => {
            const r = await XM.renameTag(tag.id, v);
            if (!r) toast('That name is already taken');
          })
        );
      } else {
        frag.appendChild(navItem(tag.id, tag.name, ICONS.tag, c.byTag.get(tag.id) || 0, tag));
      }
    }
    if (S.navEdit === 'new') {
      frag.appendChild(
        editRow('', async (v) => {
          const t = await XM.createTag(v);
          if (t) setFilter(t.id);
        })
      );
    } else {
      const wrap = h('div', 'nav-item');
      const b = h('button', 'nav-main new');
      b.type = 'button';
      b.title = 'New category';
      b.appendChild(icon(ICONS.plus, 26));
      b.appendChild(h('span', 'label', 'New category'));
      b.appendChild(h('span', 'count', ''));
      b.addEventListener('click', () => {
        S.navEdit = 'new';
        renderNav();
      });
      wrap.appendChild(b);
      frag.appendChild(wrap);
    }
    nav.replaceChildren(frag);
  }

  // ---------- media ----------
  function placeholder(cls, text) {
    return h('div', cls, text);
  }

  function makeImg(url, cls, alt, phCls) {
    if (!S.settings.loadMedia) return placeholder(phCls, 'Image (previews off)');
    if (!XM.isSafeUrl(url)) return placeholder(phCls, 'Image unavailable');
    const img = document.createElement('img');
    img.referrerPolicy = 'no-referrer';
    img.loading = 'lazy';
    img.decoding = 'async';
    if (cls) img.className = cls;
    img.alt = alt || '';
    img.addEventListener('error', () => img.replaceWith(placeholder(phCls, 'Image unavailable')), { once: true });
    img.src = url;
    return img;
  }

  function mediaCell(m) {
    const cell = h('div', 'cell');
    cell.appendChild(makeImg(m.url, '', m.kind === 'video' ? 'Video preview' : 'Image', 'mph'));
    if (m.kind === 'video') cell.appendChild(h('div', 'play', '▶'));
    return cell;
  }

  function mediaBlock(media) {
    if (!media.length) return null;
    const shown = media.slice(0, 4);
    const box = h('div', 'media m' + shown.length);
    for (const m of shown) box.appendChild(mediaCell(m));
    return box;
  }

  function avatar(bm) {
    if (S.settings.loadMedia && XM.isSafeUrl(bm.avatarUrl)) return makeImg(bm.avatarUrl, 'avatar', '', 'avatar ph');
    return h('div', 'avatar ph');
  }

  // ---------- cards ----------
  function listCard(bm) {
    const card = h('article', 'card');
    const ac = h('div', 'avatar-col');
    ac.appendChild(avatar(bm));
    const body = h('div', 'card-body');

    const meta = h('div', 'meta');
    meta.appendChild(h('span', 'name', bm.authorName || bm.authorHandle || 'Unknown'));
    if (bm.authorHandle) meta.appendChild(h('span', 'handle', bm.authorHandle));
    const date = fmtDate(bm.postedAt);
    if (date) {
      meta.appendChild(h('span', 'dot', '·'));
      const d = h('span', 'date', date);
      d.title = new Date(bm.postedAt).toLocaleString();
      meta.appendChild(d);
    }
    body.appendChild(meta);
    if (bm.text) body.appendChild(h('div', 'text', bm.text));

    const mb = mediaBlock(bm.media);
    if (mb) body.appendChild(mb);

    if (bm.quoted) {
      const q = h('div', 'quoted');
      if (bm.quoted.authorHandle) q.appendChild(h('div', 'q-handle', bm.quoted.authorHandle));
      if (bm.quoted.text) q.appendChild(h('div', 'q-text', bm.quoted.text));
      body.appendChild(q);
    }

    const ids = validTagIds(bm);
    if (ids.length) {
      const chips = h('div', 'chips');
      for (const id of ids) {
        const chip = h('button', 'chip', tagById(id).name);
        chip.type = 'button';
        chip.addEventListener('click', () => setFilter(id));
        chips.appendChild(chip);
      }
      body.appendChild(chips);
    }

    const actions = h('div', 'actions');
    const edit = h('button', 'act');
    edit.type = 'button';
    edit.append(icon(ICONS.edit, 18), h('span', null, 'Edit tags'));
    edit.addEventListener('click', () => openTagPicker(edit.getBoundingClientRect(), bm));
    actions.appendChild(edit);

    const url = bmUrl(bm);
    if (url) {
      const a = h('a', 'act');
      a.href = url;
      a.target = '_blank';
      a.rel = 'noopener noreferrer';
      a.append(icon(ICONS.external, 18), h('span', null, 'Open on X ↗'));
      actions.appendChild(a);
    }
    actions.appendChild(h('span', 'spacer'));
    const rm = h('button', 'act danger icon-only');
    rm.type = 'button';
    rm.title = 'Remove';
    rm.setAttribute('aria-label', 'Remove');
    rm.appendChild(icon(ICONS.trash, 18));
    rm.addEventListener('click', () => removeBookmark(bm));
    actions.appendChild(rm);
    body.appendChild(actions);

    card.append(ac, body);
    return card;
  }

  function gridCard(bm) {
    const url = bmUrl(bm);
    const hasMedia = bm.media.length > 0;
    const card = h(url ? 'a' : 'div', 'gcard' + (hasMedia ? ' has-media' : ''));
    if (url) {
      card.href = url;
      card.target = '_blank';
      card.rel = 'noopener noreferrer';
    }
    if (hasMedia) card.appendChild(mediaCell(bm.media[0]));
    const body = h('div', 'gbody');
    body.appendChild(h('div', 'gauthor', bm.authorName ? bm.authorName + ' ' + bm.authorHandle : bm.authorHandle || 'Unknown'));
    if (bm.text) body.appendChild(h('div', 'gtext', bm.text));
    if (hasMedia && bm.media.length > 1) body.appendChild(h('div', 'gmore', '+' + (bm.media.length - 1) + ' more'));
    card.appendChild(body);
    return card;
  }

  async function removeBookmark(bm) {
    try {
      await XM.deleteBookmark(bm.id);
      toast('Removed from xmarks', {
        label: 'Undo',
        run: () => XM.putBookmark(bm).catch(fail),
      });
    } catch (err) {
      fail(err);
    }
  }

  // ---------- feed ----------
  let io = null;

  function emptyState() {
    const box = h('div', 'empty');
    let title;
    let sub;
    if (S.query.trim()) {
      title = 'No results for “' + S.query.trim().slice(0, 60) + '”';
      sub = 'Try different words, or clear the search.';
    } else if (S.bms.length === 0) {
      title = 'Save your first post';
      sub = 'Bookmark a post on X and pick a category. It will show up here.';
    } else if (S.filter === 'unsorted') {
      title = 'Nothing unsorted';
      sub = 'Every bookmark has a category. Nice.';
    } else {
      title = 'Nothing here yet';
      sub = 'Bookmarks you add to this category will show up here.';
    }
    box.append(h('h3', null, title), h('p', null, sub));
    return box;
  }

  function buildChunk(from, to) {
    const frag = document.createDocumentFragment();
    for (let i = from; i < to; i++) frag.appendChild(S.view === 'grid' ? gridCard(S.list[i]) : listCard(S.list[i]));
    return frag;
  }

  function renderFeed(keepDepth) {
    const prevShown = S.shown;
    S.list = filtered();
    feed.className = 'feed ' + S.view;
    if (!S.list.length) {
      S.shown = 0;
      feed.replaceChildren(emptyState());
      return;
    }
    const target = Math.min(S.list.length, keepDepth ? Math.max(CHUNK, prevShown) : CHUNK);
    S.shown = target;
    feed.replaceChildren(buildChunk(0, target));
    if (io) {
      io.unobserve(sentinel);
      io.observe(sentinel);
    }
  }

  function loadMore() {
    if (S.shown >= S.list.length) return;
    const end = Math.min(S.list.length, S.shown + CHUNK);
    feed.appendChild(buildChunk(S.shown, end));
    S.shown = end;
    // Re-arm so a sentinel that is still on screen triggers again.
    io.unobserve(sentinel);
    io.observe(sentinel);
  }

  function renderHeader() {
    let name;
    if (S.filter === 'all') name = 'All';
    else if (S.filter === 'unsorted') name = 'Unsorted';
    else name = (tagById(S.filter) || { name: 'All' }).name;
    $('title').textContent = name;
    document.title = name + ' • xmarks';
    $('subtitle').textContent = plural(S.list.length, 'post', 'posts');
    for (const [id, v] of [['tab-list', 'list'], ['tab-grid', 'grid']]) {
      $(id).setAttribute('aria-selected', S.view === v ? 'true' : 'false');
    }
  }

  // library.html is out of scope for this change set, so the sidebar toggle row is built here
  // by cloning the structure of the "Load images" row (no data in the markup, textContent only).
  let sidebarToggle = null;
  function ensureSidebarToggle() {
    if (sidebarToggle) return sidebarToggle;
    const mediaRow = $('opt-media').closest('.row');
    const row = h('div', 'row');
    const text = h('div', 'row-text');
    text.appendChild(h('div', 'row-title', "Show xmarks in X's sidebar"));
    text.appendChild(h('div', 'row-desc', "Adds a link under Bookmarks on x.com. X's page can see that it's there."));
    const label = h('label', 'switch');
    label.setAttribute('aria-label', "Show xmarks in X's sidebar");
    const input = h('input');
    input.type = 'checkbox';
    input.id = 'opt-sidebar';
    input.addEventListener('change', (e) => {
      XM.setSettings({ showSidebarButton: e.target.checked }).catch(fail);
    });
    label.appendChild(input);
    row.append(text, label);
    mediaRow.after(row);
    sidebarToggle = input;
    return input;
  }

  // Built at runtime like the sidebar toggle (library.html is not edited). First row of the box.
  let xmarksOnlyToggle = null;
  function ensureXmarksOnlyToggle() {
    if (xmarksOnlyToggle) return xmarksOnlyToggle;
    const title = $('opt-media').closest('.row').parentNode.querySelector('h2');
    const row = h('div', 'row');
    const text = h('div', 'row-text');
    text.appendChild(h('div', 'row-title', 'Save to xmarks only'));
    text.appendChild(h('div', 'row-desc', "X's bookmark button saves here instead. Nothing is bookmarked on X, so X's list stays empty."));
    const label = h('label', 'switch');
    label.setAttribute('aria-label', 'Save to xmarks only');
    const input = h('input');
    input.type = 'checkbox';
    input.id = 'opt-xmarks-only';
    input.addEventListener('change', (e) => {
      XM.setSettings({ xmarksOnly: e.target.checked }).catch(fail);
    });
    label.appendChild(input);
    row.append(text, label);
    if (title) title.after(row);
    else $('opt-media').closest('.row').before(row);
    xmarksOnlyToggle = input;
    return input;
  }

  function renderSettings() {
    ensureXmarksOnlyToggle().checked = S.settings.xmarksOnly;
    $('opt-media').checked = S.settings.loadMedia;
    ensureSidebarToggle().checked = S.settings.showSidebarButton;
    const cur = S.settings.theme || 'auto';
    for (const b of $('theme-seg').querySelectorAll('button')) {
      b.setAttribute('aria-checked', b.dataset.pick === cur ? 'true' : 'false');
    }
  }

  function renderAll(keepDepth) {
    applyTheme();
    renderNav();
    renderFeed(keepDepth);
    renderHeader();
    renderSettings();
  }

  // ---------- settings & data ----------
  function wireSettings() {
    $('opt-media').addEventListener('change', (e) => {
      XM.setSettings({ loadMedia: e.target.checked }).catch(fail);
    });
    for (const b of $('theme-seg').querySelectorAll('button')) {
      b.addEventListener('click', () => {
        const pick = b.dataset.pick;
        XM.setSettings({ theme: pick === 'auto' ? null : pick }).catch(fail);
      });
    }

    const status = $('io-status');
    $('btn-export').addEventListener('click', async () => {
      try {
        const data = await XM.exportAll();
        const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = 'xmarks-' + new Date().toISOString().slice(0, 10) + '.json';
        document.body.appendChild(a);
        a.click();
        a.remove();
        setTimeout(() => URL.revokeObjectURL(url), 10000);
        status.textContent = 'Exported ' + plural(data.bookmarks.length, 'bookmark', 'bookmarks') + '.';
      } catch (err) {
        status.textContent = 'Export failed.';
      }
    });

    const file = $('file-import');
    $('btn-import').addEventListener('click', () => file.click());
    file.addEventListener('change', async () => {
      const f = file.files && file.files[0];
      file.value = '';
      if (!f) return;
      if (f.size > MAX_IMPORT) {
        status.textContent = 'Import rejected: file is larger than 50 MB.';
        return;
      }
      try {
        const text = await f.text();
        let obj;
        try {
          obj = JSON.parse(text);
        } catch (_) {
          throw new Error('Not valid JSON.');
        }
        const r = await XM.importAll(obj);
        status.textContent =
          'Imported ' + plural(r.bookmarksAdded, 'new bookmark', 'new bookmarks') +
          ', merged ' + r.bookmarksMerged.toLocaleString() +
          ', added ' + plural(r.tagsAdded, 'category', 'categories') +
          (r.skipped ? ', skipped ' + r.skipped.toLocaleString() + ' invalid' : '') + '.';
      } catch (err) {
        status.textContent = 'Import rejected: ' + String((err && err.message) || 'invalid file') ;
      }
    });
  }

  // ---------- boot ----------
  let refreshTimer = 0;
  function scheduleRefresh() {
    clearTimeout(refreshTimer);
    refreshTimer = setTimeout(async () => {
      try {
        await load();
        syncFilterFromHash();
        renderAll(true);
      } catch (_) {}
    }, 100);
  }

  async function boot() {
    wireSettings();
    $('search').addEventListener('input', (e) => {
      S.query = e.target.value;
      renderFeed(false);
      renderHeader();
    });
    $('tab-list').addEventListener('click', () => {
      S.view = 'list';
      renderFeed(false);
      renderHeader();
    });
    $('tab-grid').addEventListener('click', () => {
      S.view = 'grid';
      renderFeed(false);
      renderHeader();
    });
    io = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) loadMore();
      },
      { rootMargin: '600px 0px' }
    );
    io.observe(sentinel);

    window.addEventListener('hashchange', () => {
      syncFilterFromHash();
      renderAll(false);
      window.scrollTo(0, 0);
    });
    chrome.storage.onChanged.addListener((_changes, areaName) => {
      if (areaName === 'local') scheduleRefresh();
    });
    matchMedia('(prefers-color-scheme: dark)').addEventListener('change', applyTheme);

    try {
      await load();
    } catch (err) {
      fail(err);
    }
    syncFilterFromHash();
    renderAll(false);
  }

  boot();
})();
