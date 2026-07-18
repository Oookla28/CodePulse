import { useState } from "react";
import { BarChart3, BookOpenCheck, BookOpenText, Braces, BrainCircuit, Languages, LayoutDashboard, Settings, Users } from "lucide-react";

import AuthScreen from "./components/AuthScreen.jsx";
import SettingsModal from "./components/SettingsModal.jsx";
import ThemeToggle from "./components/ThemeToggle.jsx";
import Community from "./views/Community.jsx";
import Dashboard from "./views/Dashboard.jsx";
import Journal from "./views/Journal.jsx";
import Solver from "./views/Solver.jsx";
import Templates from "./views/Templates.jsx";
import Translation from "./views/Translation.jsx";
import WeeklyReport from "./views/WeeklyReport.jsx";
import { useAuth } from "./state/AuthContext.jsx";

const NAV = [
  ["templates", "代码模板", BookOpenText],
  ["translation", "题干翻译", Languages],
  ["solver", "AI 解题", BrainCircuit],
  ["dashboard", "CF 看板", LayoutDashboard],
  ["weekly", "训练周报", BarChart3],
  ["journal", "训练日志", BookOpenCheck],
  ["community", "训练社区", Users],
];

export default function App() {
  const { user, loading } = useAuth();
  const [view, setView] = useState("templates");
  const [settings, setSettings] = useState(false);

  if (loading) return <div className="app-loading"><span><Braces size={22} /></span><p>正在恢复工作区...</p></div>;
  if (!user) return <AuthScreen />;

  const ActiveView = { templates: Templates, translation: Translation, solver: Solver, dashboard: Dashboard, weekly: WeeklyReport, journal: Journal, community: Community }[view];
  return (
    <div className="app-shell">
      <aside className="sidebar">
        <div className="sidebar-brand"><span><Braces size={18} /></span><div><b>CodePulse</b><small>ACM PREP TERMINAL</small></div></div>
        <nav className="main-nav" aria-label="主导航"><p>WORKSPACE</p>{NAV.map(([id, label, Icon]) => <button key={id} className={view === id ? "active" : ""} onClick={() => setView(id)}><Icon size={17} /><span>{label}</span></button>)}</nav>
        <ThemeToggle />
        <button className="user-menu" onClick={() => setSettings(true)}>
          <span className="avatar">{user.avatar ? <img src={user.avatar} alt="" /> : user.username.slice(0, 1).toUpperCase()}</span>
          <span><b>{user.username}</b><small>账号与 AI 设置</small></span><Settings size={16} />
        </button>
      </aside>
      <main className="workspace"><ActiveView /></main>
      {settings && <SettingsModal onClose={() => setSettings(false)} />}
    </div>
  );
}
