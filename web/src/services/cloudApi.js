import { BUILTIN_TEMPLATES, CORE_TAGS, RECOMMENDATIONS } from "../data/staticData.js";
import { setActiveAccount } from "./cloudAccountStorage.js";
import { cloudConfigured, requireSupabase } from "./supabaseClient.js";

const ACCENTS = ["#58a9d1", "#55ad7d", "#8b7ed8", "#d59b48", "#d27c8d", "#4faeb0"];

function cleanUsername(input) {
  const username = String(input || "").trim();
  if (!/^[A-Za-z0-9_]{3,24}$/.test(username)) throw new Error("用户名需为 3-24 位字母、数字或下划线");
  return username;
}

function cleanEmail(input) {
  const email = String(input || "").trim().toLowerCase();
  if (!/^\S+@\S+\.\S+$/.test(email)) throw new Error("请输入有效邮箱地址");
  return email;
}

function cleanPassword(input) {
  const password = String(input || "");
  if (password.length < 8) throw new Error("密码至少需要 8 位");
  return password;
}

function friendlyError(error) {
  const message = String(error?.message || error || "请求失败");
  if (/email rate limit|rate limit.*email|over_email_send_rate_limit/i.test(message)) return new Error("验证邮件发送过于频繁。请稍后再试，或由站点管理员在 Supabase 关闭邮箱确认/配置自有 SMTP");
  if (/too many requests|rate limit/i.test(message)) return new Error("请求过于频繁，请稍后再试");
  if (/duplicate key|profiles_username_key/i.test(message)) return new Error("用户名已被使用");
  if (/invalid login credentials/i.test(message)) return new Error("邮箱或密码错误");
  if (/email not confirmed/i.test(message)) return new Error("请先打开验证邮件完成邮箱确认");
  if (/user already registered/i.test(message)) return new Error("该邮箱已经注册");
  if (/row-level security/i.test(message)) return new Error("当前账号没有执行此操作的权限");
  return new Error(message);
}

function publicUser(profile, email = "") {
  if (!profile) return null;
  return {
    id: profile.id,
    username: profile.username,
    email,
    avatar: profile.avatar_url || "",
    cf_handle: profile.cf_handle || "",
    nowcoder_handle: profile.nowcoder_handle || "",
    atcoder_handle: profile.atcoder_handle || "",
    luogu_handle: profile.luogu_handle || "",
    pta_handle: profile.pta_handle || "",
    theme: profile.theme || "light",
    created_at: profile.created_at,
  };
}

async function authUser() {
  const client = requireSupabase();
  const { data, error } = await client.auth.getUser();
  if (error || !data.user) throw friendlyError(error || new Error("登录已过期，请重新登录"));
  setActiveAccount(data.user.id);
  return data.user;
}

async function profileFor(user) {
  const client = requireSupabase();
  const { data, error } = await client.from("profiles").select("*").eq("id", user.id).single();
  if (error) throw friendlyError(error);
  return publicUser(data, user.email || "");
}

function redirectUrl() {
  return new URL(import.meta.env.BASE_URL || "./", window.location.origin).href;
}

function problemUrl(problemId) {
  const match = String(problemId).match(/^(\d+)-?(.+)$/);
  return match ? `https://codeforces.com/problemset/problem/${match[1]}/${match[2]}` : "https://codeforces.com/problemset";
}

function solvedRows(rows = []) {
  return rows.map((row) => ({
    problem_key: row.problem_key,
    solved_at: String(row.submitted_at || row.created_at).slice(0, 10),
    tags: row.tags || [],
    rating: row.rating,
    platform: row.platform || "custom",
  }));
}

function dashboardFrom(submissions = []) {
  const start = new Date(); start.setDate(start.getDate() - 181);
  const recent = submissions.filter((item) => new Date(`${item.solved_at}T00:00:00`) >= start);
  const perDay = new Map(); const tagCounts = new Map();
  recent.forEach((item) => {
    perDay.set(item.solved_at, (perDay.get(item.solved_at) || 0) + 1);
    (item.tags || []).forEach((tag) => tagCounts.set(tag, (tagCounts.get(tag) || 0) + 1));
  });
  const abilities = CORE_TAGS.map(([tag, label]) => {
    const count = tagCounts.get(tag) || 0;
    return { tag, label, count, score: count ? Math.min(100, Math.round(Math.log1p(count) / Math.log(13) * 100)) : 0 };
  });
  const weakest = abilities.slice().sort((a, b) => a.count - b.count || a.tag.localeCompare(b.tag))[0];
  const activeDates = new Set(perDay.keys()); let cursor = new Date();
  const iso = () => cursor.toISOString().slice(0, 10);
  if (!activeDates.has(iso())) cursor.setDate(cursor.getDate() - 1);
  let streak = 0;
  while (activeDates.has(iso())) { streak += 1; cursor.setDate(cursor.getDate() - 1); }
  return {
    total_solved: recent.length,
    active_days: perDay.size,
    current_streak: streak,
    weekly_average: Math.round(recent.length / 26 * 10) / 10,
    daily: [...perDay].map(([date, count]) => ({ date, count })).sort((a, b) => a.date.localeCompare(b.date)),
    platforms: Object.entries(recent.reduce((counts, item) => {
      counts[item.platform] = (counts[item.platform] || 0) + 1;
      return counts;
    }, {})).map(([platform, count]) => ({ platform, count })).sort((a, b) => b.count - a.count),
    abilities,
    weakest,
    recommendations: (RECOMMENDATIONS[weakest?.tag] || []).map(([id, title, rating]) => ({ id, title, rating, tag: weakest.tag, url: problemUrl(id) })),
  };
}

function mondayIso(value = new Date()) {
  const date = new Date(value); date.setHours(0, 0, 0, 0); date.setDate(date.getDate() - ((date.getDay() + 6) % 7));
  return date.toISOString().slice(0, 10);
}

function weekStats(submissions, monday) {
  const start = new Date(`${monday}T00:00:00`); const end = new Date(start); end.setDate(end.getDate() + 7);
  const rows = submissions.filter((item) => { const date = new Date(`${item.solved_at}T00:00:00`); return date >= start && date < end; });
  const byTag = {};
  rows.forEach((item) => (item.tags || []).forEach((tag) => { byTag[tag] = (byTag[tag] || 0) + 1; }));
  const weakest = CORE_TAGS.slice().sort(([a], [b]) => (byTag[a] || 0) - (byTag[b] || 0) || a.localeCompare(b))[0];
  return { total: rows.length, active_days: new Set(rows.map((item) => item.solved_at)).size, by_tag: byTag, weakest_tag: weakest[0], weakest_label: weakest[1] };
}

function recentTotal(rows) {
  const start = new Date(); start.setDate(start.getDate() - 181);
  return rows.filter((item) => new Date(`${item.solved_at}T00:00:00`) >= start).length;
}

function skillBand(total) {
  if (total < 30) return "起步组";
  if (total < 100) return "进阶组";
  if (total < 220) return "强化组";
  return "高阶组";
}

const average = (values) => values.length ? Math.round(values.reduce((sum, value) => sum + value, 0) / values.length * 10) / 10 : null;

async function uploadAvatar(userId, dataUrl) {
  if (!String(dataUrl).startsWith("data:image/")) return dataUrl;
  const client = requireSupabase();
  const blob = await (await fetch(dataUrl)).blob();
  const extension = { "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp", "image/gif": "gif" }[blob.type] || "png";
  const path = `${userId}/avatar.${extension}`;
  const { error } = await client.storage.from("avatars").upload(path, blob, { contentType: blob.type, upsert: true, cacheControl: "3600" });
  if (error) throw friendlyError(error);
  const { data } = client.storage.from("avatars").getPublicUrl(path);
  return `${data.publicUrl}?v=${Date.now()}`;
}

export const cloudApi = {
  deploymentMode: "supabase",
  cloudConfigured,

  async getSessionUser() {
    if (!cloudConfigured) return null;
    const client = requireSupabase();
    const { data, error } = await client.auth.getSession();
    if (error) throw friendlyError(error);
    if (!data.session?.user) return null;
    setActiveAccount(data.session.user.id);
    return profileFor(data.session.user);
  },

  subscribeAuth(callback) {
    if (!cloudConfigured) return () => {};
    const client = requireSupabase();
    const { data } = client.auth.onAuthStateChange((_event, session) => {
      window.setTimeout(async () => {
        if (!session?.user) { setActiveAccount(""); callback(null); return; }
        try { setActiveAccount(session.user.id); callback(await profileFor(session.user)); }
        catch { callback(null); }
      }, 0);
    });
    return () => data.subscription.unsubscribe();
  },

  async register(body) {
    const client = requireSupabase();
    const username = cleanUsername(body.username); const email = cleanEmail(body.email); const password = cleanPassword(body.password);
    const { data: available, error: availabilityError } = await client.rpc("username_available", { candidate: username });
    if (availabilityError) throw friendlyError(availabilityError);
    if (!available) throw new Error("用户名已被使用");
    const { data, error } = await client.auth.signUp({ email, password, options: { emailRedirectTo: redirectUrl(), data: { username, display_name: username } } });
    if (error) throw friendlyError(error);
    if (!data.session) return null;
    setActiveAccount(data.user.id);
    return profileFor(data.user);
  },

  async login(body) {
    const client = requireSupabase();
    const { data, error } = await client.auth.signInWithPassword({ email: cleanEmail(body.email), password: String(body.password || "") });
    if (error) throw friendlyError(error);
    setActiveAccount(data.user.id);
    return profileFor(data.user);
  },

  async logout() {
    if (cloudConfigured) await requireSupabase().auth.signOut();
    setActiveAccount("");
  },

  async me() { return profileFor(await authUser()); },

  async updateProfile(body) {
    const client = requireSupabase(); const user = await authUser(); const username = cleanUsername(body.username);
    const avatarUrl = typeof body.avatar === "string" ? await uploadAvatar(user.id, body.avatar) : undefined;
    const values = { username };
    if (avatarUrl !== undefined) values.avatar_url = avatarUrl;
    const { data, error } = await client.from("profiles").update(values).eq("id", user.id).select("*").single();
    if (error) throw friendlyError(error);
    const email = String(body.email || "").trim().toLowerCase();
    if (email && email !== user.email) {
      const { error: emailError } = await client.auth.updateUser({ email });
      if (emailError) throw friendlyError(emailError);
    }
    return publicUser(data, email || user.email || "");
  },

  async updatePassword(body) {
    const client = requireSupabase(); const user = await authUser(); cleanPassword(body.new_password);
    const { error: verifyError } = await client.auth.signInWithPassword({ email: user.email, password: String(body.current_password || "") });
    if (verifyError) throw new Error("当前密码不正确");
    const { error } = await client.auth.updateUser({ password: body.new_password });
    if (error) throw friendlyError(error);
    return { ok: true };
  },

  async updateBindings(body) {
    const client = requireSupabase(); const user = await authUser();
    const { data, error } = await client.from("profiles").update({
      cf_handle: String(body.cf_handle || "").trim(),
      nowcoder_handle: String(body.nowcoder_handle || "").trim(),
      atcoder_handle: String(body.atcoder_handle || "").trim(),
      luogu_handle: String(body.luogu_handle || "").trim(),
      pta_handle: String(body.pta_handle || "").trim(),
    }).eq("id", user.id).select("*").single();
    if (error) throw friendlyError(error);
    return publicUser(data, user.email || "");
  },

  async updateTheme(theme) {
    const value = ["light", "dark", "system"].includes(theme) ? theme : "light";
    const user = await authUser();
    const { error } = await requireSupabase().from("profiles").update({ theme: value }).eq("id", user.id);
    if (error) throw friendlyError(error);
    return value;
  },

  async templates() {
    const client = requireSupabase(); const user = await authUser();
    const [{ data: custom, error: customError }, { data: favorites, error: favoriteError }] = await Promise.all([
      client.from("custom_templates").select("*").eq("user_id", user.id).order("created_at"),
      client.from("template_favorites").select("template_key").eq("user_id", user.id),
    ]);
    if (customError || favoriteError) throw friendlyError(customError || favoriteError);
    const favoriteKeys = new Set((favorites || []).map((item) => item.template_key));
    return [
      ...BUILTIN_TEMPLATES.map((item) => ({ ...item, is_custom: false, favorite: favoriteKeys.has(item.key) })),
      ...(custom || []).map((item) => ({
        key: item.template_key, title: item.name, filename: item.filename || `${item.name}.cpp`, category: item.category,
        complexity: item.complexity || "", code: item.code, is_custom: true, favorite: favoriteKeys.has(item.template_key),
      })),
    ];
  },

  async createTemplate(body) {
    const user = await authUser();
    const { error } = await requireSupabase().from("custom_templates").insert({
      user_id: user.id, template_key: body.key, name: String(body.title || "").trim(), filename: body.filename,
      category: body.category || "其他", complexity: body.complexity || "", language: "cpp", code: body.code || "",
    });
    if (error) throw friendlyError(error);
    return { ok: true };
  },

  async deleteTemplate(key) {
    const user = await authUser(); const client = requireSupabase();
    const { error } = await client.from("custom_templates").delete().eq("user_id", user.id).eq("template_key", key);
    if (error) throw friendlyError(error);
    await client.from("template_favorites").delete().eq("user_id", user.id).eq("template_key", key);
    return { ok: true };
  },

  async favoriteTemplate(key, favorite) {
    const user = await authUser(); const client = requireSupabase();
    const query = favorite
      ? client.from("template_favorites").upsert({ user_id: user.id, template_key: key })
      : client.from("template_favorites").delete().eq("user_id", user.id).eq("template_key", key);
    const { error } = await query; if (error) throw friendlyError(error);
    return { favorite };
  },

  async getWorkspace(kind) {
    const user = await authUser(); const storedKind = kind === "solver" ? "solution" : kind;
    const { data, error } = await requireSupabase().from("ai_workspaces").select("*").eq("user_id", user.id).eq("kind", storedKind).maybeSingle();
    if (error) throw friendlyError(error);
    return data ? { source: data.source, result: data.result, reasoning: data.reasoning || "", language: data.language, history: data.history || [] } : { history: [] };
  },

  async saveWorkspace(kind, values) {
    const user = await authUser(); const client = requireSupabase(); const storedKind = kind === "solver" ? "solution" : kind;
    const { data: existing, error: readError } = await client.from("ai_workspaces").select("history,result").eq("user_id", user.id).eq("kind", storedKind).maybeSingle();
    if (readError) throw friendlyError(readError);
    const now = new Date().toISOString();
    const history = values.result && values.result !== existing?.result
      ? [{ id: `ai_${Date.now().toString(36)}`, ...values, createdAt: now }, ...(existing?.history || [])].slice(0, 12)
      : (existing?.history || []);
    const { error } = await client.from("ai_workspaces").upsert({
      user_id: user.id, kind: storedKind, source: values.source || "", result: values.result || "",
      reasoning: values.reasoning || "",
      language: values.language || (storedKind === "solution" ? "C++17" : "zh-CN"), history,
    }, { onConflict: "user_id,kind" });
    if (error) throw friendlyError(error);
    return { ...values, history };
  },

  async dashboard() {
    const user = await authUser();
    const { data, error } = await requireSupabase().from("submissions").select("*").eq("user_id", user.id).order("submitted_at");
    if (error) throw friendlyError(error);
    return dashboardFrom(solvedRows(data));
  },

  async syncCodeforces() {
    const client = requireSupabase(); const user = await authUser(); const profile = await profileFor(user);
    if (!profile.cf_handle) throw new Error("请先绑定 Codeforces Handle");
    const response = await fetch(`https://codeforces.com/api/user.status?handle=${encodeURIComponent(profile.cf_handle)}&from=1&count=5000`);
    const payload = await response.json().catch(() => ({}));
    if (!response.ok || payload.status !== "OK") throw new Error(payload.comment || "Codeforces 数据同步失败");
    const unique = new Map();
    payload.result.forEach((submission) => {
      const problem = submission.problem || {};
      if (submission.verdict !== "OK" || !problem.contestId || !problem.index) return;
      const problemKey = `${problem.contestId}-${problem.index}`;
      const row = {
        user_id: user.id, problem_key: problemKey, platform: "codeforces", problem_name: problem.name || problemKey,
        verdict: "OK", rating: problem.rating || null, tags: problem.tags || [], language: submission.programmingLanguage || null,
        submitted_at: new Date(submission.creationTimeSeconds * 1000).toISOString(),
      };
      if (!unique.has(problemKey) || unique.get(problemKey).submitted_at > row.submitted_at) unique.set(problemKey, row);
    });
    const { error: deleteError } = await client.from("submissions").delete().eq("user_id", user.id).eq("platform", "codeforces");
    if (deleteError) throw friendlyError(deleteError);
    const rows = [...unique.values()];
    for (let index = 0; index < rows.length; index += 500) {
      const { error } = await client.from("submissions").insert(rows.slice(index, index + 500));
      if (error) throw friendlyError(error);
    }
    const { data: allRows, error: allRowsError } = await client.from("submissions").select("*").eq("user_id", user.id).order("submitted_at");
    if (allRowsError) throw friendlyError(allRowsError);
    return { synced: rows.length, dashboard: dashboardFrom(solvedRows(allRows)) };
  },

  async syncAtCoder() {
    const client = requireSupabase(); const user = await authUser(); const profile = await profileFor(user);
    if (!profile.atcoder_handle) throw new Error("请先绑定 AtCoder ID");
    const start = Math.floor(Date.now() / 1000) - 183 * 24 * 60 * 60;
    let cursor = start; const submissions = [];
    for (let pageIndex = 0; pageIndex < 20; pageIndex += 1) {
      const endpoint = "https://kenkoooo.com/atcoder/atcoder-api/v3/user/submissions?user=" + encodeURIComponent(profile.atcoder_handle) + "&from_second=" + cursor;
      const response = await fetch(endpoint);
      if (!response.ok) throw new Error("AtCoder 数据同步失败（" + response.status + "）");
      const page = await response.json().catch(() => null);
      if (!Array.isArray(page)) throw new Error("AtCoder 返回了无法识别的数据");
      submissions.push(...page);
      if (page.length < 500) break;
      cursor = Math.max(...page.map((item) => Number(item.epoch_second) || cursor)) + 1;
      await new Promise((resolve) => window.setTimeout(resolve, 1100));
    }
    const unique = new Map();
    submissions.forEach((submission) => {
      if (submission.result !== "AC" || !submission.problem_id) return;
      const row = {
        user_id: user.id, problem_key: submission.problem_id, platform: "atcoder",
        problem_name: submission.problem_id, verdict: "AC", rating: null, tags: [],
        language: submission.language || null,
        submitted_at: new Date(Number(submission.epoch_second) * 1000).toISOString(),
      };
      if (!unique.has(row.problem_key) || unique.get(row.problem_key).submitted_at > row.submitted_at) unique.set(row.problem_key, row);
    });
    const { error: deleteError } = await client.from("submissions").delete().eq("user_id", user.id).eq("platform", "atcoder");
    if (deleteError) throw friendlyError(deleteError);
    const rows = [...unique.values()];
    for (let index = 0; index < rows.length; index += 500) {
      const { error } = await client.from("submissions").insert(rows.slice(index, index + 500));
      if (error) throw friendlyError(error);
    }
    const { data: allRows, error: allRowsError } = await client.from("submissions").select("*").eq("user_id", user.id).order("submitted_at");
    if (allRowsError) throw friendlyError(allRowsError);
    return { synced: rows.length, dashboard: dashboardFrom(solvedRows(allRows)) };
  },

  async addManualSubmission(body) {
    const client = requireSupabase(); const user = await authUser();
    const platform = ["luogu", "pta", "nowcoder"].includes(body.platform) ? body.platform : "custom";
    const problemKey = String(body.problem_key || "").trim();
    if (!problemKey) throw new Error("请输入题号或题目名称");
    const { error } = await client.from("submissions").upsert({
      user_id: user.id,
      platform,
      problem_key: problemKey,
      problem_name: String(body.problem_name || problemKey).trim(),
      verdict: "AC",
      rating: null,
      tags: [],
      submitted_at: new Date().toISOString(),
    }, { onConflict: "user_id,platform,problem_key" });
    if (error) throw friendlyError(error);
    const { data: allRows, error: allRowsError } = await client.from("submissions").select("*").eq("user_id", user.id).order("submitted_at");
    if (allRowsError) throw friendlyError(allRowsError);
    return { dashboard: dashboardFrom(solvedRows(allRows)) };
  },

  async weekly(weekStart = "") {
    const client = requireSupabase(); const user = await authUser(); const monday = mondayIso(weekStart ? new Date(`${weekStart}T00:00:00`) : new Date());
    const [{ data: allRows, error: rowsError }, { data: profiles, error: profilesError }, { data: friendships, error: friendsError }, { data: saved, error: savedError }] = await Promise.all([
      client.from("submissions").select("user_id,problem_key,tags,rating,submitted_at,created_at"),
      client.from("profiles").select("id"),
      client.from("friendships").select("user_low,user_high,status"),
      client.from("weekly_summaries").select("summary").eq("user_id", user.id).eq("week_start", monday).maybeSingle(),
    ]);
    if (rowsError || profilesError || friendsError || savedError) throw friendlyError(rowsError || profilesError || friendsError || savedError);
    const grouped = Object.fromEntries((profiles || []).map((item) => [item.id, []]));
    (allRows || []).forEach((row) => { (grouped[row.user_id] ||= []).push(...solvedRows([row])); });
    const current = weekStats(grouped[user.id] || [], monday);
    const previousDate = new Date(`${monday}T00:00:00`); previousDate.setDate(previousDate.getDate() - 7);
    const previous = weekStats(grouped[user.id] || [], mondayIso(previousDate));
    const ownBand = skillBand(recentTotal(grouped[user.id] || []));
    const otherIds = Object.keys(grouped).filter((id) => id !== user.id);
    const peerIds = otherIds.filter((id) => skillBand(recentTotal(grouped[id])) === ownBand);
    const friendIds = (friendships || []).filter((item) => item.status === "accepted").map((item) => item.user_low === user.id ? item.user_high : item.user_low);
    const peerTotals = peerIds.map((id) => weekStats(grouped[id], monday).total);
    const friendTotals = friendIds.map((id) => weekStats(grouped[id] || [], monday).total);
    const allTotals = Object.values(grouped).map((rows) => weekStats(rows, monday).total);
    const peerAverage = average(peerTotals); const friendAverage = average(friendTotals);
    const tags = new Set([...Object.keys(current.by_tag), ...Object.keys(previous.by_tag)]);
    const end = new Date(`${monday}T00:00:00`); end.setDate(end.getDate() + 6);
    return {
      week_start: monday, week_end: end.toISOString().slice(0, 10), current, previous, total_diff: current.total - previous.total,
      tag_diff: Object.fromEntries([...tags].sort().map((tag) => [tag, (current.by_tag[tag] || 0) - (previous.by_tag[tag] || 0)])),
      comparison: {
        percentile: allTotals.length ? Math.round(allTotals.filter((value) => value < current.total).length / allTotals.length * 100) : 0,
        active_users: allTotals.filter((value) => value > 0).length, average: average(allTotals) || 0, skill_band: ownBand,
        peer_count: peerTotals.length, peer_average: peerAverage, peer_gap: peerAverage === null ? null : Math.round((current.total - peerAverage) * 10) / 10,
        friend_count: friendTotals.length, friend_average: friendAverage, friend_gap: friendAverage === null ? null : Math.round((current.total - friendAverage) * 10) / 10,
      },
      ai_summary: saved?.summary?.text || "",
      ai_reasoning: saved?.summary?.reasoning || "",
    };
  },

  async saveWeeklySummary(weekStart, text, reasoning = "") {
    const user = await authUser();
    const { error } = await requireSupabase().from("weekly_summaries").upsert({ user_id: user.id, week_start: weekStart, summary: { text, reasoning } }, { onConflict: "user_id,week_start" });
    if (error) throw friendlyError(error);
  },

  async community() {
    const client = requireSupabase(); const user = await authUser();
    const [{ data: profiles, error: profilesError }, { data: rows, error: rowsError }, { data: follows, error: followsError }, { data: friendships, error: friendsError }] = await Promise.all([
      client.from("profiles").select("*"), client.from("submissions").select("user_id,submitted_at,created_at"),
      client.from("follows").select("follower_id,followed_id"), client.from("friendships").select("user_low,user_high,requested_by,status"),
    ]);
    if (profilesError || rowsError || followsError || friendsError) throw friendlyError(profilesError || rowsError || followsError || friendsError);
    const counts = {};
    (rows || []).forEach((row) => { counts[row.user_id] = (counts[row.user_id] || 0) + 1; });
    return (profiles || []).filter((profile) => profile.id !== user.id).map((profile, index) => {
      const relation = (friendships || []).find((item) => item.user_low === profile.id || item.user_high === profile.id);
      const friendStatus = relation?.status === "accepted" ? "accepted" : relation?.status === "pending" ? (relation.requested_by === user.id ? "outgoing" : "incoming") : "none";
      return {
        id: profile.id, username: profile.username, avatar: profile.avatar_url || "", bio: profile.bio || "CodePulse 云端注册用户",
        cf_handle: profile.cf_handle || "尚未绑定 CF", level: skillBand(counts[profile.id] || 0), solved: counts[profile.id] || 0,
        accent: ACCENTS[index % ACCENTS.length], followers: (follows || []).filter((item) => item.followed_id === profile.id).length,
        following: (follows || []).some((item) => item.follower_id === user.id && item.followed_id === profile.id),
        friend: friendStatus === "accepted", friend_status: friendStatus,
      };
    });
  },

  async toggleFollow(profileId) {
    const client = requireSupabase(); const user = await authUser();
    const { data: profile } = await client.from("profiles").select("id").eq("id", profileId).maybeSingle();
    if (!profile) throw new Error("用户不存在");
    const { data: existing, error: readError } = await client.from("follows").select("followed_id").eq("follower_id", user.id).eq("followed_id", profileId).maybeSingle();
    if (readError) throw friendlyError(readError);
    const query = existing ? client.from("follows").delete().eq("follower_id", user.id).eq("followed_id", profileId) : client.from("follows").insert({ follower_id: user.id, followed_id: profileId });
    const { error } = await query; if (error) throw friendlyError(error);
    return { following: !existing };
  },

  async toggleFriend(profileId) {
    const client = requireSupabase(); const user = await authUser();
    const { data: profile } = await client.from("profiles").select("id").eq("id", profileId).maybeSingle();
    if (!profile) throw new Error("用户不存在");
    const [userLow, userHigh] = [user.id, profileId].sort();
    const { data: relation, error: readError } = await client.from("friendships").select("*").eq("user_low", userLow).eq("user_high", userHigh).maybeSingle();
    if (readError) throw friendlyError(readError);
    if (!relation) {
      const { error } = await client.from("friendships").insert({ user_low: userLow, user_high: userHigh, requested_by: user.id, status: "pending" });
      if (error) throw friendlyError(error); return { friend: false, friend_status: "outgoing" };
    }
    if (relation.status === "pending" && relation.requested_by !== user.id) {
      const { error } = await client.from("friendships").update({ status: "accepted" }).eq("user_low", userLow).eq("user_high", userHigh);
      if (error) throw friendlyError(error); return { friend: true, friend_status: "accepted" };
    }
    const { error } = await client.from("friendships").delete().eq("user_low", userLow).eq("user_high", userHigh);
    if (error) throw friendlyError(error); return { friend: false, friend_status: "none" };
  },
};
