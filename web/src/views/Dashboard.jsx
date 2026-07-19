import { useEffect, useState } from "react";
import { ArrowUpRight, Award, CalendarDays, Check, Flame, Link2, RefreshCw, Sparkles, Target, TrendingUp, Zap } from "lucide-react";

import Heatmap from "../components/Heatmap.jsx";
import RadarChart from "../components/RadarChart.jsx";
import { api } from "../services/api.js";
import { useAuth } from "../state/AuthContext.jsx";

const EMPTY = { total_solved: 0, active_days: 0, current_streak: 0, weekly_average: 0, daily: [], platforms: [], abilities: [], recommendations: [] };
const PLATFORM_LABELS = { codeforces: "Codeforces", atcoder: "AtCoder", luogu: "洛谷", pta: "PTA", nowcoder: "牛客" };

export default function Dashboard() {
  const { user, setUser } = useAuth();
  const [data, setData] = useState(EMPTY);
  const [handles, setHandles] = useState({
    cf_handle: user.cf_handle || "",
    atcoder_handle: user.atcoder_handle || "",
    luogu_handle: user.luogu_handle || "",
    pta_handle: user.pta_handle || "",
    nowcoder_handle: user.nowcoder_handle || "",
  });
  const [busy, setBusy] = useState(false);
  const [loading, setLoading] = useState(true);
  const [status, setStatus] = useState({ type: "", text: "" });
  const [manualRecord, setManualRecord] = useState({ platform: "luogu", problem_key: "" });
  const [ptaInviteCode, setPtaInviteCode] = useState("");

  useEffect(() => { api.dashboard().then(setData).catch((err) => setStatus({ type: "error", text: err.message })).finally(() => setLoading(false)); }, []);
  const saveBindings = async (nextHandles = handles) => {
    const updated = await api.updateBindings(nextHandles); setUser(updated); return updated;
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
  const bindAndSyncAtCoder = async () => {
    setBusy(true); setStatus({ type: "", text: "" });
    try {
      const updated = await saveBindings();
      if (!updated.atcoder_handle) throw new Error("请输入 AtCoder ID");
      const result = await api.syncAtCoder(); setData(result.dashboard);
      setStatus({ type: "success", text: "已同步 " + result.synced + " 道 AtCoder AC 题目" });
    } catch (err) { setStatus({ type: "error", text: err.message }); }
    finally { setBusy(false); }
  };
  const bindAndOpen = async (key, label, url) => {
    setBusy(true); setStatus({ type: "", text: "" });
    try {
      if (!handles[key]?.trim()) throw new Error("请输入" + label + "账号");
      window.open(url, "_blank", "noopener,noreferrer");
      await saveBindings();
      setStatus({ type: "success", text: label + "账号已保存" });
    } catch (err) { setStatus({ type: "error", text: err.message }); }
    finally { setBusy(false); }
  };
  const openLuogu = async () => {
    setBusy(true); setStatus({ type: "", text: "" });
    try {
      const raw = handles.luogu_handle.trim();
      const uid = /^\d+$/.test(raw) ? raw : raw.match(/luogu\.com\.cn\/user\/(\d+)/i)?.[1];
      if (!uid) throw new Error("洛谷个人主页需要数字 UID；也可以直接粘贴完整个人主页链接");
      const nextHandles = { ...handles, luogu_handle: uid };
      setHandles(nextHandles);
      window.open("https://www.luogu.com.cn/user/" + uid, "_blank", "noopener,noreferrer");
      await saveBindings(nextHandles);
      setStatus({ type: "success", text: "洛谷 UID 已保存并打开个人主页" });
    } catch (err) { setStatus({ type: "error", text: err.message }); }
    finally { setBusy(false); }
  };
  const openPta = async () => {
    setBusy(true); setStatus({ type: "", text: "" });
    try {
      const inviteCode = ptaInviteCode.trim();
      const copyPromise = inviteCode ? navigator.clipboard.writeText(inviteCode) : Promise.resolve();
      window.open("https://pintia.cn/", "_blank", "noopener,noreferrer");
      await copyPromise;
      if (handles.pta_handle.trim()) await saveBindings();
      setStatus({ type: "success", text: inviteCode ? "邀请码已复制；请在 PTA 需要时粘贴" : "已直接打开 PTA；邀请码不是必填项" });
    } catch (err) { setStatus({ type: "error", text: err.message }); }
    finally { setBusy(false); }
  };
  const addManualRecord = async (event) => {
    event.preventDefault(); setBusy(true); setStatus({ type: "", text: "" });
    try {
      const result = await api.addManualSubmission(manualRecord);
      setData(result.dashboard);
      setManualRecord((value) => ({ ...value, problem_key: "" }));
      setStatus({ type: "success", text: "AC 记录已保存到账号" });
    } catch (err) { setStatus({ type: "error", text: err.message }); }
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
        <div className="binding-copy"><span><Link2 size={17} /></span><div><h3>绑定训练平台</h3><p>Codeforces 与 AtCoder 可同步 AC 记录；其他平台保存账号后跳转个人训练页。</p></div></div>
        <div className="binding-controls platform-binding-controls">
          <div><input value={handles.cf_handle} onChange={(e) => setHandles({ ...handles, cf_handle: e.target.value })} placeholder="Codeforces Handle" /><button onClick={bindAndSyncCF} disabled={busy}>绑定并同步 <ArrowUpRight size={14} /></button></div>
          <div><input value={handles.atcoder_handle} onChange={(e) => setHandles({ ...handles, atcoder_handle: e.target.value })} placeholder="AtCoder ID" /><button onClick={bindAndSyncAtCoder} disabled={busy}>绑定并同步 <ArrowUpRight size={14} /></button></div>
          <div><input value={handles.luogu_handle} onChange={(e) => setHandles({ ...handles, luogu_handle: e.target.value })} placeholder="洛谷数字 UID 或个人主页链接" /><button onClick={openLuogu} disabled={busy}>打开个人主页 <ArrowUpRight size={14} /></button></div>
          <div><input value={handles.pta_handle} onChange={(e) => setHandles({ ...handles, pta_handle: e.target.value })} placeholder="PTA 账号" /><button onClick={() => bindAndOpen("pta_handle", "PTA", "https://pintia.cn/")} disabled={busy}>绑定并前往 <ArrowUpRight size={14} /></button></div>
          <div><input value={handles.nowcoder_handle} onChange={(e) => setHandles({ ...handles, nowcoder_handle: e.target.value })} placeholder="牛客账号" /><button onClick={() => bindAndOpen("nowcoder_handle", "牛客", "https://ac.nowcoder.com/")} disabled={busy}>绑定并前往 <ArrowUpRight size={14} /></button></div>
        </div>
        <div className="pta-invite-row">
          <div><b>PTA 邀请码（可选）</b><span>仅在加入受邀题集时填写；不使用邀请码也可以直接进入 PTA。</span></div>
          <input value={ptaInviteCode} onChange={(event) => setPtaInviteCode(event.target.value)} placeholder="可选：输入邀请码" />
          <button type="button" onClick={openPta} disabled={busy}>{ptaInviteCode.trim() ? "复制邀请码并进入" : "不使用邀请码，直接进入"}<ArrowUpRight size={14} /></button>
        </div>
        <form className="manual-record" onSubmit={addManualRecord}>
          <div><b>手动记录 AC</b><span>用于洛谷、PTA、牛客等无法公开同步的平台</span></div>
          <select value={manualRecord.platform} onChange={(event) => setManualRecord({ ...manualRecord, platform: event.target.value })}>
            <option value="luogu">洛谷</option>
            <option value="pta">PTA</option>
            <option value="nowcoder">牛客</option>
          </select>
          <input value={manualRecord.problem_key} onChange={(event) => setManualRecord({ ...manualRecord, problem_key: event.target.value })} placeholder="题号或题目名称" />
          <button type="submit" disabled={busy || !manualRecord.problem_key.trim()}><Check size={14} />记录 AC</button>
        </form>
      </section>
      {status.text && <div className={`inline-status ${status.type}`}>{status.type === "success" && <Check size={14} />}{status.text}</div>}
      <section className="metric-grid">{metrics.map(([label, value, note, Icon, color]) => <article className={`metric-card ${color}`} key={label}><div><span>{label}</span><Icon size={17} /></div><strong>{loading ? "—" : value}</strong><small>{note}</small></article>)}</section>
      <section className="dashboard-grid">
        <article className="surface heatmap-card"><div className="surface-head"><div><span className="surface-icon mint"><CalendarDays size={16} /></span><div><h2>刷题热力图</h2><p>最近 26 周 · 多平台 AC 去重</p></div></div><span className="soft-chip">{data.total_solved} solved</span></div><div className="platform-counts">{data.platforms.map((item) => <span key={item.platform}>{PLATFORM_LABELS[item.platform] || item.platform}<b>{item.count}</b></span>)}</div><Heatmap daily={data.daily} /></article>
        <article className="surface radar-card"><div className="surface-head"><div><span className="surface-icon blue"><Target size={16} /></span><div><h2>能力雷达</h2><p>按核心 Tag 的通过题量归一化</p></div></div></div>{data.abilities.length ? <RadarChart data={data.abilities} /> : <p className="muted center">同步 CF 数据后生成能力画像</p>}</article>
        <article className="surface weakness-card"><div className="surface-head"><div><span className="surface-icon amber"><Zap size={16} /></span><div><h2>薄弱项分析</h2><p>优先补齐低频知识域</p></div></div></div><div className="ability-list">{data.abilities.slice().sort((a, b) => a.count - b.count).slice(0, 5).map((item) => <div key={item.tag}><div><span>{item.label}</span><small>{item.count} 题</small></div><i><b style={{ width: `${item.score}%` }} /></i></div>)}</div></article>
        <article className="surface recommendation-card"><div className="surface-head"><div><span className="surface-icon violet"><Sparkles size={16} /></span><div><h2>今日推荐练题</h2><p>{data.weakest ? `针对当前最弱项：${data.weakest.label}` : "同步后按薄弱 Tag 推荐"}</p></div></div></div><div className="recommendations">{data.recommendations.map((item) => <a href={item.url} target="_blank" rel="noreferrer" key={item.id}><span className="problem-id">{item.id}</span><div><h3>{item.title}</h3><p>#{item.tag} · Rating {item.rating}</p></div><ArrowUpRight size={16} /></a>)}</div></article>
      </section>
    </div>
  );
}

