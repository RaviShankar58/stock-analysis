import { useCallback, useMemo, useSyncExternalStore } from "react";
import { api, errorMessage } from "../api/client";
import { MAX_RECENT, countryStore, recentStore, watchlistStore } from "../lib/storage";
import { showError } from "../lib/toast";
import { useAuth } from "./useAuth";

const slim = (s) => ({ symbol: s.symbol, name: s.shortName || s.name || s.symbol, exchange: s.exchange || null });

export function useRecentSearches() {
  const items = useSyncExternalStore(recentStore.subscribe, recentStore.getSnapshot);
  const add = useCallback(
    (stock) =>
      recentStore.set((list) =>
        [{ ...slim(stock), ts: Date.now() }, ...list.filter((r) => r.symbol !== stock.symbol)].slice(0, MAX_RECENT)
      ),
    []
  );
  const remove = useCallback((symbol) => recentStore.set((list) => list.filter((r) => r.symbol !== symbol)), []);
  const clear = useCallback(() => recentStore.set([]), []);
  return { items, add, remove, clear };
}

/**
 * Logged out: a watchlist saved in this browser.
 * Logged in: the account's followed stocks (synced, and used for alerts later).
 * toggle() and remove() return a promise; toggle resolves to true (added),
 * false (removed) or null (the server refused, and the change was undone).
 */
export function useWatchlist() {
  const local = useSyncExternalStore(watchlistStore.subscribe, watchlistStore.getSnapshot);
  const { isLoggedIn, user, setFollowed } = useAuth();
  const items = useMemo(() => (isLoggedIn ? user.followedStocks || [] : local), [isLoggedIn, user, local]);
  const has = useCallback((symbol) => items.some((w) => w.symbol === symbol), [items]);

  const sync = useCallback(
    async (next, call) => {
      const before = items;
      setFollowed(next); // optimistic: the star/bell flips instantly
      try {
        setFollowed(await call());
        return true;
      } catch (err) {
        setFollowed(before);
        showError(errorMessage(err));
        return false;
      }
    },
    [items, setFollowed]
  );

  const toggle = useCallback(
    async (stock) => {
      if (!isLoggedIn) {
        let added = false;
        watchlistStore.set((list) => {
          if (list.some((w) => w.symbol === stock.symbol)) return list.filter((w) => w.symbol !== stock.symbol);
          added = true;
          return [...list, { ...slim(stock), addedAt: Date.now() }];
        });
        return added;
      }
      const following = items.some((w) => w.symbol === stock.symbol);
      const ok = following
        ? await sync(items.filter((w) => w.symbol !== stock.symbol), () => api.unfollow(stock.symbol))
        : await sync([...items, { ...slim(stock), addedAt: new Date().toISOString() }], () => api.follow(stock.symbol));
      return ok ? !following : null;
    },
    [isLoggedIn, items, sync]
  );

  const remove = useCallback(
    async (symbol) => {
      if (!isLoggedIn) return watchlistStore.set((list) => list.filter((w) => w.symbol !== symbol));
      await sync(items.filter((w) => w.symbol !== symbol), () => api.unfollow(symbol));
    },
    [isLoggedIn, items, sync]
  );

  return { items, has, toggle, remove, synced: isLoggedIn };
}

export function useHeadlineCountry() {
  const country = useSyncExternalStore(countryStore.subscribe, countryStore.getSnapshot);
  return [country, countryStore.set];
}
