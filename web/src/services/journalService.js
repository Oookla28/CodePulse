import { session } from "./api.core.js";

const DATABASE_KEY = "codepulse_static_database_v3";

function readDatabase() {
  try {
    const stored = JSON.parse(localStorage.getItem(DATABASE_KEY) || "{}");
    return { ...stored, users: Array.isArray(stored.users) ? stored.users : [], journals: Array.isArray(stored.journals) ? stored.journals : [] };
  } catch {
    return { users: [], journals: [] };
  }
}

function writeDatabase(database) {
  localStorage.setItem(DATABASE_KEY, JSON.stringify(database));
}

function activeUser(database) {
  const token = session.getToken();
  const userId = token.startsWith("local:") ? token.slice(6) : "";
  const user = database.users.find((item) => item.id === userId);
  if (!user) throw new Error("登录已过期，请重新登录");
  return user;
}

function cleanText(value, maximum) {
  return String(value || "").trim().slice(0, maximum);
}

function makeId() {
  return globalThis.crypto?.randomUUID?.() || `journal-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
}

function serializeJournal(journal, database, viewerId) {
  const author = database.users.find((user) => user.id === journal.authorId);
  if (!author) return null;
  const validUserIds = new Set(database.users.map((user) => user.id));
  const likes = [...new Set(Array.isArray(journal.likes) ? journal.likes.filter((id) => validUserIds.has(id)) : [])];
  return {
    id: journal.id,
    title: journal.title,
    content: journal.content,
    tags: Array.isArray(journal.tags) ? journal.tags : [],
    createdAt: journal.createdAt,
    updatedAt: journal.updatedAt,
    author: { id: author.id, username: author.username, avatar: author.avatar || "", cfHandle: author.cf_handle || "" },
    isMine: author.id === viewerId,
    liked: likes.includes(viewerId),
    likeCount: likes.length,
  };
}

function normalizeDraft(values) {
  const title = cleanText(values.title, 80);
  const content = cleanText(values.content, 20000);
  const tags = [...new Set(String(values.tags || "").split(/[,，]/).map((tag) => cleanText(tag, 16)).filter(Boolean))].slice(0, 5);
  if (!title) throw new Error("请填写日志标题");
  if (content.length < 10) throw new Error("经验内容至少需要 10 个字符");
  return { title, content, tags };
}

export const journalService = {
  async list() {
    const database = readDatabase();
    const viewer = activeUser(database);
    return database.journals
      .map((journal) => serializeJournal(journal, database, viewer.id))
      .filter(Boolean)
      .sort((a, b) => new Date(b.updatedAt || b.createdAt) - new Date(a.updatedAt || a.createdAt));
  },

  async create(values) {
    const database = readDatabase();
    const user = activeUser(database);
    const draft = normalizeDraft(values);
    const now = new Date().toISOString();
    const journal = { id: makeId(), authorId: user.id, ...draft, likes: [], createdAt: now, updatedAt: now };
    database.journals = [...database.journals, journal];
    writeDatabase(database);
    return serializeJournal(journal, database, user.id);
  },

  async update(id, values) {
    const database = readDatabase();
    const user = activeUser(database);
    const journal = database.journals.find((item) => item.id === id);
    if (!journal) throw new Error("这篇日志不存在或已被删除");
    if (journal.authorId !== user.id) throw new Error("只能编辑自己发布的日志");
    Object.assign(journal, normalizeDraft(values), { updatedAt: new Date().toISOString() });
    writeDatabase(database);
    return serializeJournal(journal, database, user.id);
  },

  async remove(id) {
    const database = readDatabase();
    const user = activeUser(database);
    const journal = database.journals.find((item) => item.id === id);
    if (!journal) throw new Error("这篇日志不存在或已被删除");
    if (journal.authorId !== user.id) throw new Error("只能删除自己发布的日志");
    database.journals = database.journals.filter((item) => item.id !== id);
    writeDatabase(database);
    return { ok: true };
  },

  async toggleLike(id) {
    const database = readDatabase();
    const user = activeUser(database);
    const journal = database.journals.find((item) => item.id === id);
    if (!journal || !database.users.some((item) => item.id === journal.authorId)) throw new Error("这篇日志不存在或作者账号无效");
    const likes = new Set(Array.isArray(journal.likes) ? journal.likes : []);
    likes.has(user.id) ? likes.delete(user.id) : likes.add(user.id);
    journal.likes = [...likes];
    writeDatabase(database);
    return serializeJournal(journal, database, user.id);
  },
};
