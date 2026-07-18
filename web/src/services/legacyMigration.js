import { requireSupabase } from "./supabaseClient.js";

const DATABASE_KEY = "codepulse_static_database_v3";

function legacyDatabase() {
  try { return JSON.parse(localStorage.getItem(DATABASE_KEY) || "{}"); }
  catch { return {}; }
}

function chunks(values, size = 300) {
  const result = [];
  for (let index = 0; index < values.length; index += size) result.push(values.slice(index, index + size));
  return result;
}

export async function migrateLegacyAccount(user) {
  if (!user?.id || !user?.username) return { migrated: false };
  const marker = `codepulse_cloud_migrated:${user.id}`;
  if (localStorage.getItem(marker)) return { migrated: false };
  const database = legacyDatabase();
  const legacyUser = (database.users || []).find((item) => String(item.username).toLowerCase() === String(user.username).toLowerCase());
  if (!legacyUser) { localStorage.setItem(marker, "no-local-account"); return { migrated: false }; }

  const client = requireSupabase(); const userId = user.id;
  const templates = (database.customTemplates?.[legacyUser.id] || []).map((item) => ({
    user_id: userId, template_key: item.key, name: item.title || item.filename || "自定义模板",
    filename: item.filename || "main.cpp", category: item.category || "其他", complexity: item.complexity || "",
    language: "cpp", code: item.code || "",
  }));
  const favorites = (database.favorites?.[legacyUser.id] || []).map((templateKey) => ({ user_id: userId, template_key: templateKey }));
  const submissions = (database.submissions?.[legacyUser.id] || []).map((item) => ({
    user_id: userId, problem_key: item.problem_key, platform: "codeforces", verdict: "OK", rating: item.rating || null,
    tags: item.tags || [], submitted_at: `${item.solved_at}T00:00:00.000Z`,
  }));
  const weekly = Object.entries(database.weeklySummaries || []).filter(([key]) => key.startsWith(`${legacyUser.id}:`)).map(([key, summary]) => ({
    user_id: userId, week_start: key.slice(legacyUser.id.length + 1), summary: { text: String(summary || "") },
  }));
  const workspaces = Object.entries(database.aiWorkspaces?.[legacyUser.id] || {}).filter(([kind]) => ["translation", "solver"].includes(kind)).map(([kind, value]) => ({
    user_id: userId, kind: kind === "solver" ? "solution" : kind, source: value.source || "", result: value.result || "",
    language: value.language || (kind === "solver" ? "C++17" : "zh-CN"), history: value.history || [],
  }));
  const journals = (database.journals || []).filter((item) => item.authorId === legacyUser.id).map((item) => ({
    user_id: userId, title: item.title || "训练日志", content: item.content || "", tags: item.tags || [], visibility: "public",
    created_at: item.createdAt || new Date().toISOString(), updated_at: item.updatedAt || item.createdAt || new Date().toISOString(),
  }));

  const operations = [
    ...chunks(templates).map((rows) => () => client.from("custom_templates").upsert(rows, { onConflict: "user_id,template_key" })),
    ...chunks(favorites).map((rows) => () => client.from("template_favorites").upsert(rows, { onConflict: "user_id,template_key" })),
    ...chunks(submissions).map((rows) => () => client.from("submissions").insert(rows)),
    ...chunks(weekly).map((rows) => () => client.from("weekly_summaries").upsert(rows, { onConflict: "user_id,week_start" })),
    ...chunks(workspaces).map((rows) => () => client.from("ai_workspaces").upsert(rows, { onConflict: "user_id,kind" })),
    ...chunks(journals).map((rows) => () => client.from("journals").insert(rows)),
  ];
  for (const operation of operations) {
    const { error } = await operation();
    if (error) throw new Error(`旧数据迁移失败：${error.message}`);
  }
  await client.from("profiles").update({
    cf_handle: legacyUser.cf_handle || "", nowcoder_handle: legacyUser.nowcoder_handle || "",
    theme: localStorage.getItem("codepulse_theme") || "light",
  }).eq("id", userId);
  localStorage.setItem(marker, new Date().toISOString());
  return { migrated: true, templates: templates.length, submissions: submissions.length, journals: journals.length };
}
