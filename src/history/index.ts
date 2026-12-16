import {
  type Blocker,
  type BrowserHistoryOptions,
  createBrowserHistory as createBrowserHistoryLib,
  createHashHistory as createHashHistoryLib,
  createMemoryHistory as createMemoryHistoryLib,
  createPath,
  type HashHistoryOptions,
  type History,
  type Listener,
  type MemoryHistoryOptions,
  parsePath,
  type Transition,
} from 'history';
import { action, extendObservable, runInAction } from 'mobx';
import { computedStruct, observableRef } from 'yummies/mobx';
import type { AnyObject } from 'yummies/types';

export * from 'history';

export type ObservableHistory<THistory extends History = History> = THistory & {
  /**
   * [**Documentation**](https://js2me.github.io/mobx-location-history/core/BrowserHistory#blockerscount-number)
   */
  blockersCount: number;
  /**
   * [**Documentation**](https://js2me.github.io/mobx-location-history/core/BrowserHistory#isblocked-blocked)
   */
  isBlocked: boolean;
  /**
   * [**Documentation**](https://js2me.github.io/mobx-location-history/core/BrowserHistory#destroy)
   */
  destroy: VoidFunction;
  /**
   * [**Documentation**](https://js2me.github.io/mobx-location-history/core/BrowserHistory#locationurl)
   */
  locationUrl: string;
  /**
   * [**Documentation**](https://js2me.github.io/mobx-location-history/core/BrowserHistory#lastblockedtx-transition-null)
   */
  lastBlockedTx: Transition | null;
};

export type WithObservableHistoryParams<TParams extends AnyObject> = TParams & {
  listener?: Listener;
  /** Set to `'skip'` to ignore pushes matching the current URL and state. Defaults to `'keep'`. */
  duplicates?: 'keep' | 'skip';
};

const makeHistoryObservable = <THistory extends History>(
  originHistory: THistory,
  observableParams?: WithObservableHistoryParams<AnyObject>,
): ObservableHistory<THistory> => {
  let location = originHistory.location;
  const { block: blockOrigin, push, replace } = originHistory;
  const history = extendObservable(
    originHistory,
    {
      location: { ...location },
      action: originHistory.action,
      blockersCount: 0,
      lastBlockedTx: null as Transition | null,
      get isBlocked() {
        return this.blockersCount > 0;
      },
      get locationUrl() {
        const route = this.location;
        return route.pathname + route.hash + route.search;
      },
    },
    {
      action: observableRef,
      blockersCount: observableRef,
      lastBlockedTx: observableRef,
      isBlocked: computedStruct,
      locationUrl: computedStruct,
    },
  );

  let pending: { keys: Set<string>; retry: VoidFunction } | undefined;
  if (observableParams?.duplicates === 'skip') {
    // Browsers clone state on push and POP. Associate the caller's object
    // with its entry keys without keeping it alive for the life of the history.
    const references = new WeakMap<object, Set<string>>();
    // history@5 exposes falsy browser state as null.
    const nativeHistory =
      'index' in history ? null : (observableParams.window ?? window).history;
    // Read the MobX proxy without subscribing a reaction that calls push.
    const isCurrentState = action(
      (state: unknown, keys?: Set<string>) =>
        state === (location.state ?? nativeHistory?.state?.usr ?? null) ||
        (keys && (keys.has(location.key) || state === history.location.state)),
    );
    const withStateReference =
      (navigate: History['push']): History['push'] =>
      (to, state = null) => {
        let keys: Set<string> | undefined;
        if (state && typeof state === 'object') {
          keys = references.get(state) ?? new Set();
          references.set(state, keys);
        }
        if (navigate === push && isCurrentState(state, keys)) {
          const path = typeof to === 'string' ? parsePath(to) : to;
          if (
            createPath({ pathname: location.pathname, ...path }) ===
            createPath(location)
          ) {
            return;
          }
        }

        if (!keys) return navigate(to, state);

        // A blocked transition may be retried after the original call returns.
        const retry = () => {
          pending = { keys, retry };
          try {
            navigate(to, state);
          } finally {
            pending = undefined;
          }
        };
        retry();
      };
    history.push = withStateReference(push);
    history.replace = withStateReference(replace);
  }

  const unsubscribe = history.listen((update) =>
    runInAction(() => {
      if (location.key !== update.location.key) {
        pending?.keys.add(update.location.key);
      }
      pending = undefined;
      location = update.location;
      history.action = update.action;
      Object.assign(history.location, location);
      observableParams?.listener?.(update);
    }),
  );

  return Object.assign(history, {
    destroy: unsubscribe,
    block: (blocker: Blocker) => {
      runInAction(() => {
        history.blockersCount++;
      });
      const unblockerOrigin = blockOrigin((tx) => {
        if (pending) tx.retry = pending.retry;
        pending = undefined;
        runInAction(() => {
          history.lastBlockedTx = tx;
        });
        blocker(tx);
      });
      return () => {
        runInAction(() => {
          if (--history.blockersCount === 0) {
            history.lastBlockedTx = null;
          }
        });
        return unblockerOrigin();
      };
    },
  });
};

/**
 * Browser history stores the location in regular URLs. This is the standard for
 * most web apps, but it requires some configuration on the server to ensure you
 * serve the same app at multiple URLs.
 *
 * @see https://github.com/remix-run/history/tree/main/docs/api-reference.md#createbrowserhistory
 *
 * MobX annotations:
 * - `history.location` is deeply observable
 * - `history.action` and `history.blockersCount` are reference observables
 * - `history.isBlocked` uses structural comparison
 */
export const createBrowserHistory = (
  options?: WithObservableHistoryParams<BrowserHistoryOptions>,
) => makeHistoryObservable(createBrowserHistoryLib(options), options);

/**
 * Hash history stores the location in window.location.hash. This makes it ideal
 * for situations where you don't want to send the location to the server for
 * some reason, either because you do cannot configure it or the URL space is
 * reserved for something else.
 *
 * @see https://github.com/remix-run/history/tree/main/docs/api-reference.md#createhashhistory
 *
 * MobX annotations:
 * - `history.location` is deeply observable
 * - `history.action` and `history.blockersCount` are reference observables
 * - `history.isBlocked` uses structural comparison
 */
export const createHashHistory = (
  options?: WithObservableHistoryParams<HashHistoryOptions>,
) => makeHistoryObservable(createHashHistoryLib(options), options);

/**
 * Memory history stores the current location in memory. It is designed for use
 * in stateful non-browser environments like tests and React Native.
 *
 * @see https://github.com/remix-run/history/tree/main/docs/api-reference.md#creatememoryhistory
 *
 * MobX annotations:
 * - `history.location` is deeply observable
 * - `history.action` and `history.blockersCount` are reference observables
 * - `history.isBlocked` uses structural comparison
 */
export const createMemoryHistory = (
  options?: WithObservableHistoryParams<MemoryHistoryOptions>,
) => makeHistoryObservable(createMemoryHistoryLib(options), options);

/**
 * Checks if history object is created using this library
 */
export const isObservableHistory = <THistory extends History>(
  history: THistory,
): history is ObservableHistory<THistory> => 'destroy' in history;
