'use strict';
// Service worker (classic script, not a module).
// Chrome runs this as a service worker; Firefox loads store.js first via background.scripts.
if (!globalThis.XM_STORE && typeof importScripts === 'function') importScripts('store.js');

const TAG_ID_RE = /^[A-Za-z0-9_-]{1,64}$/;

function openLibrary(tag, hash) {
  let url = chrome.runtime.getURL('library.html');
  if (hash === 'sort') url += '#sort';
  else if (tag === 'unsorted') url += '#unsorted';
  else if (typeof tag === 'string' && TAG_ID_RE.test(tag)) url += '#tag=' + tag;
  return chrome.tabs.create({ url });
}

chrome.action.onClicked.addListener(() => {
  openLibrary();
});

chrome.runtime.onMessage.addListener((msg, sender) => {
  if (!sender || sender.id !== chrome.runtime.id) return;
  if (msg && typeof msg === 'object' && msg.type === 'open-library') {
    openLibrary(msg.tag, msg.hash);
  }
});

chrome.runtime.onInstalled.addListener((details) => {
  if (details.reason === 'install') {
    XM_STORE.ensureDefaults().catch(() => {});
  }
});
