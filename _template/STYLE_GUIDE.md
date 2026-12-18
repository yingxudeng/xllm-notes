# xLLM Notes 样式与写作规范（给人和 AI 共用）

新写或修改本仓库文章时，遵循下面 5 条规则，保证全站风格一致、可离线阅读、交互实用不花哨。

## 1. 公共底座（不要再手写整套基础 CSS）

所有位于 `notes/<slug>/index.html` 和 `reports/<slug>/index.html` 的文章：
- `<head>` 中引入 `<link rel="stylesheet" href="../../assets/theme.css">`
- `</body>` 前引入 `<script defer src="../../assets/article.js"></script>`
- 若页面有专属交互演示，把**仅限本页的局部样式**写在 `<style>`，并**全部使用 CSS 变量**（`--bg`, `--surface`, `--surface-alt`, `--ink`, `--muted`, `--line`, `--accent`, `--terra`, `--ok`, `--danger`），确保浅色/深色模式同时清晰可读。
- **禁止引入外网 CDN 脚本或字体**，确保仓库离线双击、内网环境或打包单文件后 100% 正常渲染。

## 2. 页面骨架

```html
<body>
  <div class="topbar">
    <div class="topbar-inner">
      <span class="brand"><a href="../../">xLLM Notes</a></span>
      <span class="crumb">/ notes / &lt;slug&gt;</span>
    </div>
  </div>
  <div class="page">
    <header>
      <div class="eyebrow">分类 · 主题</div>
      <h1>主标题</h1>
      <p class="subtitle">一两句摘要。</p>
      <div class="meta"><span class="tag accent">Note</span><span class="tag">YYYY-MM-DD</span></div>
    </header>
    <nav class="toc" aria-label="目录">
      <a href="#sec1">1. 章节名</a>
    </nav>
    <main>
      <section id="sec1"><h2>1. 章节名</h2>...</section>
    </main>
  </div>
  <script defer src="../../assets/article.js"></script>
</body>
```

桌面宽屏（`>= 1140px`）会自动排版为「左侧 800px 主栏（正文 720px）+ 右侧 216px 吸顶目录（滚动自动高亮）」；窄屏自动折回单栏。

## 3. 开箱即用的通用组件（由 `assets/article.js` 驱动）

| 组件 | HTML 写法 | 自动能力 |
|---|---|---|
| 代码块复制 | 普通 `<pre><code>...</code></pre>` | 自动在右上角注入「复制」按钮（`pre.mermaid` 或 `data-no-copy="true"` 跳过） |
| 对照标签页 | `.tabs > .tab-bar > .tab-btn[data-tab]` + `.tab-panel[data-panel]` | 点击与方向键切换，打印 PDF 时自动全部展开 |
| 表格标签筛选 | `.filter-bar[data-filter-target="table-id"]` + `.filter-pill[data-filter]` + `<tr data-tags="a,b">` | 实时过滤表格行并更新计数 `.filter-count` |
| 交互演示容器 | `.demo-box > .demo-head + .demo-stage + .demo-caption` | 统一卡片边框、标题徽章、按钮样式，参考 `notes/ascend-910a3-kernel-pitfalls/index.html` |
| 图表放大 | `figure.svg-diagram > svg.zoomable` | 点击弹出居中灯箱，`Esc` 或点击背景关闭 |
| 章节直达锚点 | 任意 `section[id] > h2` 或 `h2/h3[id]` | 悬停自动浮出 `#` 按钮，点击复制带 `#id` 的直达链接 |
| 行内术语气泡 | `<span class="term" data-tip="简短解释">术语</span>` | 悬停/聚焦/点击弹出轻量解释气泡，不打断主线阅读 |
| 文末系列导航 | `.series-nav > .series-nav-title + .series-grid > a.series-link` | 串联前置/后续/关联报告，形成完整阅读路径 |

## 4. 交互与写作原则

- **交互服务于理解**：只给状态机、并发同步、内存/缓存容量账、多方案对照加交互，不做装饰性动效。
- **工程师口吻**：先给现象、实测数字、根因和适用边界；不使用营销词或空泛拔高。
- **公开仓库脱敏**：发到本公开仓库前，务必检查并去除内网 IP、内部域名/平台名、内部业务代号、个人绝对路径。

## 5. 导出离线单文件与更新 RSS

- **打包单文件**（单独发给同事离线双击打开）：`python3 scripts/pack_standalone.py notes/<slug>/index.html`
- **更新 RSS 订阅源**（新增卡片到 `index.html` 后执行）：`python3 scripts/gen_feed.py`（自动重写根目录 `feed.xml`）
