// Tiny localStorage-backed stores that React components can subscribe to
// (useSyncExternalStore). Changes sync across components and browser tabs.

function createStore(key, fallback) {
  let cachedRaw;
  let cachedValue = fallback;
  const subscribers = new Set();

  const getSnapshot = () => {
    let raw = null;
    try {
      raw = localStorage.getItem(key);
    } catch {
      /* storage blocked (private mode): fall back to defaults */
    }
    if (raw !== cachedRaw) {
      cachedRaw = raw;
      try {
        cachedValue = raw ? JSON.parse(raw) : fallback;
      } catch {
        cachedValue = fallback;
      }
    }
    return cachedValue;
  };

  const set = (updater) => {
    const next = typeof updater === "function" ? updater(getSnapshot()) : updater;
    try {
      localStorage.setItem(key, JSON.stringify(next));
    } catch {
      /* ignore quota / private mode errors */
    }
    subscribers.forEach((fn) => fn());
  };

  const subscribe = (fn) => {
    subscribers.add(fn);
    const onStorage = (e) => e.key === key && fn();
    window.addEventListener("storage", onStorage);
    return () => {
      subscribers.delete(fn);
      window.removeEventListener("storage", onStorage);
    };
  };

  return { getSnapshot, set, subscribe };
}

export const recentStore = createStore("stocks.recentSearches", []);
export const watchlistStore = createStore("stocks.watchlist", []);
export const countryStore = createStore("stocks.headlineCountry", "global");
// { token, user } after login; null when logged out
export const authStore = createStore("stocks.auth", null);
// { [userId]: ISO time } when each user last looked at "News for your stocks"
export const feedSeenStore = createStore("stocks.feedSeenAt", {});

export const MAX_RECENT = 8;
