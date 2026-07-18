import { useEffect, useState } from "react";
import { ArrowRight, BookOpen, Check, Languages, ShieldCheck, Sparkles } from "lucide-react";

import AiConfigBar, { CopyButton } from "../components/AiConfigBar.jsx";
import MarkdownPreview from "../components/MarkdownPreview.jsx";
import { api } from "../services/api.js";
import { pasteRichStatement } from "../services/clipboardMarkdown.js";

const EXAMPLE = "# A. Sample Problem\n\nYou are given an array of $n$ integers.\n\n## Input\n\nThe first line contains $n$ ($1 \\le n \\le 2 \\cdot 10^5$).";

export default function Translation() {
  const [source, setSource] = useState(""); const [translation, setTranslation] = useState("");
  const [sourceMode, setSourceMode] = useState("edit"); const [formatted, setFormatted] = useState(false);
  const [busy, setBusy] = useState(false); const [loading, setLoading] = useState(true); const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    api.getWorkspace("translation").then((stored) => { if (active) { setSource(stored.source || ""); setTranslation(stored.result || ""); } }).catch((err) => setError(err.message)).finally(() => setLoading(false));
    return () => { active = false; };
  }, []);

  useEffect(() => {
    if (loading) return undefined;
    const timer = window.setTimeout(() => { api.saveWorkspace("translation", { source, result: translation }).catch((err) => setError(err.message)); }, 700);
    return () => window.clearTimeout(timer);
  }, [source, translation, loading]);

  const updateSource = (value) => setSource(value);
  const format = () => { setSource(api.formatMarkdown(source)); setFormatted(true); setSourceMode("preview"); setTimeout(() => setFormatted(false), 1800); };
  const run = async () => {
    if (!source.trim()) { setError("请先粘贴英文题面"); return; }
    setBusy(true); setError("");
    try { const result = await api.translate(source); setSource(result.formatted_source); setTranslation(result.translation); setFormatted(true); }
    catch (err) { setError(err.message); }
    finally { setBusy(false); }
  };

  return (
    <div className="page translation-page">
      <header className="page-header"><div><span className="eyebrow">TRANSLATION SPACE</span><h1>题干智能翻译</h1><p>优先读取网页富文本，保留下标、指数、样例和段落，再用 KaTeX 清晰排版公式。</p></div><div className="status-chip"><ShieldCheck size={13} /> 云端账号自动保存</div></header>
      <AiConfigBar />
      {error && <div className="inline-status error">{error}</div>}
      {formatted && <div className="inline-status success"><Check size={13} />已整理 Markdown 与数学公式格式</div>}
      <section className="translation-workspace">
        <div className="translation-pane source-pane">
          <header><span><BookOpen size={15} />英文原题</span><div className="pane-actions"><div className="view-tabs"><button className={sourceMode === "edit" ? "active" : ""} onClick={() => setSourceMode("edit")}>编辑</button><button className={sourceMode === "preview" ? "active" : ""} onClick={() => setSourceMode("preview")}>预览</button></div><button className="pane-action" onClick={format} disabled={!source}><Sparkles size={13} />整理格式</button><CopyButton value={source} /></div></header>
          <div className="translation-source-content">{sourceMode === "edit" ? <textarea value={source} onPaste={(event) => pasteRichStatement(event, source, updateSource)} onChange={(event) => { updateSource(event.target.value); setFormatted(false); }} placeholder={loading ? "正在读取云端草稿..." : "直接从 Codeforces / AtCoder 网页粘贴..."} /> : source ? <MarkdownPreview content={source} /> : <div className="editor-empty">暂无可预览内容</div>}</div>
          <footer><span className="account-saved-note"><ShieldCheck size={12} />草稿保存在云端账号</span><button className="text-button" onClick={() => { updateSource(EXAMPLE); setSourceMode("edit"); }}>载入示例</button></footer>
        </div>
        <div className="translation-divider"><ArrowRight size={15} /><button className="translate-button" onClick={run} disabled={busy}><Sparkles size={17} className={busy ? "spin" : ""} />{busy ? "翻译中" : "AI 翻译"}</button></div>
        <div className="translation-pane result-pane"><header><span><Languages size={15} />中文译文</span><div className="pane-actions"><small>GFM + KaTeX Preview</small><CopyButton value={translation} label="复制译文" /></div></header><div className="translation-output">{busy && !translation ? <div className="skeleton-lines">{[92, 76, 84, 64, 88, 70].map((width) => <i key={width} style={{ width: `${width}%` }} />)}</div> : translation ? <MarkdownPreview content={translation} /> : <div className="translation-empty"><span><Sparkles size={22} /></span><h3>译文将在这里清晰呈现</h3><p>公式、表格、列表和样例代码会使用标准排版</p></div>}</div></div>
      </section>
      <footer className="translation-foot"><span><b>$...$</b> 行内公式</span><span><b>$$...$$</b> 独立公式</span><span><b>```</b> 代码块</span><span><b>|...|</b> 表格</span></footer>
    </div>
  );
}
