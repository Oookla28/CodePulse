import { useEffect, useMemo, useState } from "react";
import { BookOpen, Check, Edit3, Heart, PenLine, Plus, Search, Send, Tag, Trash2, X } from "lucide-react";

import MarkdownPreview from "../components/MarkdownPreview.jsx";
import { journalService } from "../services/journalService.js";
import { useAuth } from "../state/AuthContext.jsx";

const EMPTY_DRAFT = { title: "", content: "", tags: "" };

function timeLabel(value) {
  if (!value) return "";
  return new Intl.DateTimeFormat("zh-CN", { month: "short", day: "numeric", hour: "2-digit", minute: "2-digit" }).format(new Date(value));
}

function Composer({ draft, setDraft, editing, busy, onSubmit, onCancel }) {
  const [mode, setMode] = useState("edit");
  return (
    <section className="journal-composer">
      <div className="journal-composer-top">
        <div><span className="eyebrow">{editing ? "EDIT EXPERIENCE" : "SHARE EXPERIENCE"}</span><h2>{editing ? "修改训练日志" : "记录一次有价值的训练"}</h2></div>
        <div className="journal-mode segmented"><button className={mode === "edit" ? "active" : ""} onClick={() => setMode("edit")}>编辑</button><button className={mode === "preview" ? "active" : ""} onClick={() => setMode("preview")}>Markdown 预览</button></div>
      </div>
      <input className="journal-title-input" value={draft.title} onChange={(event) => setDraft({ ...draft, title: event.target.value })} maxLength={80} placeholder="标题，例如：二分答案中容易忽略的边界" />
      {mode === "edit" ? <textarea className="journal-content-input" value={draft.content} onChange={(event) => setDraft({ ...draft, content: event.target.value })} placeholder={"写下思路、踩坑与复盘，支持 Markdown 和 LaTeX：\n\n## 关键观察\n当 $check(mid)$ 单调时..."} /> : <div className="journal-draft-preview">{draft.content ? <MarkdownPreview content={draft.content} /> : <div className="journal-placeholder">暂无可预览内容</div>}</div>}
      <div className="journal-composer-footer">
        <label className="journal-tags-input"><Tag size={14} /><input value={draft.tags} onChange={(event) => setDraft({ ...draft, tags: event.target.value })} placeholder="标签，用逗号分隔，如 dp, 复盘" /></label>
        <div>{editing && <button className="journal-quiet-button" onClick={onCancel}><X size={15} />取消</button>}<button className="primary-action journal-publish" disabled={busy} onClick={onSubmit}>{busy ? <span className="button-spinner" /> : editing ? <Check size={15} /> : <Send size={15} />}{busy ? "保存中" : editing ? "保存修改" : "发布日志"}</button></div>
      </div>
    </section>
  );
}

export default function Journal() {
  const { user } = useAuth();
  const [journals, setJournals] = useState([]);
  const [draft, setDraft] = useState(EMPTY_DRAFT);
  const [editingId, setEditingId] = useState("");
  const [composerOpen, setComposerOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState("all");
  const [message, setMessage] = useState(null);

  const load = () => journalService.list().then(setJournals).catch((error) => setMessage({ type: "error", text: error.message }));
  useEffect(() => { load(); }, []);

  const visible = useMemo(() => journals.filter((journal) => {
    const text = `${journal.title} ${journal.content} ${journal.author.username} ${journal.tags.join(" ")}`.toLowerCase();
    return text.includes(query.trim().toLowerCase()) && (filter === "all" || journal.isMine);
  }), [journals, query, filter]);

  const resetComposer = () => { setDraft(EMPTY_DRAFT); setEditingId(""); setComposerOpen(false); };
  const submit = async () => {
    setBusy(true); setMessage(null);
    try {
      if (editingId) await journalService.update(editingId, draft); else await journalService.create(draft);
      await load(); resetComposer();
      setMessage({ type: "success", text: editingId ? "日志已更新" : "经验已发布" });
    } catch (error) { setMessage({ type: "error", text: error.message }); }
    finally { setBusy(false); }
  };
  const edit = (journal) => {
    setDraft({ title: journal.title, content: journal.content, tags: journal.tags.join(", ") });
    setEditingId(journal.id); setComposerOpen(true); window.scrollTo({ top: 0, behavior: "smooth" });
  };
  const remove = async (journal) => {
    if (!window.confirm(`确定删除《${journal.title}》吗？此操作无法撤销。`)) return;
    try { await journalService.remove(journal.id); await load(); setMessage({ type: "success", text: "日志已删除" }); }
    catch (error) { setMessage({ type: "error", text: error.message }); }
  };
  const like = async (journal) => {
    try { const updated = await journalService.toggleLike(journal.id); setJournals((items) => items.map((item) => item.id === updated.id ? updated : item)); }
    catch (error) { setMessage({ type: "error", text: error.message }); }
  };

  return (
    <div className="page journal-page">
      <header className="page-header journal-header"><div><span className="eyebrow">TRAINING JOURNAL</span><h1>训练日志</h1><p>分享真实的解题经验、训练复盘和算法笔记。</p></div><button className="primary-action" onClick={() => { resetComposer(); setComposerOpen(true); }}><Plus size={16} />写日志</button></header>
      <div className="journal-account-note"><span><BookOpen size={15} /></span><p><b>内容归属于 {user.username}</b>　日志与点赞按当前账号保存，只展示真实本地注册账号发布的内容。</p></div>
      {message && <div className={`inline-status ${message.type}`}>{message.text}</div>}
      {composerOpen && <Composer draft={draft} setDraft={setDraft} editing={Boolean(editingId)} busy={busy} onSubmit={submit} onCancel={resetComposer} />}
      <div className="journal-toolbar"><div className="search-box journal-search"><Search size={15} /><input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="搜索标题、内容、作者或标签" /></div><div className="segmented"><button className={filter === "all" ? "active" : ""} onClick={() => setFilter("all")}>全部分享</button><button className={filter === "mine" ? "active" : ""} onClick={() => setFilter("mine")}>我的日志</button></div></div>
      <section className="journal-feed">
        {visible.map((journal) => <article className="journal-card" key={journal.id}>
          <header className="journal-card-header"><div className="journal-author"><span className="journal-avatar">{journal.author.avatar ? <img src={journal.author.avatar} alt={journal.author.username} /> : journal.author.username.slice(0, 1).toUpperCase()}</span><div><b>{journal.author.username}</b><small>{timeLabel(journal.createdAt)}{journal.updatedAt !== journal.createdAt ? " · 已编辑" : ""}</small></div></div>{journal.isMine && <span className="journal-own-label">我的日志</span>}</header>
          <h2>{journal.title}</h2>
          <div className="journal-content"><MarkdownPreview content={journal.content} /></div>
          {journal.tags.length > 0 && <div className="journal-tag-list">{journal.tags.map((tag) => <span key={tag}>#{tag}</span>)}</div>}
          <footer className="journal-card-footer"><button className={`journal-like ${journal.liked ? "active" : ""}`} onClick={() => like(journal)}><Heart size={15} fill={journal.liked ? "currentColor" : "none"} />{journal.likeCount || "赞"}</button>{journal.isMine && <div><button onClick={() => edit(journal)}><Edit3 size={14} />编辑</button><button className="danger" onClick={() => remove(journal)}><Trash2 size={14} />删除</button></div>}</footer>
        </article>)}
      </section>
      {!visible.length && <div className="journal-empty"><span><PenLine size={21} /></span><h2>{journals.length ? "没有匹配的日志" : "还没有人发布训练日志"}</h2><p>{journals.length ? "尝试更换关键词或筛选条件。" : "把刚刚解决的问题写成第一篇经验分享吧。"}</p></div>}
    </div>
  );
}
