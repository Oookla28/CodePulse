import { useEffect, useMemo, useState } from "react";
import { Check, Code2, Heart, Search, UserCheck, UserPlus, Users } from "lucide-react";

import { api } from "../services/api.js";
import { useAuth } from "../state/AuthContext.jsx";

export default function Community() {
  const { user } = useAuth();
  const [profiles, setProfiles] = useState([]);
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState("all");
  const [busyId, setBusyId] = useState("");
  const [error, setError] = useState("");

  const load = () => api.community().then(setProfiles).catch((err) => setError(err.message));
  useEffect(() => { load(); }, []);
  const visible = useMemo(() => profiles.filter((profile) => {
    const match = `${profile.username} ${profile.bio} ${profile.cf_handle}`.toLowerCase().includes(query.trim().toLowerCase());
    return match && (filter === "all" || (filter === "following" && profile.following) || (filter === "friends" && profile.friend));
  }), [profiles, query, filter]);

  const act = async (profile, action) => {
    setBusyId(profile.id); setError("");
    try { await action(profile.id); await load(); }
    catch (err) { setError(err.message); }
    finally { setBusyId(""); }
  };

  const emptyText = profiles.length ? "没有符合当前搜索或筛选条件的用户" : "暂无其他已注册用户；请在同一浏览器注册其他账号后再添加好友";
  return (
    <div className="page community-page">
      <header className="page-header"><div><span className="eyebrow">TRAINING COMMUNITY</span><h1>训练社区</h1><p>只展示真实注册账号；关注训练动态，添加好友互相督促。</p></div><div className="community-count"><Users size={15} /><b>{profiles.length + 1}</b><span>位本地用户</span></div></header>
      <div className="local-mode-banner"><span><Check size={14} /></span><p><b>GitHub Pages 本地社区模式</b>这里只显示当前浏览器中真实注册过的账号，不会生成虚构用户；跨设备社交需要后续接入云数据库。</p></div>
      {error && <div className="inline-status error">{error}</div>}
      <section className="my-profile-card">
        <div className="community-avatar mine">{user.avatar ? <img src={user.avatar} alt={user.username} /> : user.username.slice(0, 1).toUpperCase()}</div>
        <div><span className="soft-chip">MY PROFILE</span><h2>{user.username}</h2><p>{user.cf_handle ? `Codeforces · ${user.cf_handle}` : "在账号设置中绑定 Codeforces Handle"}</p></div>
        <div className="profile-mini-stats"><span><b>{profiles.filter((item) => item.following).length}</b>关注</span><span><b>{profiles.filter((item) => item.friend).length}</b>好友</span></div>
      </section>
      <div className="community-tools"><div className="search-box community-search"><Search size={15} /><input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="搜索真实用户名或 CF Handle" /></div><div className="segmented community-filters">{[["all", "全部"], ["following", "已关注"], ["friends", "好友"]].map(([id, label]) => <button key={id} className={filter === id ? "active" : ""} onClick={() => setFilter(id)}>{label}</button>)}</div></div>
      <section className="community-grid">
        {visible.map((profile) => <article className="profile-card" key={profile.id}>
          <header><div className="community-avatar" style={{ "--avatar-accent": profile.accent }}>{profile.avatar ? <img src={profile.avatar} alt={profile.username} /> : profile.username.slice(0, 1).toUpperCase()}</div><div className="profile-level">{profile.level}</div></header>
          <h2>{profile.username}</h2><p className="profile-bio">{profile.bio}</p>
          <div className="cf-line"><Code2 size={13} />{profile.cf_handle}</div>
          <div className="profile-stats"><span><b>{profile.solved}</b>已通过</span><span><b>{profile.followers}</b>关注者</span></div>
          <footer>
            <button className={`follow-button ${profile.following ? "active" : ""}`} disabled={busyId === profile.id} onClick={() => act(profile, api.toggleFollow)}>{profile.following ? <Heart size={14} fill="currentColor" /> : <Heart size={14} />}{profile.following ? "已关注" : "关注"}</button>
            <button className={`friend-button ${profile.friend ? "active" : ""}`} disabled={busyId === profile.id} onClick={() => act(profile, api.toggleFriend)}>{profile.friend ? <UserCheck size={14} /> : <UserPlus size={14} />}{profile.friend ? "已是好友" : "加好友"}</button>
          </footer>
        </article>)}
      </section>
      {!visible.length && <div className="community-empty"><Users size={22} /><p>{emptyText}</p></div>}
    </div>
  );
}
