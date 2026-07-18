import { useState } from "react";
import { Check, Copy, ExternalLink, Eye, EyeOff, KeyRound, Save } from "lucide-react";

import { api } from "../services/api.js";

export function CopyButton({ value, label = "复制" }) {
  const [done, setDone] = useState(false);
  const copy = async () => { await navigator.clipboard.writeText(value || ""); setDone(true); setTimeout(() => setDone(false), 1400); };
  return <button className="pane-action" onClick={copy} disabled={!value}>{done ? <Check size={13} /> : <Copy size={13} />}{done ? "已复制" : label}</button>;
}

export default function AiConfigBar() {
  const [config, setConfig] = useState(() => api.getAiSettings()); const [showKey, setShowKey] = useState(false); const [saved, setSaved] = useState(false);
  const save = () => { setConfig(api.saveAiSettings(config)); setSaved(true); setTimeout(() => setSaved(false), 1400); };
  return (
    <section className="ai-config-bar">
      <div className="ai-config-title"><span><KeyRound size={16} /></span><div><h3>DeepSeek 配置</h3><p>API Key 仅保存在当前设备，不上传云端</p></div></div>
      <label><span>模型</span><select value={config.model} onChange={(event) => setConfig({ ...config, model: event.target.value })}><option value="deepseek-chat">DeepSeek Chat</option><option value="deepseek-reasoner">DeepSeek Reasoner</option></select></label>
      <label className="config-key"><span>API Key</span><div><input type={showKey ? "text" : "password"} value={config.apiKey} onChange={(event) => setConfig({ ...config, apiKey: event.target.value })} placeholder="sk-..." autoComplete="off" /><button onClick={() => setShowKey((value) => !value)} aria-label="显示或隐藏 API Key">{showKey ? <EyeOff size={14} /> : <Eye size={14} />}</button></div></label>
      <button className="secondary-button config-save" onClick={save}><Save size={14} />{saved ? "已保存" : "保存到本设备"}</button>
      <a href="https://platform.deepseek.com/usage" target="_blank" rel="noreferrer">没有 API Key？点击申请 <ExternalLink size={12} /></a>
    </section>
  );
}
