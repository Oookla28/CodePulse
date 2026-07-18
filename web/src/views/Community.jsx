import { useEffect, useMemo, useState } from "react";
import { Code2, Heart, Search, UserCheck, UserPlus, Users } from "lucide-react";

import { api } from "../services/api.js";
import { useAuth } from "../state/AuthContext.jsx";

const FRIEND_LABELS = {
  accepted: "已是好友",
  outgoing: "等待通过",
  incoming: "接受好友",
  none: "加好友",
};

function friendStatus(profile) {
  if (profile.friend_status) return profile.friend_status;
  return profile.friend ? "accepted" : "none";
}

export default function CommunityCloud() {
  const { user } = useAuth();
  const [profiles, setProfiles] = useState([]);
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState("all");
  const [busyId, setBusyId] = useState("");
  const [error, setError] = useState("");

  const load = async () => {
    try {
      const result = await api.community();
      setProfiles(Array.isArray(result) ? result : result?.profiles || []);
      setError("");
    } catch (loadError) {
      setError(loadError.message || "无法加载云端用户");
    }
  };

  useEffect(() => { load(); }, []);

  const visible = useMemo(() => profiles.filter((profile) => {
    const text = `${profile.username || ""} ${profile.bio || ""} ${profile.cf_handle || ""}`.toLowerCase();
    const matchesSearch = text.includes(query.trim().toLowerCase());
    const status = friendStatus(profile);
    return matchesSearch && (
      filter === "all"
      || (filter === "following" && profile.following)
      || (filter === "friends" && status === "accepted")
      || (filter === "requests" && status === "incoming")
    );
  }), [profiles, query, filter]);

  const act = async (profile, action) => {
    setBusyId(profile.id);
    setError("");
    try {
      await action(profile.id);
      await load();
    } catch (actionError) {
      setError(actionError.message || "操作失败，请稍后重试");
    } finally {
      setBusyId("");
    }
  };

  const friends = profiles.filter((profile) => friendStatus(profile) === "accepted").length;
  const emptyText = profiles.length
    ? "没有符合当前搜索或筛选条件的账号"
    : "暂无其他已注册账号";

  return (
    <div className="page community-page">
      <header className="page-header">
        <div><span className="eyebrow">TRAINING COMMUNITY</span><h1>训练社区</h1></div>
        <div className="community-count"><Users size={15} /><b>{profiles.length + 1}</b><span>位云端用户</span></div>
      </header>

      {error && <div className="inline-status error">{error}</div>}

      <section className="my-profile-card">
        <div className="community-avatar mine">{user.avatar ? <img src={user.avatar} alt={user.username} /> : user.username.slice(0, 1).toUpperCase()}</div>
        <div><span className="soft-chip">MY PROFILE</span><h2>{user.username}</h2><p>{user.cf_handle ? `Codeforces · ${user.cf_handle}` : "在账号设置中绑定 Codeforces Handle"}</p></div>
        <div className="profile-mini-stats"><span><b>{profiles.filter((item) => item.following).length}</b>关注</span><span><b>{friends}</b>好友</span></div>
      </section>

      <div className="community-tools">
        <div className="search-box community-search"><Search size={15} /><input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="搜索用户名或 CF Handle" /></div>
        <div className="segmented community-filters">
          {[["all", "全部"], ["following", "已关注"], ["friends", "好友"], ["requests", "待处理"]].map(([id, label]) => <button key={id} className={filter === id ? "active" : ""} onClick={() => setFilter(id)}>{label}</button>)}
        </div>
      </div>

      <section className="community-grid">
        {visible.map((profile) => {
          const status = friendStatus(profile);
          const waiting = status === "outgoing";
          const FriendIcon = status === "accepted" ? UserCheck : UserPlus;
          return <article className="profile-card" key={profile.id}>
            <header><div className="community-avatar" style={{ "--avatar-accent": profile.accent }}>{profile.avatar ? <img src={profile.avatar} alt={profile.username} /> : profile.username.slice(0, 1).toUpperCase()}</div>{profile.level && <div className="profile-level">{profile.level}</div>}</header>
            <h2>{profile.username}</h2>
            {profile.bio && <p className="profile-bio">{profile.bio}</p>}
            <div className="cf-line"><Code2 size={13} />{profile.cf_handle || "未绑定 Codeforces"}</div>
            <div className="profile-stats"><span><b>{profile.solved ?? 0}</b>已通过</span><span><b>{profile.followers ?? 0}</b>关注者</span></div>
            <footer>
              <button className={`follow-button ${profile.following ? "active" : ""}`} disabled={busyId === profile.id} onClick={() => act(profile, api.toggleFollow)}>{profile.following ? <Heart size={14} fill="currentColor" /> : <Heart size={14} />}{profile.following ? "已关注" : "关注"}</button>
              <button className={`friend-button ${status === "accepted" || status === "incoming" ? "active" : ""}`} disabled={busyId === profile.id || waiting} onClick={() => act(profile, api.toggleFriend)}><FriendIcon size={14} />{FRIEND_LABELS[status] || FRIEND_LABELS.none}</button>
            </footer>
          </article>;
        })}
      </section>

      {!visible.length && <div className="community-empty"><Users size={22} /><p>{emptyText}</p></div>}
    </div>
  );
}
