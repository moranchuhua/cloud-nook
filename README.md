# 云间小筑 · Cloud Nook

在云间，安放代码、创作与日常。项目包名与 Docker 镜像名为 `cloud-nook`。

基于 Astro、TypeScript 和 GSAP 的中文个人网站，包含首页、文章、作品与关于页面。内容使用 Markdown / MDX 管理，构建时生成静态 HTML，由静态托管服务或 Nginx 提供访问。

项目包含明暗主题、文章搜索、作品分类、文章目录与阅读进度，以及 SVG 场景和 Canvas 粒子效果。仓库中的个人资料、文章和作品为示例内容，发布前可按需替换。

![页面](pic/image.png)

## 技术栈

| 技术                   | 用途                       |
| ---------------------- | -------------------------- |
| Astro 7                | 静态生成、路由与内容集合   |
| TypeScript             | 配置、内容工具与客户端交互 |
| Markdown / MDX         | 文章与作品正文             |
| Zod                    | 内容 frontmatter 校验      |
| GSAP / Canvas / SVG    | 动画、粒子与场景表现       |
| Astro Check / Prettier | 类型检查与代码格式         |
| Docker / Nginx         | 镜像构建与静态文件服务     |

依赖版本以 `package.json` 和 `package-lock.json` 为准，使用 `npm ci` 安装。

## 本地开发

环境要求：Node.js `>=22.23.4`、npm。Docker 构建阶段使用 Node.js 24，本地也可使用满足版本要求的 Node.js 24。

在项目根目录执行：

```sh
npm ci
npm run dev -- --background
```

默认地址为 `http://localhost:4321/`，实际端口以启动日志为准。项目约定以后台模式启动开发服务器：

```sh
npm run astro -- dev status
npm run astro -- dev logs
npm run astro -- dev stop
```

生产构建与本地预览：

```sh
npm run build
npm run preview
```

构建产物输出到 `dist/`。预览命令用于本地检查，生产环境直接托管该目录。

## 常用命令

| 命令                          | 说明                             |
| ----------------------------- | -------------------------------- |
| `npm run dev -- --background` | 启动后台开发服务器               |
| `npm run check`               | 检查 Astro 与 TypeScript         |
| `npm run format:check`        | 检查代码格式                     |
| `npm run format`              | 格式化项目文件                   |
| `npm run build`               | 生成静态站点                     |
| `npm run preview`             | 预览构建产物                     |
| `npm test`                    | 检查阅读进度与目录定位           |
| `npm run test:site`           | 构建并检查两种域名配置的静态产物 |

## 目录结构

```text
.
├── src/
│   ├── pages/                # 页面路由及 sitemap 端点
│   ├── components/
│   │   └── pages/            # 页面实现
│   ├── layouts/             # 页面布局、导航及 SEO 标签
│   ├── content/
│   │   ├── posts/           # 文章
│   │   └── works/           # 作品
│   ├── content.config.ts    # 内容集合与字段校验
│   ├── config/site.ts       # 个人资料与特效参数
│   ├── scripts/             # 客户端交互与生命周期管理
│   ├── styles/              # 全局样式与场景主题
│   └── utils/               # 内容排序、日期格式等工具
├── public/                  # 按原路径发布的静态资源
├── scripts/site.test.mjs    # 静态产物检查
├── docker/nginx.conf        # 容器中的静态服务配置
├── astro.config.mjs         # Astro 构建配置
├── site.config.mjs          # 公开站点域名配置
├── Dockerfile               # Node.js 构建 + Nginx 运行
└── .dockerignore            # Docker 构建上下文排除项
```

## 站点配置

### 个人资料与页面内容

| 修改目标                                 | 文件                                |
| ---------------------------------------- | ----------------------------------- |
| 昵称、站点名、简介、头像、兴趣与社交链接 | `src/config/site.ts` 中的 `profile` |
| 首页内容                                 | `src/components/pages/Home.astro`   |
| 建站缘由、站点内容与首页窗景             | `src/components/pages/About.astro`  |
| 颜色与明暗主题                           | `src/styles/global.css`             |
| 场景主题样式                             | `src/styles/scene-themes.css`       |
| 粒子数量、视差、倾斜及特效开关           | `src/config/site.ts` 中的 `effects` |

社交链接格式为 `{ label, url }`，默认数组为空。图片放入 `public/images/` 后，可通过 `/images/文件名` 引用。

### 域名与 SEO

推荐在根目录的 `site.config.mjs` 中填写公开访问域名：

```js
export const siteUrl = 'https://example.com';
```

配置在构建时生效，用于生成以下信息：

- `canonical`：当前页面的规范地址。
- Open Graph：分享信息中的页面和图片完整地址。
- `/sitemap.xml`：供搜索引擎发现页面的地址清单。

默认值为空字符串。留空时，页面仍可访问，sitemap 仅包含配置提示。

也支持使用 `SITE_URL` 环境变量，或本地 `.env` / `.env.production` 文件中的同名变量。非空的 `SITE_URL` 优先于 `site.config.mjs`。读取逻辑位于 `astro.config.mjs`，通过 Vite 的 `loadEnv('production', '.', '')` 加载。

域名和内容都写入静态构建产物，修改后需要重新构建和部署。默认部署位置为域名根目录；若改为子目录部署，需要同时配置 Astro `base` 并调整现有根路径链接。

## 内容维护

### 添加文章

在 `src/content/posts/` 中创建 `.md` 或 `.mdx` 文件。例如 `hello.md` 对应 `/posts/hello/`：

```markdown
---
title: 文章标题
description: 文章摘要
date: 2026-11-25
tags: [开发, 随笔]
---

## 正文标题

在这里编写内容。
```

通用 frontmatter 字段：

| 字段          | 类型       | 说明                        |
| ------------- | ---------- | --------------------------- |
| `title`       | 字符串     | 必填，页面标题              |
| `description` | 字符串     | 必填，摘要和页面描述        |
| `date`        | 日期       | 必填，推荐使用 `YYYY-MM-DD` |
| `tags`        | 字符串数组 | 必填，可使用空数组          |

文章列表按日期倒序显示，详情页提供相邻文章链接。正文的二、三级标题用于生成目录。列表搜索范围为标题、摘要和标签，不包含正文。

### 添加作品

在 `src/content/works/` 中创建内容文件，在通用字段之外增加以下必填字段：

```yaml
category: 界面设计
cover: /images/my-cover.svg
color: '#d7e8f4'
label: UI / CONCEPT
```

例如 `example.md` 对应 `/works/example/`。作品分类从内容数据生成，详情页正文可直接描述背景、过程与成果。

## 客户端开发约定

客户端入口为 `src/scripts/app.ts`，交互按主题、筛选、阅读辅助、角色对话、鼠标效果、粒子与动画拆分为模块。

样式按所属组件和页面拆分，由对应 `.astro` 文件引入。`src/styles/global.css` 仅保留主题变量、基础样式与全站无障碍规则；`layout.css` 负责导航和页脚，`shared.css` 保存按钮、标签及通用布局，`article.css` 与 `prose.css` 由文章和作品详情共用。首页场景的结构和主题分别位于 `scene.css`、`scene-themes.css`，其他页面与卡片有各自的样式文件。

所有样式通过 `layers.css` 固定 `base → components → responsive` 的优先级。新增样式应放入所属文件，并将对应断点与主题规则放在一起。当前使用普通 CSS 导入以保留选择器优先级，以及 Markdown 正文、内联 SVG 和脚本状态类的匹配方式；调整选择器时需同时检查这些内容。

项目在 `astro:page-load` 初始化交互，在 `astro:before-swap` 清理监听器、动画、观察器和计时器。新增交互应沿用 `app.ts` 中的 `PageContext`、`AbortController` 与清理回调，类型定义和相关工具位于 `src/scripts/lifecycle.ts`，避免切页后重复绑定。

减少动画偏好或桌面交互断点变化时，仅重新初始化视觉特效。异步任务需要检查所属上下文的 `signal.aborted`，防止过期任务操作当前页面。GSAP 仅在允许动画且页面存在动画目标时加载。搜索与筛选在可见结果变化时发送 `cloud:layout-change`，动画模块在同一帧内合并布局刷新。

阅读辅助通过每帧采样正文与标题位置更新进度和目录，并观察尺寸变化。长文按正文滚动距离计算进度，短文全部进入视口即完成；目录高亮选择越过阅读线的最后一个二、三级标题。日期和作品年份统一使用 UTC，避免构建机器时区影响展示。

主题优先使用已保存的用户选择，首次访问跟随系统。移动端和减少动画偏好下会降低或关闭部分视觉效果，修改动画时需保留这些行为。

## 验证

提交前按需执行：

```sh
npm run check
npm run format:check
npm test
npm run test:site
```

`npm test` 覆盖短文与长文进度、目录锚点匹配，以及搜索和分类筛选的布局通知。

站点测试分别在未配置域名和域名为 `https://example.com` 的情况下构建，产物位于 `.astro/site-no-site/` 和 `.astro/site-with-site/`。测试检查中文页面、站内链接、资源、锚点，以及两种配置下的 canonical 和 sitemap。

修改界面或交互后，建议通过生产预览检查页面导航、文章搜索、作品筛选、主题切换、目录与阅读进度，并覆盖手机宽度和减少动画偏好。自动化产物检查不能替代浏览器交互验证。

## Docker 部署

需要 Docker，并使用 Linux 容器模式。先按需修改 `site.config.mjs`，随后在项目根目录执行：

```sh
docker build -t cloud-nook:latest .
docker run -d --name cloud-nook --restart unless-stopped -p 8080:80 cloud-nook:latest
```

访问 `http://localhost:8080/`。

镜像分为两个阶段：Node.js 24 使用锁文件安装依赖并执行 `npm run build`；Nginx 仅接收 `dist/` 和服务配置，监听容器内的 80 端口。容器包含首页 HTTP 健康检查，HTTPS 可在宿主机反向代理或托管平台配置。

`.dockerignore` 排除本地依赖、构建产物、Git 数据及 `.env*`。Docker 部署推荐直接使用 `site.config.mjs`；如需在 CI 中覆盖域名，可传入构建参数：

```sh
docker build --build-arg SITE_URL=https://example.com -t cloud-nook:latest .
```

运行时传入 `docker run -e SITE_URL=...` 无法修改已生成页面中的地址。

查看运行状态：

```sh
docker logs --tail 100 cloud-nook
docker inspect --format '{{.State.Health.Status}}' cloud-nook
```

更新代码、文章或域名后，重新构建并替换容器。以下操作会在替换期间短暂停止服务：

```sh
docker build -t cloud-nook:latest .
docker stop cloud-nook
docker rm cloud-nook
docker run -d --name cloud-nook --restart unless-stopped -p 8080:80 cloud-nook:latest
```

Nginx 配置位于 `docker/nginx.conf`，包含目录式路由、自定义 404、gzip，以及 `/_astro/` 下指纹资源的长期缓存。

## 其他静态托管方式

在托管平台设置构建命令 `npm run build`、发布目录 `dist`，并在构建前完成域名配置。托管服务需要支持目录下的 `index.html` 和自定义 404 页面。

Open Graph 分享图当前使用 SVG。若目标社交平台需要 PNG 或 JPEG，可添加对应图片并修改 `src/layouts/Layout.astro` 中的 `og:image`。

## 开发参考

- [Astro 路由](https://docs.astro.build/en/guides/routing/)
- [Astro 组件](https://docs.astro.build/en/basics/astro-components/)
- [内容集合](https://docs.astro.build/en/guides/content-collections/)
- [样式](https://docs.astro.build/en/guides/styling/)
- [Docker 部署](https://docs.astro.build/en/recipes/docker/)
