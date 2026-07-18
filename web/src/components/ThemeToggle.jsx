import { useEffect, useState } from "react";
import { Moon, Sun } from "lucide-react";

const STORAGE_KEY = "codepulse_theme";

function preferredTheme() {
  const stored = localStorage.getItem(STORAGE_KEY);
  if (stored === "dark" || stored === "light") return stored;
  return window.matchMedia?.("(prefers-color-scheme: dark)").matches ? "dark" : "light";
}

export default function ThemeToggle() {
  const [theme, setTheme] = useState(preferredTheme);

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    document.documentElement.style.colorScheme = theme;
    localStorage.setItem(STORAGE_KEY, theme);
  }, [theme]);

  const dark = theme === "dark";
  return (
    <div className="theme-control">
      <span className="theme-control-label">外观</span>
      <button
        type="button"
        className={`theme-switch ${dark ? "dark" : ""}`}
        role="switch"
        aria-checked={dark}
        aria-label={dark ? "切换为浅色模式" : "切换为深色模式"}
        title={dark ? "切换为浅色模式" : "切换为深色模式"}
        onClick={() => setTheme(dark ? "light" : "dark")}
      >
        <Sun size={12} />
        <Moon size={12} />
        <i />
      </button>
    </div>
  );
}
