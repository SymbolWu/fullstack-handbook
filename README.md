# 从前端到全栈：软件工程知识小书

面向已有 React、JavaScript 或 TypeScript 经验的工程师。首页是知识地图，可沿请求链、数据库与并发、Linux 与容器等路线阅读，也能通过中英文术语或正文搜索跳转。

## 本地运行

需要 Node.js 22.18+ 和 npm。首次安装需要访问 npm 注册表。

```bash
npm ci
npm run start
```

开发站点默认在 [http://127.0.0.1:3000](http://127.0.0.1:3000) 提供页面。全文索引随生产构建生成，验证搜索时请预览构建产物。

```bash
npm run check:content
npm run typecheck
npm test
npm run build
npm run serve -- --port 4173
```

在 [http://127.0.0.1:4173](http://127.0.0.1:4173) 预览。另开终端运行 `npm run test:site` 可对所有课程、站内链接和图示，以及搜索、阅读进度和三个实验做浏览器检查。测试使用已安装的 Chrome，可用 `CHROME_PATH` 指定 Chrome 或 Chromium 可执行文件，`HANDBOOK_TEST_URL` 指定预览站点。

搜索索引、Mermaid 和实验都随网站静态发布。进度保留在当前浏览器的 localStorage。运行时只需静态服务器。

## 发布

### GitHub Pages

在线阅读：[从前端到全栈：软件工程知识小书](https://symbolwu.github.io/fullstack-handbook/)。

在 [仓库的 Pages 设置](https://github.com/SymbolWu/fullstack-handbook/settings/pages) 中，将发布来源设为 **GitHub Actions**。推送到 `main` 后，[Pages 工作流](./.github/workflows/pages.yml) 会安装依赖、检查课程和实验、构建并发布静态站点。工作流从 Pages 读取站点域名和路径，也可在 Actions 页面手动运行。

### 其他静态托管

将 `build/` 整体交给静态托管。站点根目录用默认的 `SITE_BASE_URL=/`。发布到子路径时，例如 `/handbook/`，用对应的 HTTPS 源和带首尾斜线的路径重新构建。

```bash
SITE_URL=https://docs.example.com SITE_BASE_URL=/handbook/ npm run build
```

托管端应能将 `/handbook/concurrency/idempotency/` 一类路径解析到对应的 `index.html`。生产预览执行结束后在终端按 Ctrl+C。

## 增补课程

1. 查 [课程地图](./CURRICULUM.md) 和 [协作约定](./AGENTS.md)，按稳定编号在 `docs/篇章目录/` 新建文件。普通课程使用 Markdown，仅 React 实验使用 MDX。
2. 填写中文 `title`、`description`、英文 `slug`、`sidebar_position` 和包含英文术语的 `tags`。用 `course` 填写带引号的编号，`difficulty` 用「入门」或「进阶」，`minutes` 用正整数，`prerequisites` 用课程编号数组。可参考 [幂等课程](./docs/05-concurrency/idempotency.mdx)。正文通过相对文档链接串起已发布的知识。
3. 知识地图、术语索引、课程页元数据和侧栏统一读取课程大纲和 frontmatter。发布后保留编号和 URL。课程状态表运行 `npm run check:content -- --write` 生成，并复核内容相关链接与后续计划。
4. 提交前运行上面的检查命令。有新实验时为纯状态模型覆盖边界，再用生产站点从页面入口验证。

独立专题可以为现有文档实例添加独立 sidebar。若需要分开导航或发布，在 Docusaurus 加第二个 docs 实例，分配独立插件 ID 和路径，并把该路径纳入本地搜索配置。当前 AI 专题只出现在知识地图的未来规划。

## 项目资料

- [项目简报](./PROJECT_BRIEF.md)
- [完整课程地图](./CURRICULUM.md)
- [课程完成状态](./CONTENT_STATUS.md)
- [原始教学示例稿](./examples/idempotency.mdx)
