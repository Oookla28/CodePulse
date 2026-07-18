<div align="center">

# CodePulse

### ACM 备战全能终端

代码模板、题面翻译、启发式解题、Codeforces 数据分析、训练周报与经验日志。

![React](https://img.shields.io/badge/React-18-61DAFB?logo=react&logoColor=white)
![Vite](https://img.shields.io/badge/Vite-5-646CFF?logo=vite&logoColor=white)
![GitHub Pages](https://img.shields.io/badge/Deploy-GitHub%20Pages-2F9E6F?logo=github)
![KaTeX](https://img.shields.io/badge/Math-KaTeX-55AD7D)

</div>

## 功能

- 算法代码模板、自定义模板与收藏
- DeepSeek 题干翻译与启发式解题
- GFM、KaTeX、表格和代码块预览
- Codeforces 热力图、Tag 能力与练题推荐
- 训练周报、同水平选手及好友差距分析
- Markdown 训练日志、搜索、标签和点赞
- 用户头像、改名、修改密码、关注与好友
- 浅色/深色主题左右切换并自动记忆
- 桌面端与移动端响应式布局

> LLM 能力有限，分析内容仅供参考。请自行验证算法、复杂度、边界条件与代码正确性。

## GitHub Pages 部署

仓库已经配置自动部署工作流：

```text
.github/workflows/deploy-pages.yml
```

推送到 `main` 后，GitHub Actions 会安装依赖、执行 Vite 生产构建并发布网站。

1. 打开仓库 **Settings → Pages**。
2. 将 **Build and deployment → Source** 设置为 **GitHub Actions**。
3. 打开 **Actions**，等待 `Deploy CodePulse to GitHub Pages` 完成。
4. 从 Actions 或 Deployments 打开网站。

默认访问地址：

```text
https://你的GitHub用户名.github.io/仓库名/
```

## 上传项目

不要上传 `web/node_modules` 或 `dist`。GitHub Actions 会自动安装依赖并生成构建产物。

```powershell
cd C:\Users\lenovo\Documents\CodePulse

git add web .github .gitignore README.md
git commit -m "release: publish CodePulse"

git remote add origin https://github.com/你的用户名/你的仓库名.git
git push -u origin main
```

如果已经存在 `origin`：

```powershell
git remote set-url origin https://github.com/你的用户名/你的仓库名.git
git push -u origin main
```

## 本地运行

需要 Node.js 20 或更高版本。

```powershell
cd web
npm install
npm run dev
```

生产构建：

```powershell
cd web
npm ci
npm run build
```

构建结果位于项目根目录的 `dist/`。

## DeepSeek 配置

用户可以在翻译、AI 解题或账号设置中选择模型并填写自己的 API Key。

[前往 DeepSeek 开放平台申请 API Key](https://platform.deepseek.com/usage)

API Key 按当前账号保存在浏览器中，不会进入 GitHub 仓库或构建产物。请勿在公共设备保存 Key；公开过的 Key 应立即撤销并重新生成。

## Markdown 与数学公式

项目使用以下渲染组件：

- React Markdown
- Remark GFM
- Remark Math
- Rehype KaTeX
- KaTeX

支持 `$...$`、`$$...$$`、`\(...\)`、`\[...\]`、表格、列表、引用和代码块。从题目网页粘贴时会优先读取剪贴板富文本，尽可能保留上下标、段落和样例结构。

## 主题

侧边栏底部提供左右滑动的外观开关：

- 左侧：浅色模式
- 右侧：深色模式
- 选择保存在浏览器中
- 移动端开关固定在页面右上角

深色主题覆盖工作区、卡片、表单、弹窗、Markdown、KaTeX、代码块和训练日志。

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

## 安全说明

- 不要将 API Key 写入源码或提交记录
- 浏览器本地存储可被同源脚本和开发者工具读取
- 静态账号适合个人部署与演示，不等同于生产级身份认证

---

<div align="center">CodePulse · Keep training.</div>
