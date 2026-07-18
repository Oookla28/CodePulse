import { BUILTIN_TEMPLATES, COMMUNITY_PROFILES, CORE_TAGS, RECOMMENDATIONS } from "../data/staticData.js";

const TOKEN_KEY = "codepulse_session";
const DATABASE_KEY = "codepulse_static_database_v3";
const AI_SETTINGS_KEY = "codepulse_deepseek_settings";

const initialDatabase = () => ({
  users: [],
  customTemplates: {},
  favorites: {},
  submissions: {},
  weeklySummaries: {},
  social: {},
});

function readDatabase() {
  try { return { ...initialDatabase(), ...JSON.parse(localStorage.getItem(DATABASE_KEY) || "{}") }; }
  catch { return initialDatabase(); }
}

function writeDatabase(database) {
  localStorage.setItem(DATABASE_KEY, JSON.stringify(database));
}

export const session = {
  getToken: () => localStorage.getItem(TOKEN_KEY) || "",
  setToken: (token) => token ? localStorage.setItem(TOKEN_KEY, token) : localStorage.removeItem(TOKEN_KEY),
};

function activeUser(database = readDatabase()) {
  const token = session.getToken();
  const userId = token.startsWith("local:") ? token.slice(6) : "";
  const user = database.users.find((item) => item.id === userId);
  if (!user) throw new Error("登录已过期，请重新登录");
  return user;
}

function publicUser(user) {
  const { passwordHash, passwordSalt, ...safe } = user;
  return safe;
}

function randomId(prefix = "user") {
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
}

async function hashPassword(password, salt) {
  const bytes = new TextEncoder().encode(`${salt}:${password}`);
  const digest = await crypto.subtle.digest("SHA-256", bytes);
  return [...new Uint8Array(digest)].map((byte) => byte.toString(16).padStart(2, "0")).join("");
}

function validateUsername(username) {
  const value = String(username || "").trim();
  if (!/^[\w\-\u4e00-\u9fff]{3,24}$/u.test(value)) throw new Error("用户名需为 3-24 位中文、字母、数字、下划线或连字符");
  return value;
}

function validatePassword(password) {
  if (String(password || "").length < 8) throw new Error("密码至少需要 8 位");
}

function aiSettings() {
  try {
    return { model: "deepseek-v4-flash", apiKey: "", ...JSON.parse(localStorage.getItem(AI_SETTINGS_KEY) || "{}") };
  } catch {
    return { model: "deepseek-v4-flash", apiKey: "" };
  }
}

function saveAiSettings(settings) {
  const normalized = {
    model: ["deepseek-v4-flash", "deepseek-v4-pro"].includes(settings.model) ? settings.model : "deepseek-v4-flash",
    apiKey: String(settings.apiKey || "").trim(),
  };
  localStorage.setItem(AI_SETTINGS_KEY, JSON.stringify(normalized));
  return normalized;
}

async function deepSeekChat(system, prompt) {
  const settings = aiSettings();
  if (!settings.apiKey) throw new Error("请先填写并保存 DeepSeek API Key");
  const response = await fetch("https://api.deepseek.com/chat/completions", {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${settings.apiKey}` },
    body: JSON.stringify({
      model: settings.model,
      messages: [{ role: "system", content: system }, { role: "user", content: prompt }],
      stream: false,
    }),
  });
  const payload = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(payload?.error?.message || `DeepSeek 请求失败（${response.status}）`);
  const content = payload?.choices?.[0]?.message?.content?.trim();
  if (!content) throw new Error("DeepSeek 没有返回内容");
  return content;
}

function problemUrl(problemId) {
  const match = String(problemId).match(/^(\d+)(.+)$/);
  return match ? `https://codeforces.com/problemset/problem/${match[1]}/${match[2]}` : "https://codeforces.com/problemset";
}

function dashboardFrom(submissions = []) {
  const start = new Date(); start.setDate(start.getDate() - 181);
  const recent = submissions.filter((item) => new Date(`${item.solved_at}T00:00:00`) >= start);
  const perDay = new Map();
  const tagCounts = new Map();
  recent.forEach((item) => {
    perDay.set(item.solved_at, (perDay.get(item.solved_at) || 0) + 1);
    item.tags.forEach((tag) => tagCounts.set(tag, (tagCounts.get(tag) || 0) + 1));
  });
  const abilities = CORE_TAGS.map(([tag, label]) => {
    const count = tagCounts.get(tag) || 0;
    return { tag, label, count, score: count ? Math.min(100, Math.round(Math.log1p(count) / Math.log(13) * 100)) : 0 };
  });
  const weakest = abilities.slice().sort((a, b) => a.count - b.count || a.tag.localeCompare(b.tag))[0];
  const activeDates = new Set(perDay.keys());
  let cursor = new Date();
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
    abilities,
    weakest,
    recommendations: (RECOMMENDATIONS[weakest.tag] || []).map(([id, title, rating]) => ({ id, title, rating, tag: weakest.tag, url: problemUrl(id) })),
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
  rows.forEach((item) => item.tags.forEach((tag) => { byTag[tag] = (byTag[tag] || 0) + 1; }));
  const weakest = CORE_TAGS.slice().sort(([a], [b]) => (byTag[a] || 0) - (byTag[b] || 0) || a.localeCompare(b))[0];
  return { total: rows.length, active_days: new Set(rows.map((item) => item.solved_at)).size, by_tag: byTag, weakest_tag: weakest[0], weakest_label: weakest[1] };
}

function weeklyFrom(database, user, weekStart = "") {
  const monday = mondayIso(weekStart ? new Date(`${weekStart}T00:00:00`) : new Date());
  const previousDate = new Date(`${monday}T00:00:00`); previousDate.setDate(previousDate.getDate() - 7);
  const previousMonday = mondayIso(previousDate);
  const submissions = database.submissions[user.id] || [];
  const current = weekStats(submissions, monday);
  const previous = weekStats(submissions, previousMonday);
  const tags = new Set([...Object.keys(current.by_tag), ...Object.keys(previous.by_tag)]);
  const end = new Date(`${monday}T00:00:00`); end.setDate(end.getDate() + 6);
  return {
    week_start: monday,
    week_end: end.toISOString().slice(0, 10),
    current,
    previous,
    total_diff: current.total - previous.total,
    tag_diff: Object.fromEntries([...tags].sort().map((tag) => [tag, (current.by_tag[tag] || 0) - (previous.by_tag[tag] || 0)])),
    comparison: { percentile: current.total ? 50 : 0, active_users: 1, average: current.total },
    ai_summary: database.weeklySummaries[`${user.id}:${monday}`] || "",
  };
}

export const api = {
  deploymentMode: "github-pages",
  getAiSettings: aiSettings,
  saveAiSettings,

  async register(body) {
    const database = readDatabase();
    const username = validateUsername(body.username); validatePassword(body.password);
    if (database.users.some((item) => item.username.toLowerCase() === username.toLowerCase())) throw new Error("用户名已被使用");
    const salt = crypto.randomUUID();
    const user = {
      id: randomId(), username, email: String(body.email || "").trim(), avatar: "",
      cf_handle: "", nowcoder_handle: "", created_at: new Date().toISOString(),
      passwordSalt: salt, passwordHash: await hashPassword(body.password, salt),
    };
    database.users.push(user); database.social[user.id] = { following: [], friends: [] }; writeDatabase(database);
    const token = `local:${user.id}`;
    return { token, user: publicUser(user) };
  },

  async login(body) {
    const database = readDatabase();
    const user = database.users.find((item) => item.username.toLowerCase() === String(body.username || "").trim().toLowerCase());
    if (!user || await hashPassword(body.password, user.passwordSalt) !== user.passwordHash) throw new Error("用户名或密码错误");
    return { token: `local:${user.id}`, user: publicUser(user) };
  },

  async me() { return publicUser(activeUser()); },

  async updateProfile(body) {
    const database = readDatabase(); const user = activeUser(database); const username = validateUsername(body.username);
    if (database.users.some((item) => item.id !== user.id && item.username.toLowerCase() === username.toLowerCase())) throw new Error("用户名已被使用");
    user.username = username; user.email = String(body.email || "").trim();
    if (typeof body.avatar === "string") user.avatar = body.avatar;
    writeDatabase(database); return publicUser(user);
  },

  async updatePassword(body) {
    const database = readDatabase(); const user = activeUser(database); validatePassword(body.new_password);
    if (await hashPassword(body.current_password, user.passwordSalt) !== user.passwordHash) throw new Error("当前密码不正确");
    user.passwordSalt = crypto.randomUUID(); user.passwordHash = await hashPassword(body.new_password, user.passwordSalt);
    writeDatabase(database); return { ok: true };
  },

  async updateBindings(body) {
    const database = readDatabase(); const user = activeUser(database);
    user.cf_handle = String(body.cf_handle || "").trim(); user.nowcoder_handle = String(body.nowcoder_handle || "").trim();
    writeDatabase(database); return publicUser(user);
  },

  async templates() {
    const database = readDatabase(); const user = activeUser(database); const favorites = database.favorites[user.id] || [];
    return [
      ...BUILTIN_TEMPLATES.map((item) => ({ ...item, is_custom: false, favorite: favorites.includes(item.key) })),
      ...(database.customTemplates[user.id] || []).map((item) => ({ ...item, is_custom: true, favorite: favorites.includes(item.key) })),
    ];
  },

  async createTemplate(body) {
    const database = readDatabase(); const user = activeUser(database);
    database.customTemplates[user.id] = [...(database.customTemplates[user.id] || []), body]; writeDatabase(database); return { ok: true };
  },

  async deleteTemplate(key) {
    const database = readDatabase(); const user = activeUser(database);
    database.customTemplates[user.id] = (database.customTemplates[user.id] || []).filter((item) => item.key !== key); writeDatabase(database); return { ok: true };
  },

  async favoriteTemplate(key, favorite) {
    const database = readDatabase(); const user = activeUser(database); const values = new Set(database.favorites[user.id] || []);
    favorite ? values.add(key) : values.delete(key); database.favorites[user.id] = [...values]; writeDatabase(database); return { favorite };
  },

  async translate(text) {
    const translation = await deepSeekChat(
      "你是 ACM/ICPC 题面翻译专家。将英文题面准确翻译为简体中文。严格保留 Markdown、代码块、变量名、输入输出格式及所有 LaTeX 公式；不得求解题目，不添加解释，只输出译文。",
      text,
    );
    return { translation };
  },

  async dashboard() {
    const database = readDatabase(); const user = activeUser(database); return dashboardFrom(database.submissions[user.id] || []);
  },

  async syncCodeforces() {
    const database = readDatabase(); const user = activeUser(database);
    if (!user.cf_handle) throw new Error("请先绑定 Codeforces Handle");
    const response = await fetch(`https://codeforces.com/api/user.status?handle=${encodeURIComponent(user.cf_handle)}&from=1&count=5000`);
    const payload = await response.json().catch(() => ({}));
    if (!response.ok || payload.status !== "OK") throw new Error(payload.comment || "Codeforces 数据同步失败，可能受到浏览器跨域限制");
    const unique = new Map();
    payload.result.forEach((submission) => {
      const problem = submission.problem || {};
      if (submission.verdict !== "OK" || !problem.contestId || !problem.index) return;
      const key = `${problem.contestId}-${problem.index}`;
      const item = { problem_key: key, solved_at: new Date(submission.creationTimeSeconds * 1000).toISOString().slice(0, 10), tags: problem.tags || [], rating: problem.rating || null };
      if (!unique.has(key) || unique.get(key).solved_at > item.solved_at) unique.set(key, item);
    });
    database.submissions[user.id] = [...unique.values()]; writeDatabase(database);
    return { synced: unique.size, dashboard: dashboardFrom([...unique.values()]) };
  },

  async weekly(weekStart = "") {
    const database = readDatabase(); return weeklyFrom(database, activeUser(database), weekStart);
  },

  async generateWeekly(weekStart = "") {
    const database = readDatabase(); const user = activeUser(database); const report = weeklyFrom(database, user, weekStart);
    const summary = await deepSeekChat(
      "你是一名克制、专业的 ACM 训练教练。根据统计生成 180 字以内中文周报，分为本周亮点、薄弱项、下周行动三小段；建议必须具体，不编造数据。",
      JSON.stringify(report),
    );
    database.weeklySummaries[`${user.id}:${report.week_start}`] = summary; writeDatabase(database);
    return { ...report, ai_summary: summary };
  },

  async community() {
    const database = readDatabase(); const user = activeUser(database); const state = database.social[user.id] || { following: [], friends: [] };
    return COMMUNITY_PROFILES.map((profile, index) => ({
      ...profile,
      following: state.following.includes(profile.id),
      friend: state.friends.includes(profile.id),
      followers: 120 + index * 47 + (state.following.includes(profile.id) ? 1 : 0),
    }));
  },

  async toggleFollow(profileId) {
    const database = readDatabase(); const user = activeUser(database); const state = database.social[user.id] || { following: [], friends: [] };
    const values = new Set(state.following); values.has(profileId) ? values.delete(profileId) : values.add(profileId);
    state.following = [...values]; database.social[user.id] = state; writeDatabase(database); return { following: values.has(profileId) };
  },

  async toggleFriend(profileId) {
    const database = readDatabase(); const user = activeUser(database); const state = database.social[user.id] || { following: [], friends: [] };
    const values = new Set(state.friends); values.has(profileId) ? values.delete(profileId) : values.add(profileId);
    state.friends = [...values]; database.social[user.id] = state; writeDatabase(database); return { friend: values.has(profileId) };
  },
};

