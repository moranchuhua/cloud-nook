# 云间小筑 · Cloud Nook

云间小筑是一个基于 Astro、TypeScript 和 GSAP 的中文个人网站，用于记录日常、分享文章和展示作品。文章和作品使用 Markdown 或 MDX 编写，构建后可部署到静态托管平台或 Nginx。

![云间小筑首页预览](pic/image.png)

## 站点功能

- 文章默认按发布日期倒序排列，置顶文章优先显示；可按标题、摘要和标签搜索，也可按内容目录筛选。
- 文章详情提供目录、阅读进度和相邻文章导航。作品可按类别筛选，详情页也提供正文目录。
- 站点使用背景图和 Canvas 粒子效果。主题首次访问时跟随系统，手动切换后保存选择。视觉效果会随设备和系统的减少动画偏好调整。

## 本地开发

使用 Node.js `>=22.23.4` 和 npm。在仓库根目录运行以下命令。

```sh
npm ci
npm run dev -- --background
```

默认访问 `http://localhost:4321/`，实际端口以启动日志为准。后台服务可通过以下命令管理。

```sh
npm run astro -- dev status
npm run astro -- dev logs
npm run astro -- dev stop
```

| 命令                   | 用途                                                                |
| ---------------------- | ------------------------------------------------------------------- |
| `npm run build`        | 生成静态站点至 `dist/`                                              |
| `npm run preview`      | 在本地预览构建后的站点                                              |
| `npm run check`        | 检查 Astro 和 TypeScript                                            |
| `npm run format:check` | 检查 Prettier 格式                                                  |
| `npm run format`       | 用 Prettier 格式化项目文件                                          |
| `npm test`             | 测试阅读进度、目录锚点以及搜索和筛选逻辑                            |
| `npm run test:site`    | 分别构建有域名和无域名的站点，检查页面、资源、链接、锚点和 SEO 输出 |

修改页面或交互后，可用 `npm run build` 和 `npm run preview` 检查相关流程，并在窄屏和减少动画模式下复查。

## 内容维护

### 添加文章

在 `src/content/posts/` 新建 `.md` 或 `.mdx` 文件。`hello.md` 对应 `/posts/hello/`，`notes/hello.md` 对应 `/posts/notes/hello/`。添加子目录中的文章后，文章列表会显示目录筛选。

```markdown
---
title: 一次建站记录
description: 记录用 Astro 搭建个人网站的过程
date: 2026-11-25
category: [前端, Astro, 内容集合]
tags: [Astro, 开发]
---

## 搭建过程

在这里编写正文。
```

`title`、`description`、`date` 和 `tags` 为必填字段。没有标签时可写 `tags: []`。正文的二级和三级标题用于生成目录。

`category` 为可选字段。按从父级到子级的顺序填写一条分类路径，例如 `category: [前端, Astro, 内容集合]`。旧写法 `category: 前端` 与 `[前端]` 等价，已有文章可逐篇迁移。每级名称须为非空字符串，省略字段即可保留未分类状态。

父分类页显示直属子分类，并汇总本级和所有下级的文章。同一门课程的教程可填写相同的分类路径，文章可以分布在不同目录。省略分类的文章仍可在文章列表、标签和归档中浏览。

`pinned` 为可选字段，默认 `false`。写入 `pinned: true` 后，文章会长期置顶在首页、文章列表和标签页的最前面；`date` 仍是原发布日期，归档页也按该日期排列。多篇置顶文章按发布日期倒序。

```yaml
pinned: true
```

### 给文章设置密码

在文章 frontmatter 加入 `encrypted: true`。需要在文章里直接指定密码时，再加入带引号的 `password`，纯数字密码也要加引号。

```yaml
encrypted: true
password: '替换为这篇文章的独立密码'
```

使用共享密码时，只在文章里写 `encrypted: true`。新检出的仓库可以复制 `.env.example` 为 `.env`，默认共享密码是 `666666`。发布时可通过 `.env.production` 或 CI Secrets 设置自己的 `POSTS_PASSWORD`。如果文章填写了 `password`，必须同时设置 `encrypted: true`，否则构建会报错。

运行 `npm run build` 并发布 `dist/`。缺少加密文章需要的密码时，构建会报错。生产站点通过 HTTPS 提供访问，读者输入密码后即可阅读正文和目录。标题、摘要、标签、日期和链接仍公开。

解锁状态保存在当前标签页的会话里，刷新后仍有效。共用密码的文章可以一次解锁，独立密码按文章记住。打开普通新标签页或访问重新构建后的页面时，需要再次输入密码。

加密文章支持 Markdown 和可渲染成静态 HTML 的 MDX。正文中引用的独立图片和附件仍可通过其公开 URL 访问。原始文章请保存在本地或私有仓库，因为源文件里的 `password` 是明文。已经发布过的明文或旧密文可能仍留在读者的副本中。

### 添加作品

在 `src/content/works/` 下新建文件，例如 `my-project.md` 对应 `/works/my-project/`。保留文章示例中的四个通用字段，并在文件顶部的元数据区增加以下字段。

```yaml
category: 界面设计
cover: /images/cloud-diary.svg
color: '#d7e8f4'
label: UI / CONCEPT
```

图片放在 `public/images/`，在正文和元数据中使用 `/images/文件名` 引用。仓库包含已跟踪的示例内容。`src/content/` 已加入 `.gitignore`，新增内容会参与本地构建。远程构建时，请确保发布环境也能读取要发布的内容文件。

## 站点配置

| 修改项                     | 文件                                                                    |
| -------------------------- | ----------------------------------------------------------------------- |
| 站点名、作者简介和社交链接 | `src/config/site.ts` 中的 `profile`                                     |
| 粒子数量、视差和特效开关   | `src/config/site.ts` 中的 `effects`                                     |
| 首页和关于页文案           | `src/components/pages/Home.astro` 和 `src/components/pages/About.astro` |
| 昼夜主题颜色和站点背景     | `src/styles/global.css`                                                 |
| 分享图                     | `src/layouts/Layout.astro` 中的 `og:image`                              |

在 `astro.config.mjs` 顶部设置公开站点地址和部署子路径。

```js
const siteUrl = 'https://example.com';
const base = '';
```

构建时，非空的 `SITE_URL` 环境变量优先于 `siteUrl`，也可在本地的 `.env` 或 `.env.production` 中设置。配置地址后，构建会生成规范链接、Open Graph 地址和完整的 `/sitemap.xml`。地址留空时，页面仍可访问，sitemap 只保留配置提示。修改公开地址或部署子路径后需要重新构建。

## 部署

### 静态托管

使用 `npm run build` 构建，发布 `dist/`。托管平台需要支持将 `/posts/` 等目录路径映射到目录下的 `index.html`，并使用 `404.html` 作为错误页面。项目默认部署在域名根目录。部署到 `/blog/` 时，把 Astro 的 `base` 设置为 `/blog`，再将 `dist/` 的内容发布到站点根目录下的 `blog/`。

### Docker

在 Linux 容器模式下，从仓库根目录构建并启动。

```sh
docker build -t cloud-nook:latest .
docker run -d --name cloud-nook --restart unless-stopped -p 8080:80 cloud-nook:latest
```

打开 `http://localhost:8080/`。镜像使用 Node.js 24 构建静态文件，由 Nginx 提供访问。可用 `docker logs --tail 100 cloud-nook` 查看日志，用 `docker inspect --format '{{.State.Health.Status}}' cloud-nook` 查看健康状态。

构建容器镜像时，可在 `astro.config.mjs` 设置域名，或通过构建参数传入。容器启动时的环境变量无法修改已生成的 HTML。

如果站点有加密文章，用 BuildKit 在构建时挂载密码文件。该文件只在构建步骤中可读。

```sh
docker build --secret id=posts_env,src=.env.production -t cloud-nook .
```

```sh
docker build --build-arg SITE_URL=https://example.com -t cloud-nook:latest .
```

更新代码或内容后，重新构建镜像并用新镜像替换现有容器。

## 代码目录

| 路径                                    | 用途                         |
| --------------------------------------- | ---------------------------- |
| `src/pages/`                            | 页面路由和 sitemap           |
| `src/components/`、`src/layouts/`       | 页面实现、共享组件和站点布局 |
| `src/content/`、`src/content.config.ts` | 文章和作品内容及字段校验     |
| `src/config/`、`src/utils/`             | 站点设置和内容工具           |
| `src/scripts/`、`src/styles/`           | 客户端交互和 CSS             |
| `public/`                               | 按原路径发布的静态资源       |
| `scripts/`、`docker/`                   | 测试脚本和 Nginx 配置        |

客户端交互由 `src/scripts/app.ts` 在 `astro:page-load` 初始化，在 `astro:before-swap` 清理。新增交互时沿用 `PageContext` 管理监听器和异步任务。样式按页面和组件拆分，层级顺序由 `src/styles/layers.css` 管理。更多开发和提交约定见 [AGENTS.md](AGENTS.md)。
