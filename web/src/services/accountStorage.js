import { session } from "./api.core.js";

const DATABASE_KEY = "codepulse_static_database_v3";
const LEGACY_AI_SETTINGS_KEY = "codepulse_deepseek_settings";
const DEFAULT_AI = { model: "deepseek-v4-flash", apiKey: "" };

const emptyDatabase = () => ({ users: [], aiSettings: {}, aiWorkspaces: {} });

function readDatabase() {
  try { return { ...emptyDatabase(), ...JSON.parse(localStorage.getItem(DATABASE_KEY) || "{}") }; }
  catch { return emptyDatabase(); }
}

function writeDatabase(database) {
  localStorage.setItem(DATABASE_KEY, JSON.stringify(database));
}

function activeUserId(database = readDatabase()) {
  const token = session.getToken();
  const userId = token.startsWith("local:") ? token.slice(6) : "";
  if (!database.users.some((user) => user.id === userId)) throw new Error("登录已过期，请重新登录");
  return userId;
}

function normalizeSettings(settings = {}) {
  return {
    model: ["deepseek-v4-flash", "deepseek-v4-pro"].includes(settings.model) ? settings.model : DEFAULT_AI.model,
    apiKey: String(settings.apiKey || "").trim(),
  };
}

export function getAccountAiSettings() {
  const database = readDatabase();
  const userId = activeUserId(database);
  if (database.aiSettings?.[userId]) return { ...DEFAULT_AI, ...database.aiSettings[userId] };

  const legacy = localStorage.getItem(LEGACY_AI_SETTINGS_KEY);
  if (!legacy) return { ...DEFAULT_AI };
  try {
    const migrated = normalizeSettings(JSON.parse(legacy));
    database.aiSettings = { ...(database.aiSettings || {}), [userId]: migrated };
    writeDatabase(database);
    localStorage.removeItem(LEGACY_AI_SETTINGS_KEY);
    return migrated;
  } catch {
    localStorage.removeItem(LEGACY_AI_SETTINGS_KEY);
    return { ...DEFAULT_AI };
  }
}

export function saveAccountAiSettings(settings) {
  const database = readDatabase();
  const userId = activeUserId(database);
  const normalized = normalizeSettings(settings);
  database.aiSettings = { ...(database.aiSettings || {}), [userId]: normalized };
  writeDatabase(database);
  return normalized;
}

export function getAccountWorkspace(kind) {
  const database = readDatabase();
  const userId = activeUserId(database);
  return database.aiWorkspaces?.[userId]?.[kind] || { history: [] };
}

export function saveAccountWorkspace(kind, values) {
  const database = readDatabase();
  const userId = activeUserId(database);
  database.aiWorkspaces ||= {};
  database.aiWorkspaces[userId] ||= {};
  const previous = database.aiWorkspaces[userId][kind] || { history: [] };
  const updatedAt = new Date().toISOString();
  const history = values.result && values.result !== previous.result
    ? [{ id: `ai_${Date.now().toString(36)}`, ...values, createdAt: updatedAt }, ...(previous.history || [])].slice(0, 12)
    : (previous.history || []);
  database.aiWorkspaces[userId][kind] = { ...previous, ...values, history, updatedAt };
  writeDatabase(database);
  return database.aiWorkspaces[userId][kind];
}
