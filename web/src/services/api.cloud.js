import { cloudApi } from "./cloudApi.js";
import { getAccountAiSettings, saveAccountAiSettings } from "./cloudAccountStorage.js";

function latexDelimiters(input) {
  return String(input || "")
    .replace(/\\\[([\s\S]*?)\\\]/g, (_, expression) => `\n$$\n${expression.trim()}\n$$\n`)
    .replace(/\\\((.*?)\\\)/g, (_, expression) => `$${expression.trim()}$`);
}

export function normalizeMarkdown(input) {
  let source = String(input || "")
    .replace(/\r\n?/g, "\n")
    .replace(/\t/g, "    ")
    .replace(/^\s*```(?:markdown|md)\s*\n([\s\S]*?)\n```\s*$/i, "$1");
  source = latexDelimiters(source);
  const lines = source.split("\n"); const output = []; let inFence = false;
  const englishSection = /^(input|output|examples?|sample input|sample output|constraints?|note|description)\s*:?\s*$/i;
  const chineseSection = /^(输入|输出|示例|样例|样例输入|样例输出|数据范围|说明)\s*[:：]?$/;
  const pushBlank = () => { if (output.length && output.at(-1) !== "") output.push(""); };
  for (let index = 0; index < lines.length; index += 1) {
    let line = lines[index].replace(/[ \t]+$/g, ""); const value = line.trim();
    if (/^\s*```/.test(line)) { line = line.trimStart(); pushBlank(); output.push(line); inFence = !inFence; pushBlank(); continue; }
    if (inFence) { output.push(line); continue; }
    line = line.replace(/^(\s*#{1,6})([^\s#])/u, "$1 $2").replace(/^(\s*)[•·]\s*/u, "$1- ").replace(/^(\s*)[-*](\S)/u, "$1- $2");
    const section = value.match(englishSection);
    if (section) { pushBlank(); output.push(`## ${section[1].replace(/\b\w/g, (char) => char.toUpperCase())}`); pushBlank(); continue; }
    if (chineseSection.test(value)) { pushBlank(); output.push(`## ${value.replace(/[:：]$/, "")}`); pushBlank(); continue; }
    const meta = value.match(/^(time limit per test|memory limit per test)\s*:?[ \t]*(.+)$/i);
    if (meta) { const label = meta[1].toLowerCase().startsWith("time") ? "Time limit" : "Memory limit"; pushBlank(); output.push(`> **${label}:** ${meta[2].trim()}`); pushBlank(); continue; }
    if (index === lines.findIndex((item) => item.trim()) && !value.startsWith("#") && /^[A-Z]\d*\.\s+\S/.test(value)) output.push(`# ${value}`);
    else if (/^#{1,6}\s/.test(line)) { pushBlank(); output.push(line); pushBlank(); }
    else output.push(line);
  }
  if (inFence) { pushBlank(); output.push("```"); }
  return latexDelimiters(output.join("\n")).replace(/\n{3,}/g, "\n\n").trim();
}

async function deepSeekChat(system, prompt) {
  const settings = getAccountAiSettings();
  if (!settings.apiKey) throw new Error("请先填写并保存 DeepSeek API Key");
  const apiModel = settings.model === "deepseek-v4-pro" ? "deepseek-reasoner" : "deepseek-chat";
  const response = await fetch("https://api.deepseek.com/chat/completions", {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${settings.apiKey}` },
    body: JSON.stringify({ model: apiModel, messages: [{ role: "system", content: system }, { role: "user", content: prompt }], stream: false }),
  });
  const payload = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(payload?.error?.message || `DeepSeek 请求失败（${response.status}）`);
  const message = payload?.choices?.[0]?.message || {};
  const content = message.content?.trim();
  if (!content) throw new Error("DeepSeek 没有返回内容");
  return { content, reasoning: message.reasoning_content?.trim() || "" };
}

export const api = {
  ...cloudApi,
  getAiSettings: getAccountAiSettings,
  saveAiSettings: saveAccountAiSettings,
  formatMarkdown: normalizeMarkdown,

  async translate(text) {
    const formatted = normalizeMarkdown(text);
    const { content: translation } = await deepSeekChat(
      "你是 ACM/ICPC 题面翻译与排版专家。先修复原文因网页复制产生的错误断行、拆散数字、标题和 Input/Output/Examples 分节，再准确翻译。只输出可直接渲染的标准 Markdown。数学变量、比较式、上下标和运算使用标准 LaTeX：行内 $...$，独立公式 $$...$$；样例输入输出使用带 text 标识的代码块。保留变量、范围与题意；禁止求解或添加译者说明。",
      formatted,
    );
    const result = { formatted_source: formatted, translation: normalizeMarkdown(translation) };
    await cloudApi.saveWorkspace("translation", { source: result.formatted_source, result: result.translation });
    return result;
  },

  async solve(statement, language = "C++17") {
    const formatted = normalizeMarkdown(statement);
    const { content: analysis, reasoning } = await deepSeekChat(
      `你是一名重视启发式教学和排版质量的 ACM/ICPC 教练。只输出可直接渲染的标准 Markdown，数学内容行内用 $...$，独立公式用 $$...$$。必须先讲思路、最后给代码，结构固定为：\n# 题意理解\n# 启发式思路\n## 关键观察\n## 推导过程\n## 算法步骤\n## 正确性说明\n## 复杂度分析\n# ${language} 参考代码\n最后一节给出完整、可提交、带必要注释的 ${language} 代码。不要声称结果一定正确。`,
      formatted,
    );
    const result = {
      formatted_statement: formatted,
      analysis: normalizeMarkdown(analysis),
      reasoning: normalizeMarkdown(reasoning),
    };
    await cloudApi.saveWorkspace("solver", { source: result.formatted_statement, result: result.analysis, reasoning: result.reasoning, language });
    return result;
  },

  async generateWeekly(weekStart = "") {
    const report = await cloudApi.weekly(weekStart);
    const { content: summary, reasoning } = await deepSeekChat(
      "你是一名专业 ACM 训练教练。根据真实统计生成简洁的中文 Markdown 周报，必须包含二级标题：本周亮点、薄弱项、与同水平选手的差距、与好友的差距、下周行动；下周行动使用三项有序列表。没有数据时明确说明数据不足，禁止编造。只输出可直接渲染的 Markdown。",
      JSON.stringify(report),
    );
    const normalizedSummary = normalizeMarkdown(summary);
    const normalizedReasoning = normalizeMarkdown(reasoning);
    await cloudApi.saveWeeklySummary(report.week_start, normalizedSummary, normalizedReasoning);
    return { ...report, ai_summary: normalizedSummary, ai_reasoning: normalizedReasoning };
  },
};
