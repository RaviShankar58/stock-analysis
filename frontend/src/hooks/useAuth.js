import { useCallback, useSyncExternalStore } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { api } from "../api/client";
import { authStore } from "../lib/storage";

const ME = "me";

/**
 * The logged-in user. The session ({ token, user }) lives in localStorage; the user is
 * re-checked with the server once per visit (an expired token logs you out).
 */
export function useAuth() {
  const session = useSyncExternalStore(authStore.subscribe, authStore.getSnapshot);
  const token = session?.token || null;
  const queryClient = useQueryClient();

  const me = useQuery({
    queryKey: [ME, token],
    queryFn: api.me,
    enabled: Boolean(token),
    staleTime: 5 * 60_000,
    retry: false,
  });
  // the saved copy shows instantly (and while the server is waking up)
  const user = token ? me.data?.user || session?.user || null : null;

  const signIn = useCallback(
    (next) => {
      authStore.set({ token: next.token, user: next.user });
      queryClient.setQueryData([ME, next.token], { user: next.user });
    },
    [queryClient]
  );

  const signOut = useCallback(() => {
    authStore.set(null);
    queryClient.removeQueries({ queryKey: [ME] });
    queryClient.removeQueries({ queryKey: ["myFeed"] });
  }, [queryClient]);

  /** Replace the followed-stocks list everywhere (query cache + saved session). */
  const setFollowed = useCallback(
    (stocks) => {
      const current = authStore.getSnapshot();
      if (!current?.token) return;
      const patch = (u) => (u ? { ...u, followedStocks: stocks } : u);
      queryClient.setQueryData([ME, current.token], (d) => (d ? { user: patch(d.user) } : { user: patch(current.user) }));
      authStore.set({ ...current, user: patch(current.user) });
    },
    [queryClient]
  );

  return { user, token, isLoggedIn: Boolean(token && user), signIn, signOut, setFollowed };
}
