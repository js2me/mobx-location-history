# `HashHistory`  
Hash history stores the location in window.location.hash. This makes it ideal
for situations where you don't want to send the location to the server for
some reason, either because you do cannot configure it or the URL space is
reserved for something else.

The full documentation for `HashHistory` can be found [here](https://github.com/remix-run/history/blob/main/docs/api-reference.md#history)   

[Reference to source code](/src/history/index.ts)   


## Usage   
```ts
import { createHashHistory } from "mobx-location-history";
import { reaction } from "mobx";

export const history = createHashHistory();

reaction(
  () => history.location.pathname,
  pathname => {
    console.log(pathname);
  }
)

history.push("/items");
```

## Duplicate pushes

Use `createHashHistory({ duplicates: 'skip' })` to skip pushes that match the
current hash route and state. The default is `'keep'`. The same
[URL and state comparison rules](/core/BrowserHistory#duplicate-pushes) apply
to all three history types.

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
This method is needed for destroy all subscriptions and reactions created inside function `createHashHistory`   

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
