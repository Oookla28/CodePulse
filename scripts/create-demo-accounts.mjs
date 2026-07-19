const supabaseUrl = String(process.env.SUPABASE_URL || "").replace(/\/$/, "");
const serviceRoleKey = String(process.env.SUPABASE_SERVICE_ROLE_KEY || "");

if (!supabaseUrl || !serviceRoleKey) {
  throw new Error("请先设置 SUPABASE_URL 与 SUPABASE_SERVICE_ROLE_KEY 环境变量。不要把 service_role 写进仓库。");
}

const accounts = [
  { username: "demo_beginner", email: "demo_beginner@codepulse.test", password: "CodePulseDemo#2026A" },
  { username: "demo_graph", email: "demo_graph@codepulse.test", password: "CodePulseDemo#2026B" },
  { username: "demo_dp", email: "demo_dp@codepulse.test", password: "CodePulseDemo#2026C" },
];

const headers = {
  apikey: serviceRoleKey,
  Authorization: `Bearer ${serviceRoleKey}`,
  "Content-Type": "application/json",
};

const listResponse = await fetch(`${supabaseUrl}/auth/v1/admin/users?per_page=1000`, { headers });
if (!listResponse.ok) throw new Error(`读取用户失败：${listResponse.status} ${await listResponse.text()}`);
const existing = await listResponse.json();
const existingEmails = new Set((existing.users || []).map((user) => user.email?.toLowerCase()));

for (const account of accounts) {
  if (existingEmails.has(account.email)) {
    console.log(`已存在：${account.email}`);
    continue;
  }
  const response = await fetch(`${supabaseUrl}/auth/v1/admin/users`, {
    method: "POST",
    headers,
    body: JSON.stringify({
      email: account.email,
      password: account.password,
      email_confirm: true,
      user_metadata: { username: account.username, display_name: account.username },
    }),
  });
  if (!response.ok) throw new Error(`创建 ${account.email} 失败：${response.status} ${await response.text()}`);
  console.log(`已创建：${account.email}`);
}

console.log("\n体验账号：");
console.table(accounts);
console.log("体验账号是共享账号，请勿存放个人信息或真实 API Key。");
