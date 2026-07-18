import { api as baseApi, normalizeMarkdown as baseNormalizeMarkdown, session } from "./api.base.js";
import { getAccountAiSettings, saveAccountAiSettings } from "./accountStorage.js";

export { session };

function latexDelimiters(input) {
  return String(input || "")
    .replace(/\\\[([\s\S]*?)\\\]/g, (_, expression) => `\n$$\n${expression.trim()}\n$$\n`)
    .replace(/\\\((.*?)\\\)/g, (_, expression) => `$${expression.trim()}$`);
}

export function normalizeMarkdown(input) {
  let source = String(input || "")
    .replace(/\r\n?/g, "\n")
    .replace(/^\s*```(?:markdown|md)\s*\n([\s\S]*?)\n```\s*$/i, "$1");
  source = baseNormalizeMarkdown(latexDelimiters(source));
  const lines = source.split("\n");
  const first = lines.findIndex((line) => line.trim());
  const sections = /^(输入|输出|示例|样例|样例输入|样例输出|数据范围|说明)\s*[:：]?$/;
  const formatted = [];
  for (let index = 0; index < lines.length; index += 1) {
    const line = lines[index];
    const value = line.trim();
    if (index === first && !value.startsWith("#") && /^[A-Z]\d*\.\s+\S/.test(value)) {
      formatted.push(`# ${value}`);
      continue;
    }
    if (sections.test(value)) {
      formatted.push("", `## ${value.replace(/[:：]$/, "")}`, "");
      continue;
    }
    const meta = value.match(/^(time limit per test|memory limit per test)\s*:?[ \t]*(.+)$/i);
    if (meta) {
      const label = meta[1].toLowerCase().startsWith("time") ? "Time limit" : "Memory limit";
      formatted.push("", `> **${label}:** ${meta[2].trim()}`, "");
      continue;
    }
    formatted.push(line);
  }
  return latexDelimiters(formatted.join("\n")).replace(/\n{3,}/g, "\n\n").trim();
}

async function deepSeekChat(system, prompt) {
  const settings = getAccountAiSettings();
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

export const api = {
  ...baseApi,
  getAiSettings: getAccountAiSettings,
  saveAiSettings: saveAccountAiSettings,
  formatMarkdown: normalizeMarkdown,

  async translate(text) {
    const formatted = normalizeMarkdown(text);
    const translation = await deepSeekChat(
      "你是 ACM/ICPC 题面翻译与排版专家。先修复原文因网页复制产生的错误断行、拆散的数字、标题和 Input/Output/Examples 分节，再准确翻译。只输出可直接渲染的标准 Markdown，不要包裹在 markdown 代码围栏中。所有数学变量、比较式、上下标和运算必须使用标准 LaTeX：行内统一写成 $...$，独立公式统一写成 $$...$$；禁止输出 \\( ... \\)、\\[ ... \\] 或裸露的 LaTeX 命令。样例输入输出必须使用带 text 标识的代码块，时间和内存限制使用引用块。保留变量、范围与题意；禁止求解或添加译者说明。",
      formatted,
    );
    return { formatted_source: formatted, translation: normalizeMarkdown(translation) };
  },

  async solve(statement, language = "C++17") {
    const formatted = normalizeMarkdown(statement);
    const analysis = await deepSeekChat(
      `你是一名重视启发式教学和排版质量的 ACM/ICPC 教练。先修复题面因网页复制造成的错误断行，再分析题目。只输出可直接渲染的标准 Markdown，不要包裹在 markdown 代码围栏中。数学内容行内统一用 $...$，独立公式用 $$...$$；禁止输出 \\( ... \\)、\\[ ... \\] 或裸露的 LaTeX 命令。必须先讲思路、最后才给代码，结构固定为：\n# 题意理解\n# 启发式思路\n## 关键观察\n## 推导过程\n## 算法步骤\n## 正确性说明\n## 复杂度分析\n# ${language} 参考代码\n最后一节使用正确语言标识的代码围栏，给出完整、可提交、带必要注释的 ${language} 代码。不要在思路之前泄露完整代码；不要声称结果一定正确。`,
      formatted,
    );
    return { formatted_statement: formatted, analysis: normalizeMarkdown(analysis) };
  },
};
