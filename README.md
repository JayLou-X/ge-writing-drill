# 通用工程英语写作 · 精读刷题与题库中心

本项目已从原练习站点与《通用工程英语写作习题册》PDF 完整提取全部题库数据，重构为纯静态、零外部依赖、无任何第三方平台后缀的独立网站，专为**中国大陆地区及微信内置浏览器高速访问**优化。

## 一、完整题库清单

所有结构化题库保存在 [`data/`](./data/) 目录：

- [`data/question-bank.json`](./data/question-bank.json)：标准化完整 JSON 题库。
- [`data/question-bank.raw.json`](./data/question-bank.raw.json)：原站点原始 JSON 备份。
- [`data/question-bank.md`](./data/question-bank.md)：Markdown 完整复习卷（含原文、词库、写作题目与折叠参考答案）。

| 模块 | 数量 | 说明 |
| --- | --- | --- |
| **阅读理解** (`readings`) | 12 篇 × 5 题（60 题） | 已从习题册精确恢复全部自然段落（3–9 段/篇），支持段落号标示、划词高亮与朗读 |
| **教材选词填空** (`clozes`) | 5 单元（49 空） | 附完整词库词性 `pos` 与中文释义，支持复选词（Unit 2） |
| **综测 · 六级选词填空** (`zongce`) | 6 篇（60 空） | 按 `seq` 1–6 排列，每篇 15 选 10，多段规范换行 |
| **作文训练与范文** (`writings`) | 7 题 · 8 篇范文 | 涵盖 Unit 1 邀请函（齐头式 + 缩进式双范文）、MoM、MOU 及综训 3 四篇 120–180 词范文 |

## 二、核心学习功能

- **作文精练工作室**：实时统计英文词数与目标区间（120–180 词）、写作要点自查清单、本地草稿自动保存、齐头式/缩进式排版对照，以及范文「中英词注 / 纯净英文 / 挖空背诵」三模式切换。
- **词汇闪卡**：自动提取教材核心词库与作文高频搭配，支持翻卡背诵、原句溯源、遮盖英/中自测及 Web Speech 离线发音。
- **模拟考场**：提供 45 分钟期末全真模拟与 25 分钟客观题快刷两种组卷模式，自动批改同步错题本。
- **三套护眼主题与跨设备口令同步**：纸质 / 护眼 / 深色主题，并支持生成 `GEW2:` 进度口令在手机与电脑之间无缝迁移记录。

## 三、本地运行与打包

```bash
npm install
npm run dev          # 本地开发调试
npm run build:all    # 一键生成 dist/、deploy/ge-writing-drill-dist.zip 与 standalone/ge-writing-drill.html
```

## 四、如何让其他人随时随地访问（优先大陆地区高速直连）

本项目为**纯前端静态站点**（零 Google Fonts / 海外 CDN 请求，打开即用）：

1. **腾讯云 EdgeOne Pages（最推荐：大陆访问快、免费、无需备案即可获得独立域名）**
   - 执行 `npm run build:all`，生成 [`deploy/ge-writing-drill-dist.zip`](./deploy/ge-writing-drill-dist.zip)。
   - 登录腾讯云控制台进入 **EdgeOne Pages** → 新建项目 → 选择「上传文件 / Zip」，直接拖入 `ge-writing-drill-dist.zip` 即可获得公开 HTTPS 链接，微信/手机浏览器可直接打开（也可绑定自己的自定义域名）。
2. **阿里云 ESA Pages / 对象存储 OSS / 腾讯云 COS 静态网站**
   - 上传 `dist/` 目录中的全部文件并开启默认首页 `index.html`，大陆三网直连稳定快速。
3. **GitHub Pages（全自动部署，适合绑定个人域名）**
   - 已内置 [`.github/workflows/deploy-pages.yml`](./.github/workflows/deploy-pages.yml)，推送至 GitHub 仓库的 `main` 分支并在 Settings → Pages 开启 `GitHub Actions` 即可自动上线。
4. **零服务器分发方案（微信群 / QQ 群直发）**
   - 直接将 [`standalone/ge-writing-drill.html`](./standalone/ge-writing-drill.html) 发给同学，下载后用浏览器打开即可 100% 离线使用全部刷题与题库功能。
