# Store listing copy

Paste these into the Chrome Web Store, Edge Add-ons and Firefox AMO forms.

## Name
xmarks: Sort your X bookmarks

## Short description (132 characters max)
Sort X bookmarks into categories as you save them, then search and filter them in a clean library. Stored only on your device.

## Category
Productivity

## Detailed description
X bookmarks are one long, unsorted pile. xmarks fixes that.

Click X's bookmark button as usual, and a small menu asks which category the post belongs in. Pick one or more, or type a name to create a new one. Number keys 1–9 make it instant.

Turn on "Save to xmarks only" and X's bookmark button saves to xmarks instead. Nothing gets bookmarked on X, so X's own list stays at zero and X never learns what you saved.

Then open the xmarks library from the "xmarks" link in X's sidebar (or the toolbar icon) to:
• filter by category, or see everything that's still unsorted
• search across text, authors and quoted posts
• switch between a timeline view and a grid view (great for memes and design references)
• rename and delete categories
• export and import your library as JSON

Privacy, by design:
• Everything stays in your browser. No servers, no accounts, no analytics.
• xmarks makes no network requests of its own. Image previews load from X's own image server, and you can turn that off.
• Minimal permissions: storage, plus access to x.com and twitter.com to see the bookmark button.
• No dependencies and no remote code.

xmarks is not affiliated with X Corp.

## Privacy practices tab (Chrome Web Store)

**Single purpose**
Lets users assign categories to posts they bookmark on X and browse those bookmarks by category in a local library page.

**Permission justifications**
- `storage`: saves the user's categorized bookmarks and settings locally on their device.
- `unlimitedStorage`: a library of thousands of bookmarks can exceed the default local storage quota.
- Host access (content script on x.com and twitter.com): detects clicks on X's bookmark button, reads the bookmarked post's text, author and media links, and shows the category menu. Used on no other sites.

**Remote code**
No, I am not using remote code.

**Data usage**
Data stays on the user's device and is never transmitted. To be conservative, disclose "Website content" (the saved post text and links) and certify all three statements: not sold to third parties, not used for unrelated purposes, not used for creditworthiness or lending.

**Privacy policy URL**
https://yanisneverlies.com/xmarks/privacy.html (see docs/privacy.html; copy it to your site's public/xmarks/ folder)
