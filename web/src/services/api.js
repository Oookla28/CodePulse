import { api as implApi, normalizeMarkdown, session } from "./api.impl.js";
import { getAccountAiSettings, getAccountWorkspace, saveAccountWorkspace } from "./accountStorage.js";

export { normalizeMarkdown, session };

const DATABASE_KEY = "codepulse_static_database_v3";

async function accountDeepSeekChat(system, prompt) {
  const settings = getAccountAiSettings();
  if (!settings.apiKey) throw new Error("请先填写并保存 DeepSeek API Key");
  const response = await fetch("https://api.deepseek.com/chat/completions", {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${settings.apiKey}` },
    body: JSON.stringify({ model: settings.model, messages: [{ role: "system", content: system }, { role: "user", content: prompt }], stream: false }),
  });
  const payload = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(payload?.error?.message || `DeepSeek 请求失败（${response.status}）`);
  const content = payload?.choices?.[0]?.message?.content?.trim();
  if (!content) throw new Error("DeepSeek 没有返回内容");
  return content;
}

function saveWeeklySummary(weekStart, summary) {
  const database = JSON.parse(localStorage.getItem(DATABASE_KEY) || "{}");
  const token = session.getToken();
  const userId = token.startsWith("local:") ? token.slice(6) : "";
  if (!database.users?.some((user) => user.id === userId)) throw new Error("登录已过期，请重新登录");
  database.weeklySummaries ||= {};
  database.weeklySummaries[`${userId}:${weekStart}`] = summary;
  localStorage.setItem(DATABASE_KEY, JSON.stringify(database));
}

export const api = {
  ...implApi,
  getWorkspace: getAccountWorkspace,
  saveWorkspace: saveAccountWorkspace,

  async translate(text) {
    const result = await implApi.translate(text);
    saveAccountWorkspace("translation", { source: result.formatted_source, result: result.translation });
    return result;
  },

  async solve(statement, language = "C++17") {
    const result = await implApi.solve(statement, language);
    saveAccountWorkspace("solver", { source: result.formatted_statement, result: result.analysis, language });
    return result;
  },

  async generateWeekly(weekStart = "") {
    const report = await implApi.weekly(weekStart);
    const summary = await accountDeepSeekChat(
      "你是一名专业 ACM 训练教练。根据给出的真实统计生成 220 字以内中文周报，必须包含：本周亮点、薄弱项、与同水平选手的差距、与好友的差距、下周三条具体行动。没有同水平用户或好友数据时明确说明数据不足，禁止编造对比。",
      JSON.stringify(report),
    );
    saveWeeklySummary(report.week_start, summary);
    return { ...report, ai_summary: summary };
  },
};
