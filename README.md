# 大学英语六级 CET-6 · 真题刷题与听力备考工作台

纯粹静态的六级全真与模拟练习平台：精准收录 **2023.12–2026.06 近三年全 18 套真题** + **6 套独立完整模拟卷**（共 24 套试卷），配备 18 套 `.m4a` 原声听力与双语原文、选词填空、长篇阅读、仔细阅读、翻译写作、2,487 核心词库以及多品牌手写笔批注。

## 一、在线访问地址（双端同步）

- **Cloudflare Pages**：<https://cet6-drill.pages.dev/>
- **GitHub Pages**：<https://jaylou-x.github.io/ge-writing-drill/>

## 二、核心题库与功能

- **完整套卷与专项练习**：支持按套顺序精练（写作 → 听力 → 选词 → 长篇 → 精读 → 翻译）或跨套专项连刷。
- **全局速搜与启动器（`⌘K` / `Ctrl+K`）**：一键检索 24 套试卷、各题型题目、2,487 核心词汇（即时收藏生词）与快捷操作。
- **多功能学习工具**：内置番茄钟 / 45m 专项 / 125m 整卷模考计时器、专注无干扰模式、纸质/护眼/深色主题、错题遮盖自测与导出、`CET6:` 跨设备同步码。
- **跨品牌手写笔批注**：支持 Apple Pencil / Huawei M-Pencil / 小米焦点笔及通用电容笔直接在试卷批注并导出 PNG 笔记，提供独立演算草稿纸。

## 三、开启 GitHub → Cloudflare Pages 全自动同步

工作流 [`.github/workflows/deploy-pages.yml`](./.github/workflows/deploy-pages.yml) 已配置双端自动部署：推送到 `main` 分支会自动更新 GitHub Pages，并在检测到 Secret 后自动发布到 Cloudflare Pages `cet6-drill`。

如需开启完全无人值守的 Cloudflare Pages 自动同步，只需在 GitHub 仓库中添加一条 Secret：

1. 前往 Cloudflare 控制台创建 API Token，权限选择 `Account` → `Cloudflare Pages` → `Edit`。
2. 打开 GitHub 仓库 `Settings` → `Secrets and variables` → `Actions` → `New repository secret`。
3. 填写名称 `CLOUDFLARE_API_TOKEN`，粘贴 Token 保存即可（`CLOUDFLARE_ACCOUNT_ID` 已在工作流中提供默认值，也可按需显式配置覆盖）。

## 四、本地开发与手动发布

```bash
npm install
npm test        # 校验题库完整性与存储/识笔逻辑
npm run dev     # 本地调试
npm run build   # 构建 dist/
npm run deploy:cf  # 本地一键推送至 Cloudflare Pages (cet6-drill)
```
