import { autorun } from 'mobx';
import { afterEach, describe, expect, it, onTestFinished, vi } from 'vitest';
import { createQueryParams } from '../query-params/index.js';
import {
  Action,
  createBrowserHistory,
  createHashHistory,
  createMemoryHistory,
} from './index.js';

afterEach(() => {
  window.history.replaceState(null, '', '/');
});

describe.each([
  { name: 'browser', create: createBrowserHistory },
  { name: 'hash', create: createHashHistory },
  { name: 'memory', create: createMemoryHistory },
])('$name history', ({ create }) => {
  it.each([undefined, 'keep'] as const)(
    'keeps repeated pushes with duplicates: %s',
    (duplicates) => {
      const history = create({ duplicates });
      onTestFinished(history.destroy);
      history.push('/items');
      const key = history.location.key;
      history.push('/items');
      expect(history.location.key).not.toBe(key);
    },
  );

  it('skips matching paths before calling listeners or blockers', () => {
    const listener = vi.fn();
    const history = create({ duplicates: 'skip', listener });
    onTestFinished(history.destroy);
    const url = '/items?page=1#list';
    history.replace(url);
    const key = history.location.key;
    history.push(url, null);
    history.push({ pathname: '/items', search: '?page=1', hash: '#list' });
    history.push({ search: 'page=1', hash: 'list' });
    expect(listener).toHaveBeenCalledTimes(1);
    expect(history.location.key).toBe(key);
    expect(history.action).toBe(Action.Replace);

    const blocker = vi.fn();
    const unblock = history.block(blocker);
    history.push('?page=1#list');
    expect(blocker).not.toHaveBeenCalled();
    expect(history.lastBlockedTx).toBeNull();
    history.push(url, 'new state');
    expect(blocker).toHaveBeenCalledOnce();
    unblock();
    history.push(url);
    expect(history.location.key).toBe(key);
  });

  it('preserves changes to each part of the path and explicit replacements', () => {
    const listener = vi.fn();
    const history = create({ duplicates: 'skip', listener });
    onTestFinished(history.destroy);
    history.push('/items?page=1#list');
    history.push('/other?page=1#list');
    history.push('?page=2#list');
    history.push({ search: '?page=2', hash: '#details' });
    history.push({ search: '?page=2' });
    history.push('/other');
    history.replace('/other');
    expect(listener).toHaveBeenCalledTimes(7);
    expect(history.action).toBe(Action.Replace);
  });

  it('compares state by reference and allows clearing it', () => {
    const history = create({ duplicates: 'skip' });
    onTestFinished(history.destroy);
    const state = { page: 1 };
    history.push('/items', state);
    const first = history.location.key;
    history.push('/items', state);
    history.push('/items', history.location.state);
    expect(history.location.key).toBe(first);

    const next = { page: 1 };
    history.push('/items', next);
    const second = history.location.key;
    expect(second).not.toBe(first);
    history.push('/items');
    expect(history.location.key).not.toBe(second);
    expect(history.location.state).toBeNull();

    history.replace('/items', state);
    const replaced = history.location.key;
    history.push('/items', state);
    expect(history.location.key).toBe(replaced);
  });
});

it('preserves forward history after repeating a query update on Back', () => {
  const history = createMemoryHistory({
    duplicates: 'skip',
    initialEntries: ['/items?tab=about'],
  });
  onTestFinished(history.destroy);
  const query = createQueryParams({ history });
  const first = history.location.key;
  query.update({ tab: 'details' });
  const second = history.location.key;
  history.back();
  query.update({ tab: 'about' });
  expect(history.location.key).toBe(first);
  history.forward();
  expect(history.location.key).toBe(second);
});

it('discards the pending state when a blocker goes back instead', () => {
  const history = createMemoryHistory({
    duplicates: 'skip',
    initialEntries: ['/items', '/details'],
  });
  onTestFinished(history.destroy);
  const state = { page: 1 };
  const unblock = history.block(() => {
    unblock();
    history.back();
  });

  history.push('/blocked', state);
  expect(history.location.pathname).toBe('/items');
  history.push('/items', state);
  expect(history.location.state).toEqual(state);
});

it('does not subscribe the caller of push to location changes', () => {
  const history = createMemoryHistory({ duplicates: 'skip' });
  onTestFinished(history.destroy);
  const state = { page: 1 };
  const dispose = autorun(() => history.push('/items', state));
  onTestFinished(dispose);

  history.push('/details');
  expect(history.location.pathname).toBe('/details');
});
