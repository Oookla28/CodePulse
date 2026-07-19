import { useEffect, useRef, useState } from "react";
import {
  Bot, Camera, ExternalLink, Eye, EyeOff, KeyRound,
  Link2, LogOut, Save, ShieldCheck, UserRound,
} from "lucide-react";

import { api } from "../services/api.js";
import { useAuth } from "../state/AuthContext.jsx";
import Modal from "./Modal.jsx";

function unwrapUser(result) {
  return result?.user || result?.session?.user || result;
}

export default function SettingsModalCloud({ onClose }) {
  const { user, setUser, logout } = useAuth();
  const fileInput = useRef(null);
  const [tab, setTab] = useState("profile");
  const [profile, setProfile] = useState({
    username: user.username || "",
    email: user.email || "",
    avatar: user.avatar || "",
  });
  const [bindings, setBindings] = useState({
    cf_handle: user.cf_handle || "",
    atcoder_handle: user.atcoder_handle || "",
    luogu_handle: user.luogu_handle || "",
    pta_handle: user.pta_handle || "",
    nowcoder_handle: user.nowcoder_handle || "",
  });
  const [ai, setAi] = useState(() => {
    const saved = api.getAiSettings();
    const model = ["deepseek-v4-flash", "deepseek-v4-pro"].includes(saved.model)
      ? saved.model
      : "deepseek-v4-flash";
    return { ...saved, model };
  });
  const [passwords, setPasswords] = useState({ new_password: "", confirm: "" });
  const [showKey, setShowKey] = useState(false);
  const [status, setStatus] = useState({ type: "", text: "" });
  const [busy, setBusy] = useState(false);

  useEffect(() => setStatus({ type: "", text: "" }), [tab]);

  const run = async (action, fallback = "保存成功") => {
    setBusy(true);
    setStatus({ type: "", text: "" });
    try {
      const message = await action();
      setStatus({ type: "success", text: message || fallback });
    } catch (error) {
      setStatus({ type: "error", text: error.message || "操作失败，请稍后重试" });
    } finally {
      setBusy(false);
    }
  };

  const chooseAvatar = (event) => {
    const file = event.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      setStatus({ type: "error", text: "请选择图片文件" });
      return;
    }
    if (file.size > 1.5 * 1024 * 1024) {
      setStatus({ type: "error", text: "头像不能超过 1.5 MB" });
      return;
    }
    const reader = new FileReader();
    reader.onload = () => setProfile((value) => ({ ...value, avatar: String(reader.result) }));
    reader.readAsDataURL(file);
  };

  const saveProfile = () => run(async () => {
    const result = await api.updateProfile({
      username: profile.username.trim(),
      email: profile.email.trim(),
      avatar: profile.avatar,
    });
    const nextUser = unwrapUser(result);
    if (nextUser?.id) setUser(nextUser);
    return profile.email.trim() !== (user.email || "")
      ? "资料已保存；如邮箱发生变化，请按邮件提示完成确认"
      : "个人资料已同步到账号";
  });

  const saveBindings = () => run(async () => {
    const result = await api.updateBindings({
      cf_handle: bindings.cf_handle.trim(),
      atcoder_handle: bindings.atcoder_handle.trim(),
      luogu_handle: bindings.luogu_handle.trim(),
      pta_handle: bindings.pta_handle.trim(),
      nowcoder_handle: bindings.nowcoder_handle.trim(),
    });
    const nextUser = unwrapUser(result);
    if (nextUser?.id) setUser(nextUser);
    return "平台绑定已同步到账号";
  });

  const saveAi = () => run(async () => {
    setAi(api.saveAiSettings(ai));
    return "AI 配置已保存在当前设备";
  });

  const savePassword = () => run(async () => {
    if (passwords.new_password.length < 8) throw new Error("新密码至少需要 8 位");
    if (passwords.new_password !== passwords.confirm) throw new Error("两次输入的新密码不一致");
    await api.updatePassword({ new_password: passwords.new_password });
    setPasswords({ new_password: "", confirm: "" });
    return "密码已更新，可在其他设备使用新密码登录";
  });

  const signOut = async () => {
    setBusy(true);
    setStatus({ type: "", text: "" });
    try {
      await logout();
      onClose();
    } catch (error) {
      setStatus({ type: "error", text: error.message || "退出失败，请稍后重试" });
      setBusy(false);
    }
  };

  const tabs = [
    ["profile", "个人资料", UserRound],
    ["bindings", "账号绑定", Link2],
    ["ai", "AI 模型", Bot],
    ["security", "安全", KeyRound],
  ];

  return (
    <Modal title="账号设置" subtitle="管理账号资料、平台绑定与本设备 AI 配置" onClose={onClose}>
      <div className="settings-tabs">
        {tabs.map(([id, label, Icon]) => (
          <button key={id} className={tab === id ? "active" : ""} onClick={() => setTab(id)}>
            <Icon size={14} />{label}
          </button>
        ))}
      </div>
      {status.text && <div className={`inline-status ${status.type}`}>{status.text}</div>}

      {tab === "profile" && <div className="settings-panel">
        <div className="avatar-editor">
          <button className="avatar-preview" onClick={() => fileInput.current?.click()}>
            {profile.avatar
              ? <img src={profile.avatar} alt="头像预览" />
              : <span>{profile.username.slice(0, 1).toUpperCase()}</span>}
            <i><Camera size={14} /></i>
          </button>
          <div>
            <b>个人头像</b>
            <p>支持 JPG、PNG、WebP，最大 1.5 MB</p>
            <button className="text-button" onClick={() => fileInput.current?.click()}>选择图片</button>
          </div>
          <input ref={fileInput} hidden type="file" accept="image/png,image/jpeg,image/webp,image/gif" onChange={chooseAvatar} />
        </div>
        <label className="field"><span>用户名</span><input value={profile.username} onChange={(event) => setProfile({ ...profile, username: event.target.value })} minLength={3} maxLength={24} /></label>
        <label className="field"><span>邮箱</span><input type="email" value={profile.email} onChange={(event) => setProfile({ ...profile, email: event.target.value })} /></label>
        <button className="primary-button" onClick={saveProfile} disabled={busy}><Save size={15} />保存并同步</button>
      </div>}

      {tab === "bindings" && <div className="settings-panel">
        <label className="field"><span>Codeforces Handle</span><input value={bindings.cf_handle} onChange={(event) => setBindings({ ...bindings, cf_handle: event.target.value })} placeholder="例如 tourist" /></label>
        <label className="field"><span>AtCoder ID</span><input value={bindings.atcoder_handle} onChange={(event) => setBindings({ ...bindings, atcoder_handle: event.target.value })} placeholder="例如 chokudai" /></label>
        <label className="field"><span>洛谷 UID</span><input value={bindings.luogu_handle} onChange={(event) => setBindings({ ...bindings, luogu_handle: event.target.value })} placeholder="数字 UID，不是用户名" /></label>
        <label className="field"><span>PTA 账号</span><input value={bindings.pta_handle} onChange={(event) => setBindings({ ...bindings, pta_handle: event.target.value })} placeholder="邮箱或平台昵称" /></label>
        <p className="security-note">PTA 邀请码仅用于加入受邀题集，是可选入口；不填写邀请码也可以直接使用 PTA。</p>
        <label className="field"><span>牛客账号</span><input value={bindings.nowcoder_handle} onChange={(event) => setBindings({ ...bindings, nowcoder_handle: event.target.value })} placeholder="用户名或个人主页 ID" /></label>
        <button className="primary-button" onClick={saveBindings} disabled={busy}><Save size={15} />保存并同步</button>
      </div>}

      {tab === "ai" && <div className="settings-panel">
        <div className="privacy-note"><ShieldCheck size={16} /><p><b>仅保存在当前设备</b><br />API Key 不会上传到账号、Supabase 或 GitHub，也不会随账号同步。</p></div>
        <label className="field"><span>DeepSeek 模型</span><select value={ai.model} onChange={(event) => setAi({ ...ai, model: event.target.value })}><option value="deepseek-v4-flash">V4 Flash · 快速</option><option value="deepseek-v4-pro">V4 Pro · 强力</option></select></label>
        <label className="field"><span>API Key</span><div className="secret-input"><input type={showKey ? "text" : "password"} value={ai.apiKey} onChange={(event) => setAi({ ...ai, apiKey: event.target.value })} placeholder="sk-..." autoComplete="off" /><button type="button" onClick={() => setShowKey((value) => !value)} aria-label={showKey ? "隐藏 API Key" : "显示 API Key"}>{showKey ? <EyeOff size={15} /> : <Eye size={15} />}</button></div></label>
        <a className="apply-key-link" href="https://platform.deepseek.com/usage" target="_blank" rel="noreferrer">没有 API Key？点击申请 <ExternalLink size={13} /></a>
        <button className="primary-button" onClick={saveAi} disabled={busy}><Save size={15} />保存到本设备</button>
      </div>}

      {tab === "security" && <div className="settings-panel">
        <label className="field"><span>新密码</span><input type="password" autoComplete="new-password" value={passwords.new_password} onChange={(event) => setPasswords({ ...passwords, new_password: event.target.value })} placeholder="至少 8 位" /></label>
        <label className="field"><span>确认新密码</span><input type="password" autoComplete="new-password" value={passwords.confirm} onChange={(event) => setPasswords({ ...passwords, confirm: event.target.value })} /></label>
        <p className="security-note">密码由 Supabase Auth 管理，更新后对所有设备生效。</p>
        <button className="primary-button" onClick={savePassword} disabled={busy}><KeyRound size={15} />更新密码</button>
      </div>}

      <footer className="settings-footer"><button className="ghost-button danger-text" onClick={signOut} disabled={busy}><LogOut size={15} />退出登录</button></footer>
    </Modal>
  );
}
