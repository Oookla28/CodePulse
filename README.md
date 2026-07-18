# CodePulse 云账号发布版

CodePulse 使用 GitHub Pages 托管 React/Vite 前端，使用 Supabase Auth、Postgres 与 Storage 保存真实账号和用户数据。登录同一账号后，资料、主题、模板、训练数据、周报、翻译/题解工作区、好友关系、头像与训练日志可以跨浏览器读取。

线上地址：<https://oookla28.github.io/CodePulse/>

## 首次配置 Supabase

进入 Supabase 项目的 **SQL Editor**，按顺序各执行一次：

1. [`supabase/migrations/202607180001_cloud_accounts.sql`](supabase/migrations/202607180001_cloud_accounts.sql)
2. [`supabase/migrations/202607180002_cloud_fixes.sql`](supabase/migrations/202607180002_cloud_fixes.sql)

迁移会创建用户资料、模板、收藏、CF 提交、周报、AI 工作区、关注、好友请求、日志、点赞、头像 Bucket、唯一用户名约束和全套 RLS 策略。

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

## 安全边界

Publishable Key 会进入浏览器构建，这是 Supabase Web 客户端的正常用法；实际权限由 RLS 控制。

不得写入前端、README、`VITE_*` 或 Pages 构建产物：

- Supabase `service_role` / `sb_secret`
- 数据库密码
- DeepSeek API Key
- 个人访问令牌

> LLM能力有限，分析内容仅供参考。请自行验证算法、复杂度、边界条件与代码正确性。
