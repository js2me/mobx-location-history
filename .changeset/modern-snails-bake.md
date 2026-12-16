---
"mobx-location-history": minor
---

Add `duplicates: 'skip'` to browser, hash and memory histories. Repeating a push with the current URL and state preserves forward history. The default `'keep'` behavior is unchanged.
