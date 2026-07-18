import { requireSupabase } from "./supabaseClient.js";

async function activeUser() {
  const { data, error } = await requireSupabase().auth.getUser();
  if (error || !data.user) throw new Error("登录已过期，请重新登录");
  return data.user;
}

function cleanText(value, maximum) {
  return String(value || "").trim().slice(0, maximum);
}

function normalizeDraft(values) {
  const title = cleanText(values.title, 160);
  const content = cleanText(values.content, 100000);
  const tags = [...new Set(String(values.tags || "").split(/[,，]/).map((tag) => cleanText(tag, 16)).filter(Boolean))].slice(0, 5);
  if (!title) throw new Error("请填写日志标题");
  if (content.length < 10) throw new Error("经验内容至少需要 10 个字符");
  return { title, content, tags, visibility: ["public", "friends", "private"].includes(values.visibility) ? values.visibility : "public" };
}

async function serialize(rows, viewerId) {
  const client = requireSupabase(); const list = Array.isArray(rows) ? rows : [rows];
  const authorIds = [...new Set(list.map((item) => item.user_id))]; const journalIds = list.map((item) => item.id);
  const [{ data: profiles, error: profileError }, { data: likes, error: likeError }] = await Promise.all([
    authorIds.length ? client.from("profiles").select("id,username,avatar_url,cf_handle").in("id", authorIds) : { data: [] },
    journalIds.length ? client.from("journal_likes").select("journal_id,user_id").in("journal_id", journalIds) : { data: [] },
  ]);
  if (profileError || likeError) throw profileError || likeError;
  const profileMap = new Map((profiles || []).map((item) => [item.id, item]));
  return list.map((journal) => {
    const author = profileMap.get(journal.user_id); const journalLikes = (likes || []).filter((item) => item.journal_id === journal.id);
    return {
      id: journal.id, title: journal.title, content: journal.content, tags: journal.tags || [],
      createdAt: journal.created_at, updatedAt: journal.updated_at, visibility: journal.visibility,
      author: { id: journal.user_id, username: author?.username || "已注销用户", avatar: author?.avatar_url || "", cfHandle: author?.cf_handle || "" },
      isMine: journal.user_id === viewerId, liked: journalLikes.some((item) => item.user_id === viewerId), likeCount: journalLikes.length,
    };
  });
}

export const journalService = {
  async list() {
    const user = await activeUser();
    const { data, error } = await requireSupabase().from("journals").select("*").order("updated_at", { ascending: false });
    if (error) throw error;
    return serialize(data || [], user.id);
  },

  async create(values) {
    const user = await activeUser();
    const { data, error } = await requireSupabase().from("journals").insert({ user_id: user.id, ...normalizeDraft(values) }).select("*").single();
    if (error) throw error;
    return (await serialize(data, user.id))[0];
  },

  async update(id, values) {
    const user = await activeUser();
    const { data, error } = await requireSupabase().from("journals").update(normalizeDraft(values)).eq("id", id).eq("user_id", user.id).select("*").single();
    if (error) throw error;
    return (await serialize(data, user.id))[0];
  },

  async remove(id) {
    const user = await activeUser();
    const { error } = await requireSupabase().from("journals").delete().eq("id", id).eq("user_id", user.id);
    if (error) throw error;
    return { ok: true };
  },

  async toggleLike(id) {
    const client = requireSupabase(); const user = await activeUser();
    const { data: existing, error: readError } = await client.from("journal_likes").select("journal_id").eq("journal_id", id).eq("user_id", user.id).maybeSingle();
    if (readError) throw readError;
    const query = existing
      ? client.from("journal_likes").delete().eq("journal_id", id).eq("user_id", user.id)
      : client.from("journal_likes").insert({ journal_id: id, user_id: user.id });
    const { error } = await query; if (error) throw error;
    const { data: journal, error: journalError } = await client.from("journals").select("*").eq("id", id).single();
    if (journalError) throw journalError;
    return (await serialize(journal, user.id))[0];
  },
};
