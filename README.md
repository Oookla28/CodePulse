# CodePulse 云账号发布版

CodePulse 使用 GitHub Pages 托管 React/Vite 前端，使用 Supabase Auth、Postgres 与 Storage 保存真实账号和用户数据。登录同一账号后，资料、主题、模板、训练数据、周报、翻译/题解工作区、好友关系、头像与训练日志可以跨浏览器读取。

线上地址：<https://oookla28.github.io/CodePulse/>

## 首次配置 Supabase

进入 Supabase 项目的 **SQL Editor**，按顺序各执行一次：

1. [`supabase/migrations/202607180001_cloud_accounts.sql`](supabase/migrations/202607180001_cloud_accounts.sql)
2. [`supabase/migrations/202607180002_cloud_fixes.sql`](supabase/migrations/202607180002_cloud_fixes.sql)
3. [`supabase/migrations/202607190003_multiplatform_reasoning_auth.sql`](supabase/migrations/202607190003_multiplatform_reasoning_auth.sql)

迁移会创建用户资料、模板、收藏、CF 提交、周报、AI 工作区、关注、好友请求、日志、点赞、头像 Bucket、唯一用户名约束和全套 RLS 策略。

### 处理 `email rate limit exceeded`

这是 Supabase Auth 的验证邮件发送额度，不是 React 报错。当前前端会先检查用户名、阻止连续重复提交，并将限流错误转换成明确提示。云端还需要二选一：

- 体验阶段：进入 **Authentication → Providers → Email**，关闭 **Confirm email**，注册后直接登录且不会发送验证邮件。
- 正式发布：保留邮箱确认，并在 **Project Settings → Authentication → SMTP Settings** 配置自有 SMTP。

只改前端无法提高 Supabase 的邮件额度。

在 **Authentication → URL Configuration** 中设置：

```text
Site URL:
https://oookla28.github.io/CodePulse/

Redirect URLs:
https://oookla28.github.io/CodePulse/**
http://localhost:5173/**
```

## GitHub Pages 自动部署

仓库的 Actions Variables 需要包含：

| Name | Value |
| --- | --- |
| `VITE_SUPABASE_URL` | Supabase 项目根地址，不包含 `/rest/v1/` |
| `VITE_SUPABASE_PUBLISHABLE_KEY` | Web Publishable Key |

推送到 `main` 后，[`.github/workflows/deploy-pages.yml`](.github/workflows/deploy-pages.yml) 会自动安装依赖、构建并发布 Pages。

## 本地运行

复制 [`.env.example`](.env.example) 为 `web/.env.local`，填写 Publishable Key：

```dotenv
VITE_SUPABASE_URL=https://vbugolhtfrlnrobahhzi.supabase.co
VITE_SUPABASE_PUBLISHABLE_KEY=你的_Publishable_Key
```

```powershell
cd web
npm ci
npm run dev
```

生产构建：

```powershell
cd web
npm run build
```

## 云端数据

- 邮箱注册、登录、改密和会话由 Supabase Auth 管理。
- 用户名由 Postgres 大小写不敏感唯一约束判重。
- 社区只查询 Supabase 中真实存在的账号。
- 头像保存在 Supabase Storage，其他业务数据保存在 Postgres。
- 旧浏览器账号首次使用同名云账号登录时，会导入自己的模板、收藏、CF 提交、周报、AI 工作区和日志；不会导入旧密码、好友关系或 DeepSeek Key。
- DeepSeek API Key 只保存在当前设备，不上传 Supabase。
- Codeforces 使用官方公开 API 同步；AtCoder 使用 AtCoder Problems 的社区 API 同步最近 26 周 AC 记录。
- 洛谷个人主页跳转使用数字 UID（也可粘贴完整个人主页链接），避免将用户名误拼进 /user/ 地址。
- PTA 邀请码是加入受邀题集时的可选入口；不填写邀请码也可以直接绑定账号并进入 PTA。
- 洛谷、PTA 与牛客可手动记录 AC；不会抓取登录态、Cookie 或非公开提交数据。

## 创建体验账号

体验账号必须通过 Supabase Admin API 创建，不能把 `service_role` 放进 GitHub Pages。请仅在自己的电脑终端执行：

```powershell
$env:SUPABASE_URL='https://你的项目.supabase.co'
$env:SUPABASE_SERVICE_ROLE_KEY='仅在本机临时填写的 service_role'
node scripts/create-demo-accounts.mjs
Remove-Item Env:SUPABASE_SERVICE_ROLE_KEY
```

脚本会创建并打印三个已确认邮箱的共享体验账号。执行完成后立即清除终端环境变量；不要截图、提交或发送 `service_role`。

## 安全边界

Publishable Key 会进入浏览器构建，这是 Supabase Web 客户端的正常用法；实际权限由 RLS 控制。

不得写入前端、README、`VITE_*` 或 Pages 构建产物：

- Supabase `service_role` / `sb_secret`
- 数据库密码
- DeepSeek API Key
- 个人访问令牌

> LLM能力有限，分析内容仅供参考。请自行验证算法、复杂度、边界条件与代码正确性。
