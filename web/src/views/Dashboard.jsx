import { useEffect, useState } from "react";
import { ArrowUpRight, Award, CalendarDays, Check, Flame, Link2, RefreshCw, Sparkles, Target, TrendingUp, Zap } from "lucide-react";

import Heatmap from "../components/Heatmap.jsx";
import RadarChart from "../components/RadarChart.jsx";
import { api } from "../services/api.js";
import { useAuth } from "../state/AuthContext.jsx";

const EMPTY = { total_solved: 0, active_days: 0, current_streak: 0, weekly_average: 0, daily: [], abilities: [], recommendations: [] };

export default function Dashboard() {
  const { user, setUser } = useAuth();
  const [data, setData] = useState(EMPTY);
  const [handles, setHandles] = useState({ cf_handle: user.cf_handle || "", nowcoder_handle: user.nowcoder_handle || "" });
  const [busy, setBusy] = useState(false);
  const [loading, setLoading] = useState(true);
  const [status, setStatus] = useState({ type: "", text: "" });

  useEffect(() => { api.dashboard().then(setData).catch((err) => setStatus({ type: "error", text: err.message })).finally(() => setLoading(false)); }, []);
  const saveBindings = async () => {
    const updated = await api.updateBindings(handles); setUser(updated); return updated;
  };
  const bindAndSyncCF = async () => {
    setBusy(true); setStatus({ type: "", text: "" });
    try {
      const updated = await saveBindings();
      if (!updated.cf_handle) throw new Error("请输入 Codeforces Handle");
      const result = await api.syncCodeforces(); setData(result.dashboard);
      setStatus({ type: "success", text: `已同步 ${result.synced} 道 Accepted 题目` });
    } catch (err) { setStatus({ type: "error", text: err.message }); }
    finally { setBusy(false); }
  };
  const bindNowcoder = async () => {
    setBusy(true); setStatus({ type: "", text: "" });
    try { await saveBindings(); setStatus({ type: "success", text: "牛客账号已保存" }); window.open("https://ac.nowcoder.com/", "_blank", "noopener,noreferrer"); }
    catch (err) { setStatus({ type: "error", text: err.message }); }
    finally { setBusy(false); }
  };
  const metrics = [
    ["近 26 周题量", data.total_solved, "Accepted 去重", Award, "blue"],
    ["活跃天数", data.active_days, "有通过记录的日期", CalendarDays, "mint"],
    ["连续打卡", `${data.current_streak} 天`, "允许昨日仍在 streak", Flame, "amber"],
    ["周均题量", data.weekly_average, "近 26 周均值", TrendingUp, "violet"],
  ];

  return (
    <div className="page dashboard-page">
      <header className="page-header"><div><span className="eyebrow">CODEFORCES INSIGHTS</span><h1>训练数据看板</h1><p>从真实 Accepted 提交中观察节奏、能力分布与薄弱项。</p></div><button className="secondary-button" onClick={bindAndSyncCF} disabled={busy || !user.cf_handle}><RefreshCw size={15} className={busy ? "spin" : ""} />同步数据</button></header>
      <section className="binding-card">
        <div className="binding-copy"><span><Link2 size={17} /></span><div><h3>绑定训练平台</h3><p>CF 数据通过公开 API 同步；牛客账号用于快速进入训练主页。</p></div></div>
        <div className="binding-controls">
          <div><input value={handles.cf_handle} onChange={(e) => setHandles({ ...handles, cf_handle: e.target.value })} placeholder="Codeforces Handle" /><button onClick={bindAndSyncCF} disabled={busy}>绑定并同步 <ArrowUpRight size={14} /></button></div>
          <div><input value={handles.nowcoder_handle} onChange={(e) => setHandles({ ...handles, nowcoder_handle: e.target.value })} placeholder="牛客账号" /><button onClick={bindNowcoder} disabled={busy}>绑定牛客 <ArrowUpRight size={14} /></button></div>
        </div>
      </section>
      {status.text && <div className={`inline-status ${status.type}`}>{status.type === "success" && <Check size={14} />}{status.text}</div>}
      <section className="metric-grid">{metrics.map(([label, value, note, Icon, color]) => <article className={`metric-card ${color}`} key={label}><div><span>{label}</span><Icon size={17} /></div><strong>{loading ? "—" : value}</strong><small>{note}</small></article>)}</section>
      <section className="dashboard-grid">
        <article className="surface heatmap-card"><div className="surface-head"><div><span className="surface-icon mint"><CalendarDays size={16} /></span><div><h2>刷题热力图</h2><p>最近 26 周</p></div></div><span className="soft-chip">{data.total_solved} solved</span></div><Heatmap daily={data.daily} /></article>
        <article className="surface radar-card"><div className="surface-head"><div><span className="surface-icon blue"><Target size={16} /></span><div><h2>能力雷达</h2><p>按核心 Tag 的通过题量归一化</p></div></div></div>{data.abilities.length ? <RadarChart data={data.abilities} /> : <p className="muted center">同步 CF 数据后生成能力画像</p>}</article>
        <article className="surface weakness-card"><div className="surface-head"><div><span className="surface-icon amber"><Zap size={16} /></span><div><h2>薄弱项分析</h2><p>优先补齐低频知识域</p></div></div></div><div className="ability-list">{data.abilities.slice().sort((a, b) => a.count - b.count).slice(0, 5).map((item) => <div key={item.tag}><div><span>{item.label}</span><small>{item.count} 题</small></div><i><b style={{ width: `${item.score}%` }} /></i></div>)}</div></article>
        <article className="surface recommendation-card"><div className="surface-head"><div><span className="surface-icon violet"><Sparkles size={16} /></span><div><h2>今日推荐练题</h2><p>{data.weakest ? `针对当前最弱项：${data.weakest.label}` : "同步后按薄弱 Tag 推荐"}</p></div></div></div><div className="recommendations">{data.recommendations.map((item) => <a href={item.url} target="_blank" rel="noreferrer" key={item.id}><span className="problem-id">{item.id}</span><div><h3>{item.title}</h3><p>#{item.tag} · Rating {item.rating}</p></div><ArrowUpRight size={16} /></a>)}</div></article>
      </section>
    </div>
  );
}

