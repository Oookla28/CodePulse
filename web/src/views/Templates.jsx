import { useEffect, useMemo, useState } from "react";
import { Check, ChevronDown, Copy, FileCode2, Plus, Search, Star, Trash2 } from "lucide-react";

import EmptyState from "../components/EmptyState.jsx";
import Modal from "../components/Modal.jsx";
import { api } from "../services/api.js";

const CATEGORIES = ["图论", "动态规划", "数据结构", "字符串", "数学", "搜索", "其他"];

export default function Templates() {
  const [items, setItems] = useState([]);
  const [selectedKey, setSelectedKey] = useState("");
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState("全部");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [copied, setCopied] = useState(false);
  const [creating, setCreating] = useState(false);
  const [form, setForm] = useState({ title: "", category: "其他", complexity: "", code: "" });

  const load = async () => {
    try {
      const data = await api.templates(); setItems(data); setSelectedKey((key) => key || data[0]?.key || "");
    } catch (err) { setError(err.message); }
    finally { setLoading(false); }
  };
  useEffect(() => { load(); }, []);

  const filtered = useMemo(() => items.filter((item) => {
    const text = `${item.title} ${item.filename} ${item.category}`.toLowerCase();
    const matchFilter = filter === "全部" || (filter === "收藏" ? item.favorite : item.category === filter);
    return matchFilter && text.includes(query.trim().toLowerCase());
  }), [items, filter, query]);
  const selected = items.find((item) => item.key === selectedKey) || filtered[0];
  const grouped = useMemo(() => Object.groupBy ? Object.groupBy(filtered, (item) => item.category) : filtered.reduce((all, item) => ({ ...all, [item.category]: [...(all[item.category] || []), item] }), {}), [filtered]);

  const toggleFavorite = async (item) => {
    const favorite = !item.favorite;
    setItems((current) => current.map((value) => value.key === item.key ? { ...value, favorite } : value));
    try { await api.favoriteTemplate(item.key, favorite); }
    catch (err) { setError(err.message); load(); }
  };
  const copy = async () => {
    await navigator.clipboard.writeText(selected.code); setCopied(true); setTimeout(() => setCopied(false), 1400);
  };
  const create = async () => {
    if (!form.title.trim() || !form.code.trim()) { setError("模板名称和代码不能为空"); return; }
    const key = `custom_${Date.now()}`;
    await api.createTemplate({ ...form, key, filename: `${form.title.trim().replace(/\s+/g, "_")}.cpp` });
    setCreating(false); setForm({ title: "", category: "其他", complexity: "", code: "" });
    setSelectedKey(key); await load();
  };
  const remove = async (item) => {
    if (!window.confirm(`删除自定义模板“${item.title}”？`)) return;
    await api.deleteTemplate(item.key); setSelectedKey(""); await load();
  };

  return (
    <div className="template-layout">
      <section className="template-browser">
        <header className="panel-title"><div><span className="eyebrow">ALGORITHM LIBRARY</span><h1>代码模板</h1></div><button className="icon-button" onClick={() => setCreating(true)} title="新建模板"><Plus size={18} /></button></header>
        <div className="search-box"><Search size={15} /><input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="搜索模板或文件名" /></div>
        <div className="filter-row">{["全部", "收藏", ...CATEGORIES].map((item) => <button key={item} className={filter === item ? "active" : ""} onClick={() => setFilter(item)}>{item}</button>)}</div>
        <div className="template-tree">
          {loading && <p className="muted">正在加载...</p>}
          {error && <p className="error-text">{error}</p>}
          {Object.entries(grouped).map(([category, list]) => <div className="tree-group" key={category}>
            <div className="tree-heading"><ChevronDown size={14} />{category}<span>{list.length}</span></div>
            {list.map((item) => <button key={item.key} className={`tree-item ${selected?.key === item.key ? "active" : ""}`} onClick={() => setSelectedKey(item.key)}>
              <FileCode2 size={14} /><span>{item.filename}</span>
              <Star size={13} className={item.favorite ? "favorite" : ""} fill={item.favorite ? "currentColor" : "none"} onClick={(e) => { e.stopPropagation(); toggleFavorite(item); }} />
              {item.is_custom && <Trash2 size={13} className="delete-icon" onClick={(e) => { e.stopPropagation(); remove(item); }} />}
            </button>)}
          </div>)}
        </div>
        <button className="add-template" onClick={() => setCreating(true)}><Plus size={15} />添加自定义模板</button>
      </section>
      <section className="code-viewer">
        {selected ? <>
          <header className="code-header"><div><span>{selected.filename}</span><small>{selected.title}</small></div><div><span className="complexity">{selected.complexity || "-"}</span><button className="secondary-button" onClick={copy}>{copied ? <Check size={15} /> : <Copy size={15} />}{copied ? "已复制" : "复制代码"}</button></div></header>
          <div className="code-area"><pre><code>{selected.code}</code></pre></div>
        </> : <EmptyState icon={FileCode2} title="选择一个模板" description="从左侧浏览算法模板，或创建自己的竞赛板子。" />}
      </section>
      {creating && <Modal title="新建自定义模板" subtitle="把常用实现整理成可复用的竞赛板子" onClose={() => setCreating(false)} wide>
        <div className="template-form-grid">
          <label className="field"><span>模板名称</span><input value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} placeholder="例如：树链剖分" /></label>
          <label className="field"><span>分类</span><select value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })}>{CATEGORIES.map((item) => <option key={item}>{item}</option>)}</select></label>
        </div>
        <label className="field"><span>时间复杂度</span><input value={form.complexity} onChange={(e) => setForm({ ...form, complexity: e.target.value })} placeholder="O(n log n)" /></label>
        <label className="field"><span>代码</span><textarea className="code-input" value={form.code} onChange={(e) => setForm({ ...form, code: e.target.value })} placeholder="粘贴 C++ 模板代码..." /></label>
        <div className="modal-actions"><button className="ghost-button" onClick={() => setCreating(false)}>取消</button><button className="primary-button" onClick={create}>保存模板</button></div>
      </Modal>}
    </div>
  );
}

