import { useEffect, useState } from "react";
import { ArrowRight, Braces, Cloud, MailCheck } from "lucide-react";

import { useAuth } from "../state/AuthContext.jsx";

export default function AuthScreen() {
  const { authenticate, cloudConfigured } = useAuth();
  const [mode, setMode] = useState("login");
  const [form, setForm] = useState({ username: "", email: "", password: "" });
  const [error, setError] = useState(""); const [notice, setNotice] = useState(""); const [busy, setBusy] = useState(false);
  const [cooldown, setCooldown] = useState(0);

  useEffect(() => {
    if (!cooldown) return undefined;
    const timer = window.setInterval(() => setCooldown((value) => Math.max(0, value - 1)), 1000);
    return () => window.clearInterval(timer);
  }, [cooldown > 0]);

  const submit = async (event) => {
    event.preventDefault(); setError(""); setNotice(""); setBusy(true);
    try {
      const result = await authenticate(mode, form);
      if (mode === "register" && !result) {
        setNotice("注册成功。请打开验证邮件确认邮箱，然后返回登录。");
        setMode("login");
      }
    } catch (err) {
      setError(err.message);
      if (/频繁|rate limit/i.test(err.message)) setCooldown(60);
    }
    finally { setBusy(false); }
  };

  return (
    <main className="auth-page">
      <section className="auth-intro">
        <div className="brand-lockup"><span><Braces size={20} /></span> CodePulse</div>
        <div className="auth-copy"><div className="eyebrow"><Cloud size={14} /> CLOUD ACCOUNT</div><h1>ACM 备战终端</h1></div>
        <small><Cloud size={12} /> Supabase 云端账号</small>
      </section>
      <section className="auth-form-side">
        <form className="auth-card" onSubmit={submit}>
          <div className="auth-card-head"><h2>{mode === "login" ? "欢迎回来" : "创建账号"}</h2><p>账号与训练数据可跨浏览器同步</p></div>
          <div className="segmented"><button type="button" className={mode === "login" ? "active" : ""} onClick={() => { setMode("login"); setError(""); }}>登录</button><button type="button" className={mode === "register" ? "active" : ""} onClick={() => { setMode("register"); setError(""); }}>注册</button></div>
          {!cloudConfigured && <div className="form-error">云端服务尚未配置，暂时无法注册或登录</div>}
          {error && <div className="form-error">{error}</div>}
          {notice && <div className="inline-status success"><MailCheck size={14} />{notice}</div>}
          {mode === "register" && <label className="field"><span>用户名</span><input autoComplete="username" value={form.username} onChange={(event) => setForm({ ...form, username: event.target.value })} placeholder="3-24 位字母、数字或下划线" required /></label>}
          <label className="field"><span>邮箱</span><input type="email" autoComplete="email" value={form.email} onChange={(event) => setForm({ ...form, email: event.target.value })} placeholder="name@example.com" required /></label>
          <label className="field"><span>密码</span><input type="password" autoComplete={mode === "login" ? "current-password" : "new-password"} value={form.password} onChange={(event) => setForm({ ...form, password: event.target.value })} placeholder="至少 8 位" required /></label>
          <button className="primary-button auth-submit" disabled={busy || !cloudConfigured || cooldown > 0}>{busy ? "请稍候..." : cooldown > 0 ? "请 " + cooldown + " 秒后再试" : mode === "login" ? "进入工作台" : "创建云端账号"}<ArrowRight size={16} /></button>
        </form>
      </section>
    </main>
  );
}
