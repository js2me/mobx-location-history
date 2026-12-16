# `MemoryHistory`  
Memory history stores the current location in memory. It is designed for use
in stateful non-browser environments like tests and React Native.

The full documentation for `MemoryHistory` can be found [here](https://github.com/remix-run/history/blob/main/docs/api-reference.md#history)   

[Reference to source code](/src/history/index.ts)   


## Usage   
```ts
import { createMemoryHistory } from "mobx-location-history";
import { reaction } from "mobx";

export const history = createMemoryHistory();

reaction(
  () => history.location.pathname,
  pathname => {
    console.log(pathname);
  }
)

history.push("/items");
```

## Duplicate pushes

By default, `duplicates: 'keep'` adds an entry on every push. With `'skip'`,
repeating the current URL and state preserves the next entry after `back()`.

```ts
const history = createMemoryHistory({
  duplicates: 'skip',
  initialEntries: ["/items", "/details"],
});
history.back();
history.push("/items"); // skipped
history.forward(); // returns to /details
```

See the [URL and state comparison rules](/core/BrowserHistory#duplicate-pushes).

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
This method is needed for destroy all subscriptions and reactions created inside function `createMemoryHistory`   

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
