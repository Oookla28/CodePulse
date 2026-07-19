import { useEffect, useState } from "react";
import { ArrowLeft, ArrowRight, BarChart3, Calendar, Minus, Sparkles, Target, TrendingDown, TrendingUp, UserRoundCheck, Users } from "lucide-react";

import MarkdownPreview from "../components/MarkdownPreview.jsx";
import { api } from "../services/api.js";

const shiftWeek = (iso, days) => { const value = new Date(`${iso}T00:00:00`); value.setDate(value.getDate() + days); return value.toISOString().slice(0, 10); };
const gapLabel = (gap) => gap === null ? "数据不足" : gap === 0 ? "持平" : `${gap > 0 ? "领先" : "落后"} ${Math.abs(gap)} 题`;

export default function WeeklyReport() {
  const [report, setReport] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const load = async (week = "") => { setBusy(true); setError(""); try { setReport(await api.weekly(week)); } catch (err) { setError(err.message); } finally { setBusy(false); } };
  useEffect(() => { load(); }, []);
  const generate = async () => { setBusy(true); setError(""); try { setReport(await api.generateWeekly(report.week_start)); } catch (err) { setError(err.message); } finally { setBusy(false); } };
  if (!report) return <div className="page"><div className="page-loading">{error || "正在生成周报数据..."}</div></div>;

  const delta = report.total_diff;
  const DeltaIcon = delta > 0 ? TrendingUp : delta < 0 ? TrendingDown : Minus;
  const tagEntries = Object.entries(report.current.by_tag || {}).sort((a, b) => b[1] - a[1]);
  const maxTag = Math.max(1, ...tagEntries.map(([, value]) => value));
  const comparisons = [
    { title: `同水平选手 · ${report.comparison.skill_band}`, icon: Users, count: report.comparison.peer_count, average: report.comparison.peer_average, gap: report.comparison.peer_gap, empty: "暂无同水平选手训练数据" },
    { title: "好友训练差距", icon: UserRoundCheck, count: report.comparison.friend_count, average: report.comparison.friend_average, gap: report.comparison.friend_gap, empty: "暂无好友训练数据" },
  ];
  return (
    <div className="page weekly-page">
      <header className="page-header"><div><span className="eyebrow">WEEKLY REVIEW</span><h1>训练周报</h1><p>回顾训练密度，并对比同水平选手与好友的真实训练差距。</p></div><button className="primary-button" onClick={generate} disabled={busy}><Sparkles size={16} className={busy ? "spin" : ""} />{busy ? "生成中" : "AI 教练点评"}</button></header>
      {error && <div className="inline-status error">{error}</div>}
      <div className="week-switcher"><button onClick={() => load(shiftWeek(report.week_start, -7))}><ArrowLeft size={15} /></button><span><Calendar size={14} />{report.week_start} — {report.week_end}</span><button onClick={() => load(shiftWeek(report.week_start, 7))}><ArrowRight size={15} /></button></div>
      <section className="weekly-summary">
        <article><span className="surface-icon blue"><BarChart3 size={17} /></span><div><small>本周通过</small><strong>{report.current.total}<em>题</em></strong><p className={delta > 0 ? "positive" : delta < 0 ? "negative" : "muted"}><DeltaIcon size={13} />较上周 {delta > 0 ? "+" : ""}{delta}</p></div></article>
        <article><span className="surface-icon mint"><Calendar size={17} /></span><div><small>活跃天数</small><strong>{report.current.active_days}<em>天</em></strong><p className="muted">保持稳定比突击更重要</p></div></article>
        <article><span className="surface-icon violet"><Users size={17} /></span><div><small>本地用户百分位</small><strong>{report.comparison.percentile}<em>%</em></strong><p className="muted">{report.comparison.active_users} 位活跃注册用户</p></div></article>
        <article><span className="surface-icon amber"><Target size={17} /></span><div><small>本周薄弱项</small><strong className="weak-label">{report.current.weakest_label}</strong><p className="muted">下周优先安排 2-3 题</p></div></article>
      </section>
      <section className="gap-grid">{comparisons.map(({ title, icon: Icon, count, average, gap, empty }) => <article key={title} className={`gap-card ${gap !== null && gap < 0 ? "behind" : ""}`}><span><Icon size={16} /></span><div><small>{title}</small>{count ? <><strong>{gapLabel(gap)}</strong><p>{count} 人平均 {average} 题 · 你本周 {report.current.total} 题</p></> : <><strong>暂无可比数据</strong><p>{empty}</p></>}</div></article>)}</section>
      <section className="weekly-grid">
        <article className="surface tag-distribution"><div className="surface-head"><div><span className="surface-icon blue"><BarChart3 size={16} /></span><div><h2>Tag 分布</h2><p>一道题可能计入多个 Tag</p></div></div></div>{tagEntries.length ? <div className="tag-bars">{tagEntries.map(([tag, count]) => <div key={tag}><div><span>{tag}</span><small>{count}</small></div><i><b style={{ width: `${count / maxTag * 100}%` }} /></i></div>)}</div> : <p className="muted center">本周尚无 Accepted 记录</p>}</article>
        <article className="surface week-comparison"><div className="surface-head"><div><span className="surface-icon mint"><TrendingUp size={16} /></span><div><h2>相比上周</h2><p>各知识域题量变化</p></div></div></div><div className="comparison-list">{Object.entries(report.tag_diff).map(([tag, value]) => <div key={tag}><span>{tag}</span><b className={value > 0 ? "positive" : value < 0 ? "negative" : "muted"}>{value > 0 ? "+" : ""}{value}</b></div>)}{!Object.keys(report.tag_diff).length && <p className="muted center">暂无可比较数据</p>}</div></article>
        <article className="coach-card"><header><span><Sparkles size={17} /></span><div><h2>AI 教练点评</h2><p>包含同水平选手与好友差距；数据不足时不会编造</p></div></header>{report.ai_summary ? <div className="coach-text">{report.ai_reasoning && <details className="reasoning-panel"><summary><Sparkles size={14} />查看模型推理过程</summary><MarkdownPreview content={report.ai_reasoning} /></details>}<MarkdownPreview content={report.ai_summary} /></div> : <div className="coach-empty"><p>点击右上角生成亮点、薄弱项、两类差距和下周三条行动建议。</p><button className="secondary-button" onClick={generate} disabled={busy}><Sparkles size={15} />生成点评</button></div>}</article>
      </section>
    </div>
  );
}
