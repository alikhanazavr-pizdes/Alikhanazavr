"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { api } from "./api";

type SessionUser = { email: string; language: "kk" | "ru" };
type Session = { user: SessionUser | null; loading: boolean; refresh: () => Promise<void> };

const SessionContext = createContext<Session>({ user: null, loading: true, refresh: async () => {} });
export const useSession = () => useContext(SessionContext);

export function SessionProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<{ user: SessionUser | null; loading: boolean }>({ user: null, loading: true });

  const refresh = useCallback(async () => {
    const session = await api<{ user: SessionUser | null }>("/api/session").catch(() => ({ user: null }));
    setState({ user: session.user, loading: false });
  }, []);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- state is set after the request
    void refresh();
  }, [refresh]);

  const value = useMemo(() => ({ ...state, refresh }), [state, refresh]);
  return <SessionContext value={value}>{children}</SessionContext>;
}
