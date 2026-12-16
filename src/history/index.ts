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
import { extendObservable, runInAction, untracked } from 'mobx';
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
  const initialLocation = originHistory.location;
  const blockOrigin = originHistory.block;
  const history = extendObservable(
    originHistory,
    {
      location: { ...initialLocation },
      action: originHistory.action,
      blockersCount: 0,
      lastBlockedTx: null as Transition | null,
      get isBlocked() {
        return this.blockersCount > 0;
      },
      get locationUrl() {
        const { pathname, search, hash } = this.location;
        return `${pathname}${hash}${search}`;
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

  // Browsers clone state and MobX wraps it. Keep the caller's reference for
  // the current entry, but only commit it when navigation actually succeeds.
  let currentState = initialLocation.state;
  let pendingState: unknown;
  if (observableParams?.duplicates === 'skip') {
    const { push, replace } = history;
    const withStateReference =
      (navigate: History['push']): History['push'] =>
      (to, state = null) => {
        if (
          navigate === push &&
          untracked(() => {
            const { location } = history;
            const path = typeof to === 'string' ? parsePath(to) : to;
            return (
              (state === (currentState ?? null) || state === location.state) &&
              createPath({ pathname: location.pathname, ...path }) ===
                createPath(location)
            );
          })
        ) {
          return;
        }
        pendingState = state;
        try {
          navigate(to, state);
        } finally {
          pendingState = undefined;
        }
      };
    history.push = withStateReference(push);
    history.replace = withStateReference(replace);
  }

  const unsubscribe = history.listen((update) => {
    currentState = pendingState ?? update.location.state;
    pendingState = undefined;
    runInAction(() => {
      history.action = update.action;
      Object.assign(history.location, update.location);
      observableParams?.listener?.(update);
    });
  });

  return Object.assign(history, {
    destroy: unsubscribe,
    block: (blocker: Blocker) => {
      runInAction(() => {
        history.blockersCount++;
      });
      const unblockerOrigin = blockOrigin((tx) => {
        pendingState = undefined;
        runInAction(() => {
          history.lastBlockedTx = tx;
        });
        blocker(tx);
      });
      return () => {
        runInAction(() => {
          history.blockersCount--;
          if (history.blockersCount === 0) {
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
