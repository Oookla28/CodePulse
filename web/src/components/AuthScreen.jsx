import { useState } from "react";
import { ArrowRight, Braces, CheckCircle2, Github, Sparkles } from "lucide-react";

import { useAuth } from "../state/AuthContext.jsx";

export default function AuthScreen() {
  const { authenticate } = useAuth();
  const [mode, setMode] = useState("login");
  const [form, setForm] = useState({ username: "", email: "", password: "" });
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const submit = async (event) => {
    event.preventDefault(); setError(""); setBusy(true);
    try { await authenticate(mode, form); }
    catch (err) { setError(err.message); }
    finally { setBusy(false); }
  };

  return (
    <main className="auth-page">
      <section className="auth-intro">
        <div className="brand-lockup"><span><Braces size={20} /></span> CodePulse</div>
        <div className="auth-copy">
          <div className="eyebrow"><Sparkles size={14} /> ACM PREP WORKSPACE</div>
          <h1>让每一次训练，<br />都有清晰的反馈。</h1>
          <p>模板、题面翻译、Codeforces 能力画像、周报与训练社区，集中在一个安静的工作空间。</p>
          <ul>
            <li><CheckCircle2 size={16} /> 自选 DeepSeek V4 模型与个人 API Key</li>
            <li><CheckCircle2 size={16} /> 真实 CF Accepted 数据同步与去重</li>
            <li><CheckCircle2 size={16} /> 关注、好友与个人头像</li>
          </ul>
        </div>
        <small><Github size={12} /> GitHub Pages · 本地优先存储</small>
      </section>
      <section className="auth-form-side">
        <form className="auth-card" onSubmit={submit}>
          <div className="auth-card-head"><h2>{mode === "login" ? "欢迎回来" : "创建训练账号"}</h2><p>账号数据仅保存在当前浏览器</p></div>
          <div className="segmented"><button type="button" className={mode === "login" ? "active" : ""} onClick={() => setMode("login")}>登录</button><button type="button" className={mode === "register" ? "active" : ""} onClick={() => setMode("register")}>注册</button></div>
          {error && <div className="form-error">{error}</div>}
          <label className="field"><span>用户名</span><input autoComplete="username" value={form.username} onChange={(e) => setForm({ ...form, username: e.target.value })} placeholder="3-24 个字符" required /></label>
          {mode === "register" && <label className="field"><span>邮箱 <em>可选</em></span><input type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} placeholder="name@example.com" /></label>}
          <label className="field"><span>密码</span><input type="password" autoComplete={mode === "login" ? "current-password" : "new-password"} value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} placeholder="至少 8 位" required /></label>
          <button className="primary-button auth-submit" disabled={busy}>{busy ? "请稍候..." : mode === "login" ? "进入工作台" : "创建并进入"}<ArrowRight size={16} /></button>
        </form>
      </section>
    </main>
  );
}

