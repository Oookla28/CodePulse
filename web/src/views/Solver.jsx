import { useEffect, useState } from "react";
import { AlertTriangle, BrainCircuit, Code2, FileText, Lightbulb, ShieldCheck, Sparkles } from "lucide-react";

import AiConfigBar, { CopyButton } from "../components/AiConfigBar.jsx";
import MarkdownPreview from "../components/MarkdownPreview.jsx";
import { api } from "../services/api.js";
import { pasteRichStatement } from "../services/clipboardMarkdown.js";

const EXAMPLE = "# Two Sum\n\nGiven $n$ integers and $x$, find two positions whose values sum to $x$.\n\n## Constraints\n\n$1 \\le n \\le 2 \\cdot 10^5$.";

export default function Solver() {
  const [statement, setStatement] = useState(""); const [analysis, setAnalysis] = useState(""); const [reasoning, setReasoning] = useState("");
  const [mode, setMode] = useState("edit"); const [language, setLanguage] = useState("C++17");
  const [busy, setBusy] = useState(false); const [loading, setLoading] = useState(true); const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    api.getWorkspace("solver").then((stored) => { if (active) { setStatement(stored.source || ""); setAnalysis(stored.result || ""); setReasoning(stored.reasoning || ""); setLanguage(stored.language || "C++17"); } }).catch((err) => setError(err.message)).finally(() => setLoading(false));
    return () => { active = false; };
  }, []);

  useEffect(() => {
    if (loading) return undefined;
    const timer = window.setTimeout(() => { api.saveWorkspace("solver", { source: statement, result: analysis, reasoning, language }).catch((err) => setError(err.message)); }, 700);
    return () => window.clearTimeout(timer);
  }, [statement, analysis, reasoning, language, loading]);

  const updateStatement = (value) => setStatement(value);
  const format = () => { updateStatement(api.formatMarkdown(statement)); setMode("preview"); };
  const run = async () => {
    if (!statement.trim()) { setError("请先粘贴完整题面"); return; }
    setBusy(true); setError("");
    try { const result = await api.solve(statement, language); setStatement(result.formatted_statement); setAnalysis(result.analysis); setReasoning(result.reasoning || ""); }
    catch (err) { setError(err.message); }
    finally { setBusy(false); }
  };

  return (
    <div className="page solver-page">
      <header className="page-header"><div><span className="eyebrow">HEURISTIC SOLVER</span><h1>AI 启发式解题</h1><p>公式使用 KaTeX 排版；先观察与推导，最后给参考代码。</p></div><div className="status-chip"><ShieldCheck size={13} /> 云端账号自动保存</div></header>
      <div className="learning-disclaimer"><AlertTriangle size={15} /><div><b>LLM能力有限，分析内容仅供参考</b><span>请自行验证算法正确性、复杂度与边界条件，切勿在正式比赛中盲目提交。</span></div></div>
      <AiConfigBar />
      <div className="solver-steps" aria-label="解题流程">{[[Lightbulb, "1", "理解与观察"], [BrainCircuit, "2", "推导算法"], [FileText, "3", "证明与复杂度"], [Code2, "4", "参考代码"]].map(([Icon, number, text]) => <div key={number}><span><Icon size={14} /></span><small>{number}</small><b>{text}</b></div>)}</div>
      {error && <div className="inline-status error">{error}</div>}
      <section className="solver-workspace">
        <article className="solver-pane">
          <header><div><FileText size={15} /><b>题面输入</b></div><div className="pane-actions"><div className="view-tabs"><button className={mode === "edit" ? "active" : ""} onClick={() => setMode("edit")}>编辑</button><button className={mode === "preview" ? "active" : ""} onClick={() => setMode("preview")}>预览</button></div><button className="pane-action" onClick={format} disabled={!statement}><Sparkles size={13} />整理格式</button><CopyButton value={statement} /></div></header>
          <div className="solver-editor">{mode === "edit" ? <textarea value={statement} onPaste={(event) => pasteRichStatement(event, statement, updateStatement)} onChange={(event) => updateStatement(event.target.value)} placeholder={loading ? "正在读取云端草稿..." : "直接从题目网页粘贴..."} /> : statement ? <MarkdownPreview content={statement} /> : <div className="editor-empty">暂无可预览内容</div>}</div>
          <footer><button className="text-button" onClick={() => { updateStatement(EXAMPLE); setMode("edit"); }}>载入示例</button><label>代码语言<select value={language} onChange={(event) => setLanguage(event.target.value)}><option>C++17</option><option>Python 3</option><option>Java 17</option></select></label><button className="primary-button" onClick={run} disabled={busy}><Sparkles size={15} className={busy ? "spin" : ""} />{busy ? "正在推导" : "启发式解题"}</button></footer>
        </article>
        <article className="solver-pane result"><header><div><BrainCircuit size={15} /><b>教学式分析</b></div><CopyButton value={analysis} label="复制分析" /></header><div className="solver-result">{reasoning && <details className="reasoning-panel"><summary><BrainCircuit size={14} />查看模型推理过程</summary><MarkdownPreview content={reasoning} /></details>}{busy && !analysis ? <div className="skeleton-lines">{[92, 76, 84, 64, 88, 70].map((width) => <i key={width} style={{ width: `${width}%` }} />)}</div> : analysis ? <MarkdownPreview content={analysis} /> : <div className="solver-empty"><span><Lightbulb size={22} /></span><h3>先思考，再看答案</h3><p>AI 会先给关键观察与推导，完整代码放在最后。</p></div>}</div></article>
      </section>
    </div>
  );
}
