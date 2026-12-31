# Sweet Lemon Research Lab

一个面向科研、学术研究、论文阅读、项目展示和资料分享的个人实验室主页。项目基于 Next.js App Router、TypeScript、Tailwind CSS 和 MDX，内容通过本地 Markdown / MDX 文件与静态下载文件维护，不依赖数据库。

## 主要功能

- 首页：个人实验室简介、研究方向、代表论文、精选项目、最新动态和最近内容。
- 内容系统：`posts`、`papers`、`projects`、`tutorials` 四类内容，统一使用 frontmatter。
- 文件发布：支持将 PDF、DOCX、PPTX、XLSX、CSV、ZIP、Markdown 源文件等作为独立内容或下载附件。
- 在资料中心按格式、分类、年份、最近阅读或大小查找文件。详情页支持切换文件、专注阅读、全屏、书签、笔记与阅读位置分享。
- 学术 CV：提供 `/cv` 页面展示教育经历、研究方向、项目经历、技能和亮点。
- 文章详情：MDX 渲染、代码高亮、数学公式、目录 TOC、阅读时间、上一篇 / 下一篇、相关文章。
- 下载卡片：MDX 正文可使用 `DownloadCard` 展示 PDF、DOCX、ZIP 等资料。
- 搜索：基于 Fuse.js 的本地静态搜索，自动解析常见 PDF 文本流和 DOCX 正文，也支持同名 `.txt` 旁路文件补充搜索文本。
- SEO：Open Graph、自动生成的页面分享图、RSS、sitemap、robots、manifest。
- 体验增强：响应式布局、深色模式、阅读进度、返回顶部、代码复制、下载资料面板。
- 可配置增强：Umami / Plausible 访问统计。
- 质量保障：内容校验脚本和 GitHub Actions CI。

## 研究专题与阅读

- 从首页进入 [走滑断层研究专题](./app/research/page.tsx)。带有 `本科毕业设计` 标签的文章按 `order` 排列。`/topics#map` 用系列、标签和专题匹配相关内容，选择图谱节点可以更换中心文章。
- `/models#fault` 展示可调整水平错距的几何示意。切回「恢复示例」可查看地层模型。`/tools#dem` 使用球形颗粒及重力相似关系换算单位，默认参数对应归一化笔记。图形和计算均用于学习与核对。
- `/tools#elastic` 提供各向同性线弹性参数与应力单位换算。`/tools#data` 可从 CSV、TSV 选取两列绘图，导出 SVG、Markdown 表格或 JSON，还可预览 LaTeX、逐行对比代码。数据在当前浏览器处理。
- 在 SSH 教程点击「对照」可并排查看标注版和原版 PDF，窄屏自动上下排列。同步翻页按页码对齐，到达较短文档末页时停在末页。也可以切换到简化的 Markdown 预览。
- 代码块的函数目录支持 Python 的 def、class 和常见的 JavaScript function 声明。点击行号再点「行链接」可分享代码位置。链接按块号与行号定位，修改源码后可能变化。搜索 `setPushing` 可检验长代码末尾的定位。
- `/search-data/catalog.json` 提供标题、标签与文件目录。输入正文关键词后按栏目获取分片，未选栏目时读取所有分片。完整的 `/index-data.json` 保留给现有调用方及分片异常时回退使用。
- 书房的「备份与站点」可手动检测两站请求耗时。跨域响应不代表页面可用。页面性能记录默认关闭，开启后在本机保留最近 20 次完整导航的路径和耗时，不收集查询参数。双站阅读数据仍分别保存，可用备份迁移。

## 批量导入与版本恢复

1. 运行 `npm run studio`，选择目标栏目，拖入可信的 Markdown、PDF 或选择文件夹。批量导入忽略 Word 等其他格式，原有单附件入口保留。目录会展平，预检显示目标文件名。请核对同名、正文重复、PDF 字节重复及本机路径等提示。检查无法识别所有敏感信息，请人工核对 PDF、图片和待公开内容。
2. 勾选文件，必要时为 PDF 指定同栏目的关联文章。确认后写入本地。Markdown 文件使用规范化文件名，PDF 文件名额外带 `-pdf`，其 JSON 中的 `slug` 指定文章网址。同名或同批次关联时先导入正文。发生冲突时保留已有文件，逐项报告结果。
3. 导入的文章和 PDF 元数据默认标为草稿，审核后分别将 `draft` 改为 `false`。**公开目录下的 PDF、JSON 和提交至公开仓库的源码可被直接访问，草稿标记不能用于保密。** 原始桌面文件保持不变。
4. 编辑已有文稿后可在「版本历史与回收站」载入旧稿，核对后保存。回收仅移动 Markdown、MDX 源文和与之匹配的导出副本，独立附件与已发布版本不受影响。恢复遇到同名文件时会停止。历史记录位于本机的 `.studio-backups`。
5. 「发布管理」可查看工作区与暂存清单。点击「联网核验双站版本」才会访问两站，检查版本、专题、索引和 PDF 首图并报告耗时。提交与推送仍由终端内的人工确认流程控制。

## 目录结构

```text
.
├── app
│   ├── page.tsx
│   ├── layout.tsx
│   ├── posts
│   ├── papers
│   ├── projects
│   ├── tutorials
│   ├── archive
│   ├── tags
│   ├── categories
│   ├── search
│   ├── cv
│   ├── about
│   ├── rss.xml
│   ├── sitemap.ts
│   └── robots.ts
├── components
├── content
│   ├── posts
│   ├── papers
│   ├── projects
│   ├── tutorials
│   └── templates
├── docs
├── lib
├── public
│   ├── images
│   └── files
│       ├── posts
│       ├── papers
│       ├── projects
│       ├── tutorials
│       └── about
├── scripts
│   ├── export-content-downloads.mjs
│   ├── generate-og-images.mjs
│   └── validate-content.mjs
├── site.config.ts
├── next.config.mjs
├── vercel.json
└── package.json
```

## 本地运行

项目使用 Next.js 16、React 19 和 Node.js 24。开发和构建前会自动导出源文件、分享图及本地 PDF.js 阅读器资源。

```bash
npm ci
npm run dev
```

打开：

```text
http://localhost:3000
```

本地完整检查按以下顺序执行。类型检查会先生成路由类型，ESLint 需要单独运行，构建完成后会自动校验页面和下载链接。

```bash
npm run prepare:static
npm run validate:content
npm run typecheck
npm run lint
npm run build
```

## 新增 Markdown / MDX 内容

在对应目录中新建 `.md` 或 `.mdx` 文件即可。文件名会成为 URL slug。

```text
content/posts/my-note.mdx -> /posts/my-note
content/papers/my-paper.mdx -> /papers/my-paper
content/projects/my-project.mdx -> /projects/my-project
content/tutorials/my-tutorial.mdx -> /tutorials/my-tutorial
```

可以从模板复制：

```text
content/templates/post-template.mdx
content/templates/paper-template.mdx
content/templates/project-template.mdx
content/templates/tutorial-template.mdx
content/templates/paper-deep-reading-template.mdx
content/templates/project-report-template.mdx
content/templates/software-tutorial-template.mdx
```

`draft: true` 的内容不会在生产环境展示。

可以使用 `language` 标注内容语言，列表页和搜索页会自动提供语言筛选；不写时系统会根据正文粗略推断：

```yaml
language: "zh"
# 或
language: "en"
```

## 发布 PDF / DOCX / 下载文件

除了 Markdown / MDX，网站也支持把 PDF、DOC、DOCX、PPT、PPTX、XLS、XLSX、CSV、ZIP、RAR、7Z、TXT、BibTeX、TeX 等静态文件发布为内容或附件。

独立内容放置目录：

```text
public/files/posts      -> /posts/<file-name>
public/files/papers     -> /papers/<file-name>
public/files/projects   -> /projects/<file-name>
public/files/tutorials  -> /tutorials/<file-name>
```

例如放入：

```text
public/files/tutorials/python-env-guide.pdf
public/files/tutorials/python-env-guide.docx
```

网站会自动生成：

```text
/tutorials/python-env-guide
```

同一栏目中具有相同 slug 的文件合并到一个详情页。读者可以在文档阅读窗口切换文件，下载面板保留所有原件。单独的附件可放在 `public/files/tutorials/attachments/` 等子目录，通过正文的 `attachments` 指定站内路径，避免它们成为独立条目。`primary: true` 优先展示指定附件，`version` 用于标注版本。课程可用相同的 `series` 和数字 `order` 组织章节。论文可用 `paperTitle` 区分原论文题名与笔记标题，用 `abstract` 提供摘要，导出引用后请核对元数据。

### 阅读格式和速度

- 开发与构建前会自动执行 `scripts/prepare-reader.mjs`，将 PDF 预渲染为首图、分页 WebP、缩略图和文字层。浏览器从 HTML 直接加载首图，后续按可见区域加载。高清原件模式按需加载本站 PDF.js。横置扫描件可在同名 JSON 设置 `"pdfRotation": 90`、`180` 或 `270`。原文件内容保持不变。
- DOCX 提供简化的纸张与流式预览。复杂公式、分页、页眉页脚和字体请核对原件。DOC、PPT、PPTX、XLS 及压缩包可下载，如需在线阅读请另放同名 PDF。
- `content` 内的 Markdown / MDX 保留站内排版、数学公式和组件。独立 MD 附件转成经过清理的 HTML，单独的 MDX 附件以源码展示。TXT、Python、C/C++、MATLAB、GMT、TeX、BibTeX、YAML 等按文本展示。图片支持缩放和旋转。CSV 和 XLSX 每表最多预览 2000 行、100 列。文本和 Office 文件超过 12 MiB 或转换失败时保留下载。
- 选中阅读窗口后，可用 F 全屏、Esc 退出、B 打开笔记、/ 查找、? 查看快捷键。浏览器限制原生全屏时会铺满页面。阅读进度、书签、笔记和按需识别的中英文文字保存在本浏览器。主站、镜像站和不同设备各自独立。资料中心清除阅读进度时保留书签和笔记。手写、公式识别误差可能较大。
- `public/reader-assets/` 和 `.reader-cache/` 为自动生成目录，无需提交。首次构建耗时较长，后续按文件指纹复用。修改资料后请重新启动开发服务或重新构建。主站设置 `STATIC_EXPORT=true`，镜像设置 `GITHUB_PAGES=true` 和 `NEXT_PUBLIC_BASE_PATH=/Personal-Website`。两种构建均执行 `validate:build`。


如果要补充标题、摘要、标签和分类，可以添加同名 JSON 元数据文件：

```text
public/files/tutorials/python-env-guide.json
```

示例：

```json
{
  "title": "Python 科研环境配置讲义",
  "description": "一份可下载的 PDF / DOCX 教程。",
  "date": "2026-04-25",
  "tags": ["Python", "开发环境"],
  "categories": ["工具教程"],
  "draft": false
}
```

全站搜索优先定位到 PDF 的可提取文本页和文章章节。独立于预览索引，原有正文提取器默认处理 1 MB 以内的 PDF / DOCX，最多提取约 120000 个字符。扫描件可以另附同名 `.txt` 补充关键词。此类命中只跳转到文章，不推断页码。

```text
public/files/tutorials/python-env-guide.pdf
public/files/tutorials/python-env-guide.txt
```

`.txt` 会进入搜索索引，但不会作为单独下载条目展示。Markdown / MDX 正文在构建前也会自动复制到 `public/files/<collection>`，因此文章和教程默认可以下载源文件。自动解析上限可通过 Vercel 环境变量 `CONTENT_EXTRACT_MAX_BYTES` 和 `CONTENT_EXTRACT_MAX_CHARS` 调整。

给已有 Markdown / MDX 内容添加下载附件，可以在 frontmatter 中使用 `downloads` 或 `attachments`：

```yaml
downloads:
  - label: "PDF 版本"
    href: "/files/posts/article.pdf"
    type: "PDF"
    size: "1.2 MB"
  - label: "Word 版本"
    href: "/files/posts/article.docx"
    type: "DOCX"
```

正文中也可以使用 MDX 下载卡片：

```mdx
<DownloadCard
  href="/files/tutorials/python-env-guide.pdf"
  label="下载 PDF 讲义"
  type="PDF"
  size="1.2 MB"
  description="适合离线阅读和打印的版本。"
/>
```

维护建议：文件名使用英文小写和连字符，例如 `research-report-2026.pdf`，避免中文路径和空格导致部署或分享链接不稳定。

搜索优先匹配原文，支持用空格组合标题和正文关键词。当前 5 份 PDF 使用同名 `.txt` 补充检索，包含整理过的关键词、正文或 OCR 片段，手写笔记只提供主题词。替换 PDF 后也请更新索引文本。放入 `public` 的文件可通过网址直接访问，请勿放入私密资料。

## 内容校验

`npm run build` 结束时自动执行 `npm run validate:build`，根据站点地图检查生成的页面、应用清单链接、下载文件和 PDF 阅读器。

静态镜像还会检查站内导航需要的文件。在 Windows 上，构建脚本会为 Next.js 16 导出的嵌套文件补齐浏览器请求的点分文件名。请使用 `npm run build` 运行完整流程。单独复查静态镜像时，请保留构建时的 `GITHUB_PAGES` 和 `NEXT_PUBLIC_BASE_PATH` 环境变量。

运行：

```bash
npm run validate:content
```

校验内容包括：

- Markdown / MDX frontmatter 是否能解析。
- `title`、`description`、`tags`、`categories`、`draft` 等字段类型是否合理。
- `downloads` / `attachments` 中的本地文件是否真实存在。
- `public/files` 下的同名 JSON 元数据是否能正确解析。
- 关键配置文件是否带 UTF-8 BOM。
- 构建前是否可以生成 Markdown / MDX 源文件下载和 Open Graph 分享图。

## 站点配置

主要配置文件：

```text
site.config.ts
```

可以修改：

- 站点名称、简介、URL。
- 作者姓名、身份、头像、邮箱、GitHub、学校主页、Google Scholar、ORCID。
- 首页研究方向、最新动态和学术 CV 内容。
- Umami / Plausible 统计配置。

## 访问统计

评论系统已经从当前项目中移除，网站保持静态、轻量和维护简单。访问统计默认不启用；如果需要，可以在 `site.config.ts` 中填写 Umami 或 Plausible 配置。

启用 Umami 或 Plausible：

```ts
analytics: {
  umamiWebsiteId: "...",
  umamiScriptUrl: "https://cloud.umami.is/script.js",
  plausibleDomain: "example.com"
}
```

## 部署到 Vercel

Vercel 主站使用 Next.js 静态导出，保留原有的无扩展名网址。仓库中的 `vercel.json` 设置了以下构建参数。本地常规的 `npm run build` 和 `npm start` 仍使用 Next.js 服务器。

1. 将代码推送到 GitHub。
2. 在 Vercel 导入仓库。
3. Framework Preset 使用 `Other`。
4. Build Command 使用 `STATIC_EXPORT=true npm run build`。
5. Install Command 使用 `npm ci --include=dev`。
6. Output Directory 使用 `out`。
7. 添加环境变量：

```text
NEXT_PUBLIC_SITE_URL=https://personal-website-sweetlemon.vercel.app
```

部署完成后检查：

```text
/
/posts
/papers
/projects
/tutorials
/search
/cv
/rss.xml
/sitemap.xml
/robots.txt
```

## GitHub Pages 镜像部署

项目保留 Vercel 作为主站，同时提供 GitHub Pages 静态镜像工作流：

```text
.github/workflows/deploy-github-pages.yml
```

镜像地址：

```text
https://mei-q.github.io/Personal-Website/
```

首次启用步骤：

1. 打开 GitHub 仓库。
2. 进入 `Settings -> Pages`。
3. 在 `Build and deployment` 中，将 `Source` 选择为 `GitHub Actions`。
4. 推送 `main` 分支后，GitHub Actions 会自动运行 `Deploy GitHub Pages Mirror`。
5. 部署成功后访问 `https://mei-q.github.io/Personal-Website/`。

GitHub Pages 构建时会启用静态导出，并设置：

```text
GITHUB_PAGES=true
NEXT_PUBLIC_BASE_PATH=/Personal-Website
NEXT_PUBLIC_SITE_URL=https://mei-q.github.io/Personal-Website
```

## GitHub Actions CI

项目包含基础 CI：

```text
.github/workflows/ci.yml
```

每次推送到 `main` 或创建 Pull Request 时，会自动运行：

```bash
npm run validate:content
npm run typecheck
npm run lint
npm run build
```

## 长期升级路线

长期规划见：

```text
docs/ROADMAP.md
```

真正的网页端上传和后台编辑需要登录、权限、后端接口和文件存储。当前项目保持静态优先，已为 Decap CMS / TinaCMS、Vercel Blob / S3 / Cloudflare R2、GitHub OAuth 和全文索引服务预留了内容结构与文档说明。

## 常用命令

```bash
npm run dev
npm run validate:content
npm run typecheck
npm run lint
npm run build
```

提交并推送内容更新：

```bash
git add .
git commit -m "Update content"
git push origin main
```

> 历史遗留说明：早期版本曾把 Git 数据放在 `gitdata-test/` 目录，并通过
> `git --git-dir=gitdata-test --work-tree=.` 操作。项目迁移目录后该仓库已失效
> （其 `core.worktree` 仍指向旧的 `D:/Sweet_Lemon/Desktop/4.25个人网站`）。
> 当前唯一有效的仓库是项目根目录下的 `.git`，请直接使用上面的标准命令。
> `gitdata-test/` 目录可以安全删除。

## 主要依赖

- `next-mdx-remote`：在 App Router 中渲染本地 MDX 内容。
- `gray-matter`：解析 Markdown / MDX frontmatter。
- `remark-gfm`：支持表格、任务列表等 GitHub Flavored Markdown。
- `remark-math` 和 `rehype-katex`：支持 LaTeX / KaTeX 数学公式。
- `rehype-pretty-code` 和 `shiki`：代码块语法高亮。
- `rehype-slug` 和 `rehype-autolink-headings`：标题锚点和 TOC。
- `fuse.js`：本地搜索。
- `next-themes`：深色 / 浅色模式。
- `lucide-react`：图标。

## 科研工具、阅读与维护

### 浏览与离线

- 使用 Ctrl / ⌘ + K 打开快捷搜索。支持汉字、标题和标签拼音、拼音首字母、`type:pdf` 和 `tag:GIS`。搜索记录只在本机保存。全站索引在搜索时加载。扫描件的 OCR 结果可以手动校对后加入当前浏览器的搜索。
- 在文档「阅读设置」里收藏、离线保存当前预览或切换站点并携带进度。离线保存要求 HTTPS 或 localhost 生产构建。首次需联网，保存完成后可从首页继续阅读。高清原件、OCR 模型、外链、未保存的附件和按需导出组件仍可能需要网络。浏览器支持时可从菜单安装到桌面。
- 在「书签与笔记」面板选取文字、设定颜色或在 PDF 上框选和手写。框选和笔不再使用时，点击同一工具即可退出。导出批注 PDF 会合成图像副本，不包含原 PDF 的可搜索文字层，文字笔记另存 Markdown。较大的文件需要更多内存。文本批注按摘录查找，重复内容可能匹配到第一处。替换同一路径的文档后请核对页码和区域。重命名文件前请先备份。
- `/study` 书房可导出与合并 JSON 阅读备份。主站和镜像的存储独立。离线文件、搜索历史和校对结果不随备份迁移。请只导入可信备份。在文献库可本地解析 BibTeX 和导出 RIS。只有点击 DOI 查询才把该 DOI 发送给 Crossref。站点响应检测由访客手动发起，仅反映该次请求耗时。
- `/topics` 按主题浏览。`/resources` 可按需批量打包 ZIP，SHA-256 对应构建时的原文件字节。`/cv` 支持打印和英文 Markdown 简历。

### 地学与三维

`/tools` 计算 WGS 84 经纬度与 UTM，绘制右手法则走向下的下半球等角投影。坐标输入需使用正确带号、半球与基准。视倾角用剖面方位角与走向的夹角计算。仅用于教学和初步检查，正式作业请按项目要求复核。[PROJ 参考算例](https://proj.org/en/stable/apps/gie.html)和[亚利桑那州立大学剖面讲义](https://www.public.asu.edu/~arrows/FIELDI/FieldGeologyICrossSectionsHelp.pdf)用于核验计算。矿物及年代速查可对照 [USGS](https://pubs.usgs.gov/gip/gemstones/mineral.html) 与 [ICS](https://stratigraphy.org/chart)。

`/models` 需要 WebGL 2，默认地层为合成示意。支持 OBJ 几何、内嵌资源的 GLB / glTF、XYZ 点表。CSV 或 XLSX 首表请用 `X,Y,Z` 或 `孔号,X,Y,Z` 四列，同一孔按输入顺序连线。X 为东，Y 为北，Z 为高程。避免混用基准和单位。输入上限 50 MiB、20 万行、500 个孔组。视图归一化，剖切只改变显示，不生成实体断面数据。

### 本地写作与发布

1. 使用 Node.js 24 和 `npm ci`。运行 `npm run studio`，打开 [本地工作台](http://127.0.0.1:4390/)。仅监听本机回环地址，编辑器不随静态网站上线。Ctrl+C 关闭。
2. 从列表打开既有资料或选择栏目新建 Markdown。新文章默认草稿，检查完再把 `draft` 改为 `false`。上传附件会直接写入 `public/files` 并生成同名 JSON，请勿放入私密文件。编辑旧文件会在 `.studio-backups` 留存备份。修改 `profile.json` 更新首页介绍。请用 `npm run dev` 再核对实际 MDX、数学公式和排版。
3. 主站构建前设置 `STATIC_EXPORT=true`，镜像另用项目工作流中的三个环境变量。在对应环境执行 `npm run build` 和 `npm run test:site`。本机 Windows 测试默认使用 Chrome，Linux 先运行 `npx playwright install --with-deps chromium`。测试监听 4472 与 4390 端口，测试前先退出工作台。编辑器测试只写临时目录。
4. 如需发布，核对 `git status` 后用 `git add` 明确选择文件。`npm run release` 仅在交互终端运行，检查分支、远程地址、暂存区、类型、规范和生产构建。确认 `COMMIT` 创建本地提交。再次确认 `PUBLISH` 才会推送该提交并触发自动发布。请勿在未审核时输入确认词。若已提交但未推送，可核对后按原有手动 Git 流程发布。
5. 在静态部署完成后运行 `npm run verify:release`，比对两站构建版本并检查搜索索引与首图。GitHub Pages 工作流也会在部署完成后执行核对。Vercel 应提供 `VERCEL_GIT_COMMIT_SHA` 或可读的 Git 元数据。镜像使用主站规范网址，迁移域名时同步调整 `NEXT_PUBLIC_CANONICAL_URL` 和 `lib/stations.ts`。
