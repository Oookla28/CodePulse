import { useEffect, useRef, useState } from "react";
import { Bot, Camera, ExternalLink, Eye, EyeOff, KeyRound, Link2, LogOut, Save, ShieldCheck, UserRound } from "lucide-react";

import { api } from "../services/api.js";
import { useAuth } from "../state/AuthContext.jsx";
import Modal from "./Modal.jsx";

export default function SettingsModal({ onClose }) {
  const { user, setUser, logout } = useAuth();
  const fileInput = useRef(null);
  const [tab, setTab] = useState("profile");
  const [profile, setProfile] = useState({ username: user.username, email: user.email || "", avatar: user.avatar || "" });
  const [bindings, setBindings] = useState({ cf_handle: user.cf_handle || "", nowcoder_handle: user.nowcoder_handle || "" });
  const [ai, setAi] = useState(() => api.getAiSettings());
  const [passwords, setPasswords] = useState({ current_password: "", new_password: "", confirm: "" });
  const [showKey, setShowKey] = useState(false);
  const [status, setStatus] = useState({ type: "", text: "" });
  const [busy, setBusy] = useState(false);

  useEffect(() => setStatus({ type: "", text: "" }), [tab]);

  const run = async (action, success = "保存成功") => {
    setBusy(true); setStatus({ type: "", text: "" });
    try { await action(); setStatus({ type: "success", text: success }); }
    catch (error) { setStatus({ type: "error", text: error.message }); }
    finally { setBusy(false); }
  };

  const chooseAvatar = (event) => {
    const file = event.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith("image/")) { setStatus({ type: "error", text: "请选择图片文件" }); return; }
    if (file.size > 1.5 * 1024 * 1024) { setStatus({ type: "error", text: "头像不能超过 1.5 MB" }); return; }
    const reader = new FileReader();
    reader.onload = () => setProfile((value) => ({ ...value, avatar: String(reader.result) }));
    reader.readAsDataURL(file);
  };

  const saveProfile = () => run(async () => setUser(await api.updateProfile(profile)));
  const saveBindings = () => run(async () => setUser(await api.updateBindings(bindings)));
  const saveAi = () => run(async () => { setAi(api.saveAiSettings(ai)); }, "AI 配置已保存在当前浏览器");
  const savePassword = () => run(async () => {
    if (passwords.new_password !== passwords.confirm) throw new Error("两次输入的新密码不一致");
    await api.updatePassword({ current_password: passwords.current_password, new_password: passwords.new_password });
    logout(); onClose();
  });

  const tabs = [
    ["profile", "个人资料", UserRound], ["bindings", "账号绑定", Link2],
    ["ai", "AI 模型", Bot], ["security", "安全", KeyRound],
  ];

  return (
    <Modal title="账号设置" subtitle="管理头像、资料、平台绑定与 AI 模型" onClose={onClose}>
      <div className="settings-tabs">
        {tabs.map(([id, label, Icon]) => <button key={id} className={tab === id ? "active" : ""} onClick={() => setTab(id)}><Icon size={14} />{label}</button>)}
      </div>
      {status.text && <div className={`inline-status ${status.type}`}>{status.text}</div>}

      {tab === "profile" && <div className="settings-panel">
        <div className="avatar-editor">
          <button className="avatar-preview" onClick={() => fileInput.current?.click()}>
            {profile.avatar ? <img src={profile.avatar} alt="头像预览" /> : <span>{profile.username.slice(0, 1).toUpperCase()}</span>}
            <i><Camera size={14} /></i>
          </button>
          <div><b>个人头像</b><p>支持 JPG、PNG、WebP，最大 1.5 MB</p><button className="text-button" onClick={() => fileInput.current?.click()}>选择图片</button></div>
          <input ref={fileInput} hidden type="file" accept="image/png,image/jpeg,image/webp,image/gif" onChange={chooseAvatar} />
        </div>
        <label className="field"><span>用户名</span><input value={profile.username} onChange={(e) => setProfile({ ...profile, username: e.target.value })} /></label>
        <label className="field"><span>邮箱</span><input type="email" value={profile.email} onChange={(e) => setProfile({ ...profile, email: e.target.value })} placeholder="可选" /></label>
        <button className="primary-button" onClick={saveProfile} disabled={busy}><Save size={15} />保存资料</button>
      </div>}

      {tab === "bindings" && <div className="settings-panel">
        <label className="field"><span>Codeforces Handle</span><input value={bindings.cf_handle} onChange={(e) => setBindings({ ...bindings, cf_handle: e.target.value })} placeholder="例如 tourist" /></label>
        <label className="field"><span>牛客账号</span><input value={bindings.nowcoder_handle} onChange={(e) => setBindings({ ...bindings, nowcoder_handle: e.target.value })} placeholder="用户名或个人主页 ID" /></label>
        <button className="primary-button" onClick={saveBindings} disabled={busy}><Save size={15} />保存绑定</button>
      </div>}

      {tab === "ai" && <div className="settings-panel">
        <div className="privacy-note"><ShieldCheck size={16} /><p><b>仅保存在当前浏览器</b><br />API Key 不会写入 GitHub 仓库或构建文件。</p></div>
        <label className="field"><span>DeepSeek 模型</span><select value={ai.model} onChange={(e) => setAi({ ...ai, model: e.target.value })}><option value="deepseek-v4-flash">DeepSeek V4 Flash · 快速经济</option><option value="deepseek-v4-pro">DeepSeek V4 Pro · 更强能力</option></select></label>
        <label className="field"><span>API Key</span><div className="secret-input"><input type={showKey ? "text" : "password"} value={ai.apiKey} onChange={(e) => setAi({ ...ai, apiKey: e.target.value })} placeholder="sk-..." autoComplete="off" /><button onClick={() => setShowKey((value) => !value)}>{showKey ? <EyeOff size={15} /> : <Eye size={15} />}</button></div></label>
        <a className="apply-key-link" href="https://platform.deepseek.com/usage" target="_blank" rel="noreferrer">没有 API Key？点击申请 <ExternalLink size={13} /></a>
        <button className="primary-button" onClick={saveAi} disabled={busy}><Save size={15} />保存 AI 配置</button>
      </div>}

      {tab === "security" && <div className="settings-panel">
        <label className="field"><span>当前密码</span><input type="password" value={passwords.current_password} onChange={(e) => setPasswords({ ...passwords, current_password: e.target.value })} /></label>
        <label className="field"><span>新密码</span><input type="password" value={passwords.new_password} onChange={(e) => setPasswords({ ...passwords, new_password: e.target.value })} placeholder="至少 8 位" /></label>
        <label className="field"><span>确认新密码</span><input type="password" value={passwords.confirm} onChange={(e) => setPasswords({ ...passwords, confirm: e.target.value })} /></label>
        <p className="security-note">静态部署下，账号与密码仅保存在当前浏览器。</p>
        <button className="primary-button" onClick={savePassword} disabled={busy}><KeyRound size={15} />更新密码</button>
      </div>}
      <footer className="settings-footer"><button className="ghost-button danger-text" onClick={() => { logout(); onClose(); }}><LogOut size={15} />退出登录</button></footer>
    </Modal>
  );
}

