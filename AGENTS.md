# Repository Guidelines

云间小筑是使用 Astro、TypeScript 和 GSAP 构建的中文静态站点。按下列规则逐项核查本次改动涉及的范围。

## 技术栈与依赖

- Astro 保持静态构建，`npm run build` 的输出目录为 `dist/`。
- 使用 Node.js `>=22.23.4`，在仓库根目录运行 `npm ci` 安装锁定的依赖。
- 实现前检查现有组件、工具函数和依赖，优先复用。新增运行时依赖时，说明其必要性、适用范围和对客户端产物体积的影响，并随 `package.json` 一并提交 `package-lock.json`。

## TypeScript 与代码结构

- 保持 TypeScript 严格模式。将外部输入和解析结果作为 `unknown` 处理，经校验或类型守卫收窄后再使用。禁止用 `any`、`@ts-ignore` 或未经校验的类型断言绕过检查。
- 路由和 sitemap 端点放在 `src/pages/`，页面实现放在 `src/components/pages/`，共享组件和布局分别放在 `src/components/` 和 `src/layouts/`。客户端交互放在 `src/scripts/`，样式放在 `src/styles/`。跨页面逻辑复用现有共享实现。
- 组件用 PascalCase（如 `PostRow.astro`），多词脚本和样式文件用 kebab-case（如 `reading-position.ts`），函数用 camelCase。
- 使用仓库的 Prettier 配置和 Astro 插件，遵循两空格缩进、单引号和 LF 换行。

## 客户端交互与样式

- 新增页面交互统一接入 `src/scripts/app.ts`，在 `astro:page-load` 初始化，在 `astro:before-swap` 清理。
- 使用 `PageContext.on()` 注册页面事件监听器，将观察器等资源的释放函数加入 `PageContext.cleanups`。异步操作更新页面前检查 `PageContext.signal.aborted`，已取消时跳过更新。
- 动画遵守 `prefers-reduced-motion`。样式放在对应页面或组件的样式文件中，沿用 `base → components → responsive` 层级。

## 路由、内容与部署

- 组件中的站内根相对 URL 使用 `sitePath()`。内容详情路径由 `contentPath()` 生成，在组件中将结果传给 `sitePath()`。Markdown 和 MDX 中的根相对链接沿用构建期处理。
- 文章放在 `src/content/posts/`，作品放在 `src/content/works/`，均支持 Markdown 和 MDX。按 `src/content.config.ts` 填写 frontmatter，字段变更须兼容已有内容。新增内容默认由 Git 忽略。
- 静态图片放在 `public/images/`，对应 URL 路径为 `/images/文件名`，在组件中按本节规则生成 URL。README 截图放在 `pic/`，容器内的静态文件服务由 `docker/nginx.conf` 配置。
- 修改加密功能时，检查生成的公开产物，确认其中没有加密内容的明文正文、明文目录或密码。

## 开发与验证

| 命令                          | 用途                                                                         |
| ----------------------------- | ---------------------------------------------------------------------------- |
| `npm run dev -- --background` | 在后台启动开发服务器                                                         |
| `npm run astro -- dev status` | 查看开发服务器状态                                                           |
| `npm run astro -- dev logs`   | 查看开发服务器日志                                                           |
| `npm run astro -- dev stop`   | 停止开发服务器                                                               |
| `npm run check`               | 检查 Astro 和 TypeScript                                                     |
| `npm run format:check`        | 检查格式                                                                     |
| `npm run format`              | 格式化仓库文件                                                               |
| `npm run build`               | 生成 `dist/`                                                                 |
| `npm run preview`             | 预览构建后的静态产物                                                         |
| `npm test`                    | 检查阅读进度、目录锚点和筛选通知                                             |
| `npm run test:site`           | 分别构建有域名和无域名的版本，检查路由、资源、链接、canonical 标签和 sitemap |

- 新增测试使用 Node.js 内置的 `node:test` 和 `node:assert/strict`，放在 `scripts/*.test.mjs`，用描述行为的名称命名测试。项目未设定覆盖率阈值。
- 修改界面或交互后，用生产预览验证相关操作，并检查窄屏和减少动画模式下的表现。

## 提交与拉取请求

- 提交前用 `git diff --cached --name-status` 核对暂存文件，用 `git diff --cached` 核对暂存内容，排除本地环境文件、构建产物和未授权发布的内容。
- 提交信息沿用 `feat:`、`fix:`、`refactor:` 或 `chore:` 前缀，后接简短中文摘要，例如 `fix: 修复文章目录高亮`。
- 在拉取请求中说明改动原因、影响范围和已执行的验证。有相关议题时附链接，涉及界面变化时附截图。
