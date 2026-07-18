import { createContext, useCallback, useContext, useEffect, useState } from "react";

import { api } from "../services/api.js";

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);

  const logout = useCallback(async () => {
    await api.logout();
    setUser(null);
  }, []);

  useEffect(() => {
    let active = true;
    api.getSessionUser().then((value) => { if (active) setUser(value); }).catch(() => { if (active) setUser(null); }).finally(() => { if (active) setLoading(false); });
    const unsubscribe = api.subscribeAuth((value) => { if (active) { setUser(value); setLoading(false); } });
    return () => { active = false; unsubscribe?.(); };
  }, []);

  const authenticate = useCallback(async (mode, values) => {
    const result = mode === "register" ? await api.register(values) : await api.login(values);
    if (result) setUser(result);
    return result;
  }, []);

  return (
    <AuthContext.Provider value={{ user, setUser, loading, authenticate, logout, cloudConfigured: api.cloudConfigured }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const value = useContext(AuthContext);
  if (!value) throw new Error("useAuth must be used inside AuthProvider");
  return value;
}
