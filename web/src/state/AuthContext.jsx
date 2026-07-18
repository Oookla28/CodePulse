import { createContext, useCallback, useContext, useEffect, useState } from "react";

import { api, session } from "../services/api.js";

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(Boolean(session.getToken()));

  const logout = useCallback(() => {
    session.setToken("");
    setUser(null);
  }, []);

  useEffect(() => {
    const expire = () => setUser(null);
    window.addEventListener("acm:session-expired", expire);
    if (session.getToken()) {
      api.me().then(setUser).catch(logout).finally(() => setLoading(false));
    }
    return () => window.removeEventListener("acm:session-expired", expire);
  }, [logout]);

  const authenticate = useCallback(async (mode, values) => {
    const result = mode === "register" ? await api.register(values) : await api.login(values);
    session.setToken(result.token);
    setUser(result.user);
  }, []);

  return (
    <AuthContext.Provider value={{ user, setUser, loading, authenticate, logout }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const value = useContext(AuthContext);
  if (!value) throw new Error("useAuth must be used inside AuthProvider");
  return value;
}

