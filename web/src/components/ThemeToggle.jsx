import { useEffect, useState } from "react";
import { Moon, Sun } from "lucide-react";

import { api } from "../services/api.js";
import { useAuth } from "../state/AuthContext.jsx";

const STORAGE_KEY = "codepulse_theme";

export default function ThemeToggle() {
  const { user, setUser } = useAuth();
  const [theme, setTheme] = useState(user?.theme || localStorage.getItem(STORAGE_KEY) || "light");

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    document.documentElement.style.colorScheme = theme;
    localStorage.setItem(STORAGE_KEY, theme);
  }, [theme]);

  const toggle = async () => {
    const next = theme === "dark" ? "light" : "dark";
    setTheme(next);
    try { await api.updateTheme(next); setUser((current) => ({ ...current, theme: next })); }
    catch { /* Keep the local visual choice if the network is temporarily unavailable. */ }
  };

  const dark = theme === "dark";
  return (
    <div className="theme-control">
      <span className="theme-control-label">外观</span>
      <button type="button" className={`theme-switch ${dark ? "dark" : ""}`} role="switch" aria-checked={dark} aria-label={dark ? "切换为浅色模式" : "切换为深色模式"} title={dark ? "切换为浅色模式" : "切换为深色模式"} onClick={toggle}>
        <Sun size={12} /><Moon size={12} /><i />
      </button>
    </div>
  );
}
