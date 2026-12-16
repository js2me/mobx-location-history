import { parsePath } from 'history';
import { actionBound, applyObservable, computedStruct } from 'yummies/mobx';
import type { History, ParsedSearchString } from '../index.js';
import type {
  IQueryParams,
  QueryParamsOptions,
  QueryParamsUpdateOptions,
} from './query-params.types.js';
import { buildSearchString, parseSearchString } from './utils/index.js';

const withoutKeys = (data: unknown, keys: string[] = []) => {
  const result = { ...(data as Record<string, unknown>) };
  for (const key of keys) {
    delete result[key];
  }
  return result;
};

export class QueryParams<TData = ParsedSearchString>
  implements IQueryParams<TData>
{
  /**
   * @deprecated not needed
   */
  protected abortController = new AbortController();
  private declare history: History;

  protected declare parser: typeof parseSearchString<TData>;
  protected declare builder: typeof buildSearchString;
  #createUrlPathCache?: [
    path: string,
    hash: string,
    pathname: string,
    pathData: Record<string, any>,
  ];

  constructor(protected options: QueryParamsOptions<TData>) {
    this.history = options.history;

    this.parser = options.parser || parseSearchString;
    this.builder = options.builder || buildSearchString;

    applyObservable(this, [
      [computedStruct, 'data'],
      [actionBound, 'set', 'update', 'delete'],
    ]);
  }

  /**
   * [**Documentation**](https://js2me.github.io/mobx-location-history/utilities/QueryParams#data)
   */
  get data(): TData {
    return this.parser(this.history.location.search, this.options.parseOptions);
  }

  protected navigate(url: string, replace?: boolean) {
    this.history[replace ? 'replace' : 'push'](url);
  }

  /**
   * [**Documentation**](https://js2me.github.io/mobx-location-history/utilities/QueryParams#tostringdata-addqueryprefix)
   */
  toString(data?: Record<string, any>, addQueryPrefix?: boolean) {
    const buildOptions =
      addQueryPrefix === undefined
        ? this.options.buildOptions
        : {
            ...this.options.buildOptions,
            addQueryPrefix,
          };

    return this.builder(
      data ?? (this.data as Record<string, any>),
      buildOptions,
    );
  }

  /**
   * [**Documentation**](https://js2me.github.io/mobx-location-history/utilities/QueryParams#createurldata-path)
   */
  createUrl(
    data: Record<string, any>,
    path: string = this.history.location.pathname,
  ) {
    if (Object.keys(data).length === 0) {
      return path;
    }

    let cachedPath = this.#createUrlPathCache;

    if (cachedPath?.[0] !== path) {
      const { pathname = '', search, hash = '' } = parsePath(path);
      if (!search && !hash) return path + this.toString(data);
      cachedPath = [
        path,
        hash,
        pathname,
        search ? (this.parser(search) as Record<string, any>) : {},
      ];

      if (this.parser === parseSearchString && !this.options.parseOptions) {
        this.#createUrlPathCache = cachedPath;
      }
    }

    return `${cachedPath[2]}${this.toString({
      ...cachedPath[3],
      ...data,
    })}${cachedPath[1]}`;
  }

  /**
   * @deprecated use `createUrl`
   */
  buildUrl(data: Record<string, any>) {
    return this.createUrl(data);
  }

  /**
   * [**Documentation**](https://js2me.github.io/mobx-location-history/utilities/QueryParams#setdata-replace)
   */
  set(data: Record<string, any>, replace?: boolean) {
    this.navigate(this.createUrl(data), replace);
  }

  /**
   * Merges the given data into the current query parameters.
   * Values of `null` or `undefined` will remove the corresponding key.
   * You can also pass an options object as the second argument to delete keys and control navigation behavior.
   *
   * [**Documentation**](https://js2me.github.io/mobx-location-history/utilities/QueryParams#updatedata-replace)
   */
  update(
    data: Record<string, any>,
    replaceOrOptions?: boolean | QueryParamsUpdateOptions,
  ) {
    const { replace, delete: deleteKeys } =
      typeof replaceOrOptions === 'object'
        ? replaceOrOptions
        : { replace: replaceOrOptions };

    this.set({ ...withoutKeys(this.data, deleteKeys), ...data }, replace);
  }

  /**
   * Removes query parameters by their keys.
   *
   * [**Documentation**](https://js2me.github.io/mobx-location-history/utilities/QueryParams#deletekeys-replace)
   */
  delete(keys: string[], replace?: boolean) {
    this.set(withoutKeys(this.data, keys), replace);
  }

  /**
   * @deprecated
   * is not needed
   */
  destroy(): void {}
}

export const createQueryParams = (options: QueryParamsOptions) =>
  new QueryParams(options);
