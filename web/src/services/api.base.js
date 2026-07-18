import { api as coreApi, session } from "./api.core.js";
import { CORE_TAGS } from "../data/staticData.js";

export { session };

const DATABASE_KEY = "codepulse_static_database_v3";
const ACCENTS = ["#58a9d1", "#55ad7d", "#8b7ed8", "#d59b48", "#d27c8d", "#4faeb0"];

const emptyDatabase = () => ({ users: [], customTemplates: {}, favorites: {}, submissions: {}, weeklySummaries: {}, social: {} });
const readDatabase = () => {
  try { return { ...emptyDatabase(), ...JSON.parse(localStorage.getItem(DATABASE_KEY) || "{}") }; }
  catch { return emptyDatabase(); }
};
const writeDatabase = (database) => localStorage.setItem(DATABASE_KEY, JSON.stringify(database));
const activeUser = (database) => {
  const id = session.getToken().startsWith("local:") ? session.getToken().slice(6) : "";
  const user = database.users.find((item) => item.id === id);
  if (!user) throw new Error("登录已过期，请重新登录");
  return user;
};

async function deepSeekChat(system, prompt) {
  const settings = coreApi.getAiSettings();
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

export function normalizeMarkdown(input) {
  const source = String(input || "").replace(/\r\n?/g, "\n").replace(/\t/g, "    ");
  const lines = source.split("\n");
  const output = [];
  let inFence = false;
  const section = /^(input|output|examples?|sample input|sample output|constraints?|note|description)\s*:?[\s]*$/i;

  const pushBlank = () => { if (output.length && output.at(-1) !== "") output.push(""); };
  for (let raw of lines) {
    let line = raw.replace(/[ \t]+$/g, "");
    if (/^\s*```/.test(line)) {
      line = line.trimStart();
      pushBlank(); output.push(line); inFence = !inFence; pushBlank();
      continue;
    }
    if (inFence) { output.push(line); continue; }
    line = line.replace(/^(\s*#{1,6})([^\s#])/u, "$1 $2");
    line = line.replace(/^(\s*)[•·]\s*/u, "$1- ");
    line = line.replace(/^(\s*)[-*](\S)/u, "$1- $2");
    const sectionMatch = line.trim().match(section);
    if (sectionMatch) {
      pushBlank(); output.push(`## ${sectionMatch[1].replace(/\b\w/g, (char) => char.toUpperCase())}`); pushBlank();
      continue;
    }
    if (/^#{1,6}\s/.test(line)) { pushBlank(); output.push(line); pushBlank(); }
    else output.push(line);
  }
  if (inFence) { pushBlank(); output.push("```"); }
  return output.join("\n").replace(/\n{3,}/g, "\n\n").trim();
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

function recentTotal(submissions) {
  const start = new Date(); start.setDate(start.getDate() - 181);
  return submissions.filter((item) => new Date(`${item.solved_at}T00:00:00`) >= start).length;
}

function skillBand(total) {
  if (total < 30) return "起步组";
  if (total < 100) return "进阶组";
  if (total < 220) return "强化组";
  return "高阶组";
}

const average = (values) => values.length ? Math.round(values.reduce((sum, value) => sum + value, 0) / values.length * 10) / 10 : null;

function weeklyFrom(database, user, weekStart = "") {
  const monday = mondayIso(weekStart ? new Date(`${weekStart}T00:00:00`) : new Date());
  const previousDate = new Date(`${monday}T00:00:00`); previousDate.setDate(previousDate.getDate() - 7);
  const submissions = database.submissions[user.id] || [];
  const current = weekStats(submissions, monday);
  const previous = weekStats(submissions, mondayIso(previousDate));
  const tags = new Set([...Object.keys(current.by_tag), ...Object.keys(previous.by_tag)]);
  const ownBand = skillBand(recentTotal(submissions));
  const otherUsers = database.users.filter((item) => item.id !== user.id);
  const peerUsers = otherUsers.filter((item) => skillBand(recentTotal(database.submissions[item.id] || [])) === ownBand);
  const peerTotals = peerUsers.map((item) => weekStats(database.submissions[item.id] || [], monday).total);
  const social = database.social[user.id] || { friends: [] };
  const friendUsers = otherUsers.filter((item) => social.friends.includes(item.id));
  const friendTotals = friendUsers.map((item) => weekStats(database.submissions[item.id] || [], monday).total);
  const allTotals = database.users.map((item) => weekStats(database.submissions[item.id] || [], monday).total);
  const peerAverage = average(peerTotals); const friendAverage = average(friendTotals);
  const end = new Date(`${monday}T00:00:00`); end.setDate(end.getDate() + 6);
  return {
    week_start: monday,
    week_end: end.toISOString().slice(0, 10),
    current,
    previous,
    total_diff: current.total - previous.total,
    tag_diff: Object.fromEntries([...tags].sort().map((tag) => [tag, (current.by_tag[tag] || 0) - (previous.by_tag[tag] || 0)])),
    comparison: {
      percentile: allTotals.length ? Math.round(allTotals.filter((value) => value < current.total).length / allTotals.length * 100) : 0,
      active_users: allTotals.filter((value) => value > 0).length,
      average: average(allTotals) || 0,
      skill_band: ownBand,
      peer_count: peerTotals.length,
      peer_average: peerAverage,
      peer_gap: peerAverage === null ? null : Math.round((current.total - peerAverage) * 10) / 10,
      friend_count: friendTotals.length,
      friend_average: friendAverage,
      friend_gap: friendAverage === null ? null : Math.round((current.total - friendAverage) * 10) / 10,
    },
    ai_summary: database.weeklySummaries[`${user.id}:${monday}`] || "",
  };
}

function socialState(database, userId) {
  return database.social[userId] || { following: [], friends: [] };
}

export const api = {
  ...coreApi,
  formatMarkdown: normalizeMarkdown,

  async translate(text) {
    const formatted = normalizeMarkdown(text);
    const translation = await deepSeekChat(
      "你是 ACM/ICPC 题面翻译与 Markdown 编辑专家。先修复用户题面中轻微的 Markdown 格式问题，再翻译为简体中文。输出必须是结构清晰、可直接渲染的 Markdown：保留并规范标题、列表、表格、代码块、Input/Output/Examples/Constraints 分节；严格保留变量名、数据范围和所有 LaTeX 公式。不得求解题目，不添加译者说明，只输出整理后的中文 Markdown。",
      formatted,
    );
    return { formatted_source: formatted, translation: normalizeMarkdown(translation) };
  },

  async solve(statement, language = "C++17") {
    const formatted = normalizeMarkdown(statement);
    const analysis = await deepSeekChat(
      `你是一名重视启发式教学的 ACM/ICPC 教练。请分析题目并严格用 Markdown 输出，必须先讲思路、最后才给代码。结构固定为：\n# 题意理解\n# 启发式思路\n## 关键观察\n## 推导过程\n## 算法步骤\n## 正确性说明\n## 复杂度分析\n# ${language} 参考代码\n在最后一节给出完整、可提交、带必要注释的 ${language} 代码。不要在思路之前泄露完整代码；不要声称结果一定正确。`,
      formatted,
    );
    return { formatted_statement: formatted, analysis: normalizeMarkdown(analysis) };
  },

  async weekly(weekStart = "") {
    const database = readDatabase(); return weeklyFrom(database, activeUser(database), weekStart);
  },

  async generateWeekly(weekStart = "") {
    const database = readDatabase(); const user = activeUser(database); const report = weeklyFrom(database, user, weekStart);
    const summary = await deepSeekChat(
      "你是一名专业 ACM 训练教练。根据给出的真实统计生成 220 字以内中文周报，必须包含：本周亮点、薄弱项、与同水平选手的差距、与好友的差距、下周三条具体行动。没有同水平用户或好友数据时明确说明数据不足，禁止编造对比。",
      JSON.stringify(report),
    );
    database.weeklySummaries[`${user.id}:${report.week_start}`] = summary; writeDatabase(database);
    return { ...report, ai_summary: summary };
  },

  async community() {
    const database = readDatabase(); const user = activeUser(database); const state = socialState(database, user.id);
    return database.users.filter((profile) => profile.id !== user.id).map((profile, index) => {
      const submissions = database.submissions[profile.id] || [];
      const followers = Object.values(database.social).filter((item) => (item.following || []).includes(profile.id)).length;
      return {
        id: profile.id,
        username: profile.username,
        avatar: profile.avatar || "",
        bio: profile.cf_handle ? `Codeforces · ${profile.cf_handle}` : "CodePulse 本地注册用户",
        cf_handle: profile.cf_handle || "尚未绑定 CF",
        level: skillBand(recentTotal(submissions)),
        solved: submissions.length,
        accent: ACCENTS[index % ACCENTS.length],
        followers,
        following: state.following.includes(profile.id),
        friend: state.friends.includes(profile.id),
      };
    });
  },

  async toggleFollow(profileId) {
    const database = readDatabase(); const user = activeUser(database);
    if (!database.users.some((item) => item.id === profileId)) throw new Error("用户不存在");
    const state = socialState(database, user.id); const values = new Set(state.following);
    values.has(profileId) ? values.delete(profileId) : values.add(profileId);
    state.following = [...values]; database.social[user.id] = state; writeDatabase(database);
    return { following: values.has(profileId) };
  },

  async toggleFriend(profileId) {
    const database = readDatabase(); const user = activeUser(database); const target = database.users.find((item) => item.id === profileId);
    if (!target) throw new Error("用户不存在");
    const own = socialState(database, user.id); const other = socialState(database, target.id);
    const ownFriends = new Set(own.friends); const otherFriends = new Set(other.friends);
    const removing = ownFriends.has(target.id);
    if (removing) { ownFriends.delete(target.id); otherFriends.delete(user.id); }
    else { ownFriends.add(target.id); otherFriends.add(user.id); }
    own.friends = [...ownFriends]; other.friends = [...otherFriends];
    database.social[user.id] = own; database.social[target.id] = other; writeDatabase(database);
    return { friend: !removing };
  },
};

