# `BrowserHistory`

Browser history stores the location in regular URLs. This is the standard for
most web apps, but it requires some configuration on the server to ensure you
serve the same app at multiple URLs.

The full documentation for `BrowserHistory` can be found [here](https://github.com/remix-run/history/blob/main/docs/api-reference.md#history)

[Reference to source code](/src/history/index.ts)

## Usage

```ts
import { createBrowserHistory } from "mobx-location-history";
import { reaction } from "mobx";

export const history = createBrowserHistory();

reaction(
  () => history.location.pathname,
  (pathname) => {
    console.log(pathname);
  }
);

history.push("/items");
```

## Duplicate pushes

`duplicates` accepts `'keep'` (the default) or `'skip'`. With `'skip'`, a push that
matches the current URL and state leaves the history entry, its key and any
forward entries intact. Blockers and listeners do not run for a skipped push.

```ts
const history = createBrowserHistory({ duplicates: 'skip' });
const state = { page: 1 };

history.push("/items?sort=name#list", state);
history.push({ search: "sort=name", hash: "list" }, state); // skipped
history.push("?sort=name#list", { page: 1 }); // new state reference
history.push("?sort=name#list"); // clears the state
history.push("?sort=name#list", null); // skipped
```

The comparison uses the pathname, search and hash normalized by `createPath`.
A partial destination inherits the current pathname. Omitting the search or
hash clears that part of the URL. A bare `?` or `#` counts as an empty value.
Object state is compared by reference. An omitted state, `undefined` and `null`
are equivalent. The option only affects `push`. You can still use `replace` to
update the current entry or `back`, `forward` and `go` to move between entries.

## MobX modifications

### `location: Location` <Badge type="tip" text="deep observable" />

Original location property wrapped in _observable_  
See documentation [here](https://github.com/remix-run/history/blob/main/docs/api-reference.md#location)

### `action: Action` <Badge type="tip" text="reference observable" />

Original action property wrapped in _observable_  
See documentation [here](https://github.com/remix-run/history/blob/main/docs/api-reference.md#historyaction)

### `isBlocked: boolean` <Badge type="warning" text="computed structural" />

This property is needed to detect block statement [provided by original history package](https://github.com/remix-run/history/blob/main/docs/api-reference.md#historyblockblocker-blocker)

### `blockersCount: number` <Badge type="tip" text="reference observable" />

This property is needed to detect block statement [provided by original history package](https://github.com/remix-run/history/blob/main/docs/api-reference.md#historyblockblocker-blocker)

### `destroy()`

This method is needed for destroy all subscriptions and reactions created inside function `createBrowserHistory`

### `locationUrl` <Badge type="warning" text="computed structural" />

This property represents stringified version of the `location` property

Example:

```ts
/*
{ // location
  pathname: '/en-US/docs/Location.search',
  hash: '',
  search: '?q=123'
}
*/
history.locationUrl; // '/en-US/docs/Location.search?q=123'
```

### `lastBlockedTx: Transition | null` <Badge type="tip" text="reference observable" />

Last blocked transition.  
This property is helpful if you want to watch about blocked history transitions while history is blocked.  
More information about blocking history you can find [here](https://github.com/remix-run/history/blob/main/docs/api-reference.md#historyblockblocker-blocker)

::: tip will be `null` if history is not blocked
:::

Example:

```ts
import { createBrowserHistory } from "mobx-location-history";

const history = createBrowserHistory();

...
const unblock = history.block(() => {
  //
})
...

history.push('/foo/bar');

history.lastBlockedTx; // { // Transition

unblock();

history.lastBlockedTx; // null
```
