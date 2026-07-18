import { api as finalApi, normalizeMarkdown } from "./api.final.js";
import { requireSupabase } from "./supabaseClient.js";

export { normalizeMarkdown };

export const api = {
  ...finalApi,
  async updatePassword(body) {
    const password = String(body.new_password || "");
    if (password.length < 8) throw new Error("新密码至少需要 8 位");
    const { error } = await requireSupabase().auth.updateUser({ password });
    if (error) throw new Error(error.message || "密码更新失败");
    return { ok: true };
  },
};
