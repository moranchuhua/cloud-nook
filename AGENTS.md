# Repository Guidelines

## 项目结构

- 云间小筑是使用 Astro、TypeScript 和 GSAP 构建的中文静态站点。路由和 sitemap 端点位于 `src/pages/`，页面实现位于 `src/components/pages/`，共享组件和布局分别位于 `src/components/` 和 `src/layouts/`。
- 客户端交互位于 `src/scripts/`，样式位于 `src/styles/`。静态图片放在 `public/images/`，通过 `/images/文件名` 引用。`pic/` 存放 README 截图，`docker/nginx.conf` 配置容器内的静态文件服务。
- 文章和作品分别放在 `src/content/posts/` 和 `src/content/works/`，支持 Markdown 和 MDX。按 `src/content.config.ts` 填写 frontmatter。新增内容默认由 Git 忽略，提交前核对暂存范围。

## 开发与构建

- 使用 Node.js `>=22.23.4`，在仓库根目录运行 `npm ci` 安装锁定的依赖。
- 用 `npm run dev -- --background` 启动开发服务器。用 `npm run astro -- dev status`、`npm run astro -- dev logs` 和 `npm run astro -- dev stop` 查看状态、查看日志和停止服务。
- `npm run check` 检查 Astro 和 TypeScript。`npm run build` 生成 `dist/`，随后用 `npm run preview` 预览静态产物。

## 代码风格与命名

- 使用严格模式 TypeScript。现有组件采用 PascalCase（如 `PostRow.astro`），多词脚本和样式文件采用 kebab-case（如 `reading-position.ts`），函数采用 camelCase。
- 使用项目配置的 Prettier 和 Astro 插件，遵循两空格缩进、单引号和 LF 换行。用 `npm run format:check` 检查格式，用 `npm run format` 格式化。
- 将样式放在对应页面或组件的样式文件中，沿用 `base → components → responsive` 层级。新增交互沿用 `src/scripts/app.ts` 的页面生命周期，在 `astro:page-load` 初始化，在 `astro:before-swap` 清理，并尊重系统的减少动画设置。

## 测试

- 使用 Node.js 内置的 `node:test` 和 `node:assert/strict`，在 `scripts/*.test.mjs` 中用描述行为的名称编写测试。项目未设定覆盖率阈值。
- `npm test` 检查阅读进度、目录锚点和筛选通知。`npm run test:site` 分别构建有域名和无域名的版本，检查路由、资源、链接、canonical 标签和 sitemap。
- 修改界面或交互后，用生产预览检查相关操作，并验证窄屏和减少动画模式。

## 提交与拉取请求

- 沿用 Git 历史中的 `feat:`、`fix:`、`refactor:` 和 `chore:` 前缀，后接简短中文摘要，例如 `fix: 修复文章目录高亮`。
- 在拉取请求中说明改动原因、影响范围和已执行的验证。有关联的议题时附上链接，涉及界面变化时附上截图。
