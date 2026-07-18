const AI_SETTINGS_KEY = "codepulse_device_ai_settings_v1";
const ACTIVE_ACCOUNT_KEY = "codepulse_active_cloud_account";
const DEFAULT_AI = { model: "deepseek-v4-flash", apiKey: "" };

export function setActiveAccount(userId = "") {
  if (userId) localStorage.setItem(ACTIVE_ACCOUNT_KEY, userId);
  else localStorage.removeItem(ACTIVE_ACCOUNT_KEY);
}

function activeAccountId() {
  return localStorage.getItem(ACTIVE_ACCOUNT_KEY) || "anonymous";
}

function readAllSettings() {
  try { return JSON.parse(localStorage.getItem(AI_SETTINGS_KEY) || "{}"); }
  catch { return {}; }
}

function normalizeSettings(settings = {}) {
  return {
    model: ["deepseek-v4-flash", "deepseek-v4-pro"].includes(settings.model) ? settings.model : DEFAULT_AI.model,
    apiKey: String(settings.apiKey || "").trim(),
  };
}

export function getAccountAiSettings() {
  return { ...DEFAULT_AI, ...(readAllSettings()[activeAccountId()] || {}) };
}

export function saveAccountAiSettings(settings) {
  const all = readAllSettings();
  const normalized = normalizeSettings(settings);
  all[activeAccountId()] = normalized;
  localStorage.setItem(AI_SETTINGS_KEY, JSON.stringify(all));
  return normalized;
}
