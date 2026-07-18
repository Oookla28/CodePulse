<div align="center">

# CodePulse

### ACM 备战全能终端

代码模板、题面翻译、启发式解题、Codeforces 数据分析、训练周报与经验日志。

![React](https://img.shields.io/badge/React-18-61DAFB?logo=react&logoColor=white)
![Vite](https://img.shields.io/badge/Vite-5-646CFF?logo=vite&logoColor=white)
![GitHub Pages](https://img.shields.io/badge/Deploy-GitHub%20Pages-2F9E6F?logo=github)
![KaTeX](https://img.shields.io/badge/Math-KaTeX-55AD7D)

</div>

React + FastAPI + SQLite 的 ACM 训练工作区，包含代码模板、DeepSeek 题面翻译、Codeforces 数据看板、智能推荐、训练周报和账号设置。

## 本地启动

```powershell
Copy-Item .env.example .env
# 编辑 .env，填写新的 DEEPSEEK_API_KEY 与随机 JWT_SECRET

python -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r requirements.txt

Set-Location web
npm install
npm run build
Set-Location ..

.\.venv\Scripts\python.exe server.py
```

打开 `http://localhost:8080`。开发前端时可另开终端运行 `cd web; npm run dev`，Vite 会把 `/api` 代理到 `8080`。

## 配置

服务端从根目录 `.env` 读取配置：

- `DEEPSEEK_API_KEY`：DeepSeek Key，仅供后端使用。
- `DEEPSEEK_MODEL`：默认 `deepseek-chat`。
- `JWT_SECRET`：生产环境必须改为至少 32 字符的随机值。
- `DATABASE_PATH`：SQLite 数据库路径。
- `CORS_ORIGINS`：前后端分离部署时允许的前端来源，逗号分隔。

前端分离部署时，在构建环境设置 `VITE_API_BASE=https://你的后端域名`，再执行 `npm run build`。入口文件是 `web/index.html`，生产产物是 `dist/index.html` 与 `dist/assets/*`。

## 数据说明

- Codeforces 同步使用公开 `user.status` 接口，只保存 `OK` 提交，并按 `contestId + index` 去重。
- 牛客目前保存账号并提供训练站快捷入口，不抓取非公开数据。
- DeepSeek Key、JWT Secret、数据库、依赖目录与构建产物都已加入忽略规则。

## 验证

```powershell
.\.venv\Scripts\python.exe -m unittest tests.test_api -v
cd web
npm run build
```
## 项目结构

```text
CodePulse/
├─ .github/workflows/       # GitHub Pages 工作流
├─ web/
│  ├─ public/               # 静态资源
│  ├─ src/
│  │  ├─ components/        # 通用组件、主题与 Markdown 渲染
│  │  ├─ services/          # 账号、AI、日志和数据服务
│  │  ├─ state/             # React 账号状态
│  │  └─ views/             # 主要功能页面
│  ├─ index.html
│  ├─ package.json
│  └─ vite.config.js
├─ backend/                 # 可选 FastAPI 后端
└─ README.md
```

## 静态版本说明

GitHub Pages 不提供数据库。当前版本的数据保存在浏览器 `localStorage`：

- 不同本机账号的数据按用户 ID 分开保存
- 清除网站数据会删除账号和训练数据
- 数据无法跨浏览器或跨设备同步
- 用户名唯一性仅在当前浏览器范围内有效
- 跨设备社区与日志需要接入 Supabase、Firebase 或独立后端

## 技术栈

- React 18
- Vite 5
- Lucide React
- React Markdown / Remark GFM
- Remark Math / Rehype KaTeX / KaTeX
- 原生 CSS
- GitHub Actions / GitHub Pages
