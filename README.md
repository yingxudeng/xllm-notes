# xLLM Notes

围绕 xLLM 推理框架的**特性设计报告、PR 评审与底层算子/运行时沉淀**。全站为纯静态 HTML，共享一份零依赖样式与交互底座（`assets/theme.css` + `assets/article.js`），支持 GitHub Pages 直接发布、按需交互演示、打印导出 PDF，以及一键打包单文件离线发人阅读。

## 目录结构

```
xllm-notes/
├── index.html                     # 首页：关键词筛选 + 专题阅读路径 + 条目卡片
├── 404.html                       # 暖白风格自定义 404 页
├── feed.xml                       # Atom RSS 订阅源（由 scripts/gen_feed.py 生成）
├── sitemap.xml                    # 搜索引擎 Sitemap（由 scripts/gen_feed.py 生成）
├── robots.txt                     # 爬虫与 Sitemap 指引
├── README.md                      # 本文件
├── assets/
│   ├── favicon.svg                # 站点 SVG 图标
│   ├── theme.css                  # 全站暖白书卷风样式（浅/深色切换、代码高亮、⌘K 检索弹窗、术语气泡、打印排版）
│   ├── article.js                 # 零依赖交互底座（⌘K 全文检索、阅读时长、语法高亮、右侧目录、# 锚点复制、代码复制、Tab、灯箱）
│   └── search-index.js            # 离线全文检索索引（由 scripts/gen_search_index.py 生成，file:// 下零 CORS 报错）
├── scripts/
│   ├── check_site.py              # 全站质量/脱敏/断链/JS/RSS/Sitemap/索引自动化审计（同步接入 GitHub Actions CI）
│   ├── gen_feed.py                # 从 index.html 自动生成 feed.xml 与 sitemap.xml
│   ├── gen_search_index.py        # 从全站正文提取章节与摘要生成 assets/search-index.js
│   └── pack_standalone.py         # 将任意单篇打包成 100% 自包含单文件 HTML
├── .github/workflows/
│   └── ci.yml                     # 每次 push / PR 自动执行 scripts/check_site.py 门禁
├── _template/
│   ├── report.html                # 新文章起手模板
│   └── STYLE_GUIDE.md             # 排版、组件与脱敏规范（给人与 AI 共用）
├── reports/                       # 一次性快照：特性设计、PR 评审
│   └── <slug>/index.html
├── notes/                         # 持续沉淀：原理、硬件踩坑、方法论
│   └── <slug>/index.html
└── tools/                         # 离线工程工具与一页排障速查卡
    └── <slug>/index.html
```

顶层保持浅：以后要扩只加**平级**目录（如 `benchmarks/`、`adr/`），不往深里套。
`_template/`、`assets/`、`scripts/` 不作为内容条目。

## 命名约定（全站小写 kebab-case）

| 分区 | slug 规则 | 例 |
|------|-----------|-----|
| `reports/` | `<特性>-pr<编号>`，无 PR 就 `<特性>` | `qwen35-linear-prefix-cache-pr1839` |
| `notes/` | `<主题>`，**不加**日期前缀 | `ascend-910a3-kernel-pitfalls` |
| `tools/` | `<工具名>`，简洁名词短语 | `roofline-memory-calc` |

- 每个条目是「一个目录 + `index.html`」，URL 干净不带 `.html`（`/notes/<slug>/`）。
- 条目要配图片/附件时，直接丢进它自己的目录，不污染别人。
- 目录名即 URL，**改名会断链**——排序交给首页，不靠目录名。

## 新增一篇文章

```bash
slug=my-topic
mkdir -p notes/$slug
cp _template/report.html notes/$slug/index.html
# 编辑标题、面包屑、正文与本页交互演示（组件用法见 _template/STYLE_GUIDE.md）
```

然后在 `index.html` 对应分区补一张 card 并更新顶部计数，最后跑一遍生成器与全站审计即可：

```bash
python3 scripts/gen_feed.py && python3 scripts/gen_search_index.py && python3 scripts/check_site.py
```

## 打包单文件（离线发给别人）

平时整个仓库放在一起双击 `index.html` 就能正常加载 `assets/`；如果需要把**单独一篇** HTML 发给别人离线打开：

```bash
python3 scripts/pack_standalone.py notes/ascend-910a3-kernel-pitfalls/index.html
```

## 本地预览

```bash
cd xllm-notes
python3 -m http.server 8000
# 浏览器打开 http://localhost:8000/
```

## 发布到 GitHub Pages

仓库 Settings → Pages → Source 选 **Deploy from a branch**，Branch 选 `main` / `(root)`，保存即可。访问地址：

```
https://<你的用户名>.github.io/xllm-notes/
https://<你的用户名>.github.io/xllm-notes/notes/<slug>/
```
