# 云间小筑 · Cloud Nook

云间小筑是一个用 Astro、TypeScript 和 GSAP 构建的中文个人站点。用 Markdown 或 MDX 写文章、展示作品，读者可以搜索文章，按分类、标签或归档浏览，也可以按类别筛选作品。文章详情提供正文目录和阅读进度，站点支持浅色和深色主题，并遵循系统的减少动画偏好。

文章列表支持搜索标题、摘要、标签和公开正文，并可同时按内容目录筛选。正文索引在静态构建时生成，在首次输入关键词时加载。加密文章可通过公开的标题、摘要或标签搜索。

手机端文章目录默认折叠，选择章节后自动收起。桌面端长目录可独立滚动，当前章节会滚入目录可视区域。

## 技术栈

下表中的版本来自 [依赖锁文件](package-lock.json)。

| 技术                                         | 锁定版本        | 项目用途                                                                           |
| -------------------------------------------- | --------------- | ---------------------------------------------------------------------------------- |
| Astro                                        | `7.4.13`        | 使用 `.astro` 组件和文件路由，构建时生成静态页面与 sitemap。                       |
| TypeScript                                   | `6.0.3`         | 在严格模式下检查组件、内容数据和客户端脚本。                                       |
| Vite                                         | `8.3.8`         | 通过 Astro 处理和打包客户端模块，并读取构建环境变量。                              |
| `@astrojs/mdx`                               | `8.1.6`         | 支持以 MDX 编写文章和作品，并在正文中使用组件。                                    |
| Zod                                          | `4.6.7`         | 通过 `astro/zod` 校验文章和作品的 frontmatter。                                    |
| `@astrojs/markdown-satteri`                  | `0.4.10`        | 处理 Markdown，并在子路径部署时为 Markdown 和 MDX 中的站内链接与图片补上路径前缀。 |
| Shiki                                        | `4.6.0`         | 为正文代码块生成浅色和深色语法高亮。                                               |
| GSAP 与 ScrollTrigger                        | `3.15.1`        | 实现首页入场、滚动渐显等按需加载的动画。                                           |
| `@tsparticles/engine` 与 `@tsparticles/slim` | `4.6.0`（两者） | 使用 Canvas 绘制首页窗景和站点背景粒子。                                           |

- Astro Content Collections 从本地加载 Markdown 和 MDX 内容。Astro ClientRouter 支持站内导航和页面过渡，客户端脚本在 `astro:page-load` 初始化，在 `astro:before-swap` 清理。
- 原生 HTML、CSS 和 SVG 用于页面结构、样式和图标。布局使用 Grid、Flexbox 和媒体查询，主题使用 CSS 自定义属性，样式按 `base → components → responsive` 分层。
- 原生 DOM 事件处理搜索和筛选，`<dialog>` 提供图片预览，`AbortController` 在切页时统一解除监听。
- `requestAnimationFrame` 和 `ResizeObserver` 用于更新阅读进度和目录高亮。`IntersectionObserver` 跟踪首页窗景可见性，`MutationObserver` 监听主题变化并更新粒子效果。
- `matchMedia` 读取系统主题和减少动画偏好。`localStorage` 保存主题选择，`sessionStorage` 保存当前标签页会话的解锁状态。Web Crypto API 用于构建时加密文章正文和目录，以及在浏览器中解密。
- Node.js `>=22.23.4` 和 npm 用于安装依赖、运行项目脚本和构建。`@astrojs/check 0.9.12` 检查类型，Prettier `3.10.1` 和 `prettier-plugin-astro 1.1.2` 检查和格式化代码，`node:test` 运行单元测试和站点验证。

## 快速开始

在仓库根目录使用 Node.js `>=22.23.4` 和 npm 安装锁定的依赖并启动开发服务器。

```sh
npm ci
npm run dev -- --background
```

默认访问 <http://localhost:4321/>。实际端口以启动日志为准。以下命令依次查看服务状态、查看日志和停止服务。

```sh
npm run astro -- dev status
npm run astro -- dev logs
npm run astro -- dev stop
```

## 发布内容

在 `src/content/posts/` 添加文章，在 `src/content/works/` 添加作品。仓库已跟踪这两个目录中的示例文件，修改示例仍会出现在 Git 变更中。新文件默认由 Git 忽略，并会参与本地构建。如果要在远程构建中发布新增内容，请在执行 `npm run build` 或 `docker build` 前，将这些文件同步到构建环境的对应目录。

把封面和正文图片放在 `public/images/`，在 Markdown、MDX 和封面字段中使用 `/images/文件名` 引用。

### 添加文章

将示例保存为 `src/content/posts/hello.md`，默认访问路径为 `/posts/hello/`。保存到 `src/content/posts/notes/hello.md` 时，访问路径为 `/posts/notes/hello/`，文章列表也会出现内容目录筛选。

```markdown
---
title: 第一次建站
description: 记录用 Astro 搭建个人网站的过程
date: 2026-11-25
tags: [Astro, 建站]
category: [前端, Astro]
---

## 搭建过程

在这里编写正文。
```

- `title`、`description`、`date` 和 `tags` 为必填字段。没有标签时填写 `tags: []`。正文的二级和三级标题用于生成目录。
- `category` 可省略。数组按父级到子级表示一条分类路径，已有的单个字符串写法仍可用于一级分类。父分类页会汇总本级及下级文章，分类可以跨内容目录使用。
- 分类 URL 使用可读名称，例如 `/categories/前端/astro/`；英文转为小写，空格和标点转为连字符。同一父级下不同名称产生相同路径时，构建会报错，需调整名称。旧的带哈希分类 URL 不再生成。
- 标签 URL 同样使用可读名称，例如 `/tags/astro/`、`/tags/建站/`，名称转换规则与分类一致。不同标签产生相同路径时构建会报错；旧的带哈希标签 URL 不再生成。
- 添加 `pinned: true` 可在首页、文章列表和标签页置顶。多篇置顶文章按发布日期倒序排列，归档仍按原发布日期排列。

### 添加作品

将示例保存为 `src/content/works/cloud-diary.md`，默认访问路径为 `/works/cloud-diary/`。示例里的八个字段均为必填项，`category` 使用一个字符串，`cover` 指向封面图片。

作品也可以放在多级目录中。例如，`src/content/works/design/ui/cloud-diary.md` 对应 `/works/design/ui/cloud-diary/`。

```markdown
---
title: 云朵日记
description: 一个记录天气和心情的界面设计练习
date: 2026-11-25
tags: [设计, 日记]
category: 界面设计
cover: /images/cloud-diary.svg
color: '#d7e8f4'
label: UI / CONCEPT
---

## 设计过程

在这里介绍作品。
```

文章和作品的字段定义见 [内容配置](src/content.config.ts)。

正文中的普通换行会显示为换行，空行仍用于分段，代码块保持原样。使用 `<details>` 折叠回答时，在 `</summary>` 与回答之间、回答与 `</details>` 之间各留一个空行，使回答按 Markdown 解析。

在 Markdown 或 MDX 中使用 `mermaid` 围栏编写图表。含图表的页面会按需加载 Mermaid，在读者浏览器中生成 SVG；Linux 开发和构建只需 Node.js 与 npm 依赖，无需安装 Chrome、Chromium 或系统字体，也无需设置 `MERMAID_CHROMIUM_PATH`。加密文章在解锁后渲染图表，图表源码随正文一起加密。禁用 JavaScript、模块加载失败或图表语法错误时保留源码。Mermaid 使用已有依赖并打包为本地静态资源，不依赖 CDN；访问含图表的页面时会增加客户端脚本下载与渲染开销。

## 加密文章

在文章的 frontmatter 中加入 `encrypted: true`。需要独立密码时，同时填写 `password`。纯数字密码也要用引号包裹。

```yaml
encrypted: true
password: '替换为这篇文章的独立密码'
```

使用共享密码时，文章只需填写 `encrypted: true`。在仓库根目录的 `.env` 中设置 `POSTS_PASSWORD`。如果还没有 `.env`，可以复制 [环境变量示例](.env.example) 为 `.env`，再替换示例值。缺少加密文章所需的密码时，构建会报错。

将 `encrypted` 改为 `false`（或省略该字段）即可关闭加密，此时忽略 `password`，可以保留原密码方便切换。重新设为 `true` 时会继续使用该密码；启用加密时，已填写的密码不能为空或全为空白。

构建时会加密正文和正文目录，读者在浏览器中输入密码解锁。标题、摘要、日期、分类、标签和页面链接仍会公开，独立的图片和附件也可通过公开 URL 访问。加密文章支持 Markdown 和能渲染成静态 HTML 的 MDX。生产站点需通过 HTTPS 提供访问，含独立密码的源文件应保存在本地或私有仓库。

## 配置与部署

| 修改项                     | 位置                                                                                |
| -------------------------- | ----------------------------------------------------------------------------------- |
| 站点名、作者简介和社交链接 | [站点配置](src/config/site.ts)中的 `profile`                                        |
| 粒子、视差和特效开关       | [站点配置](src/config/site.ts)中的 `effects`                                        |
| 首页和关于页文案           | [首页](src/components/pages/Home.astro)和[关于页](src/components/pages/About.astro) |
| 浅色与深色主题、背景样式   | [全局样式](src/styles/global.css)                                                   |
| 网页背景和默认社交分享图   | [公共布局](src/layouts/Layout.astro)中的 `backgroundPath`                           |

在 [Astro 配置](astro.config.mjs)中设置公开地址 `siteUrl` 和部署路径 `base`。构建时，非空的 `SITE_URL` 优先于 `siteUrl`。设置公开地址后，构建产物包含 canonical 链接、Open Graph 地址和 sitemap 条目。公开地址留空时，站点仍可访问，`sitemap.xml` 只包含配置提示。

部署到域名根目录时保留空的 `base`。部署到 `https://example.com/blog/` 时，将公开地址设为 `https://example.com`、`base` 设为 `/blog`，并把 `dist/` 的内容发布到主机的 `/blog/` 路径。修改公开地址或部署路径后需要重新构建。

### 静态托管

运行 `npm run build`，发布生成的 `dist/`。托管平台需将 `/posts/` 等目录路径映射到对应的 `index.html`，并将 `404.html` 用作错误页。

`public/images/` 中的压缩图片使用不带哈希后缀的文件名，例如 `background.webp` 和 `journal-decoration.webp`。为 `/images/` 下的图片成功响应设置 `Cache-Control: public, no-cache`，使浏览器在使用缓存前验证图片是否更新。使用子路径部署时，在托管平台的匹配路径前加上 `base`，例如 `/blog/images/`。Docker 镜像中的 Nginx 已为根路径部署配置此响应头。

站点默认使用夜间深色主题，访客可通过导航栏切换主题，浏览器会记住选择。

导航栏主题按钮旁的背景开关可关闭或重新显示整页背景图片，浏览器会记住选择，刷新和站内切页后仍然生效。该开关仅控制背景图片，粒子、气泡和首页窗景继续保留。

更新网页背景时，从 [JPEG 源图](src/assets/background.jpg)导出 1500 × 1059、质量 75 的 WebP，保存为 `public/images/background.webp`。网页背景和默认社交分享图共用这张 WebP，源图保存在仓库中。

### 远程目录镜像同步

`npm run sync` 将本地已构建的 `dist/` **内容**同步到 Linux 主机的指定目录，不重新构建，也不会在目标下再创建 `dist/`。它会新增、覆盖文件，并删除远程目录中本地已不存在的文件，目标必须是本站专用目录。

本机需在 `PATH` 中提供 OpenSSH 的 `ssh`、`scp` 和 `tar`；Windows 可启用“OpenSSH 客户端”可选功能，并使用系统自带的 tar。服务器需提供 SSH/SFTP、tar、rsync 及 coreutils 的 `realpath`、`mktemp`。例如 Debian/Ubuntu 可由管理员安装 `openssh-server tar rsync coreutils`。无需新增 npm 依赖。

复制根目录的 `sync.config.json.example` 为 `sync.config.json`，填写自己的配置；实际配置已被 Git 忽略。

```json
{
  "host": "192.0.2.10",
  "port": 22,
  "user": "deploy",
  "remotePath": "/var/www/html/blog",
  "identityFile": "C:/Users/pc/.ssh/id_ed25519"
}
```

`host`、`user`、`remotePath` 必填，`port` 默认 `22`。`identityFile` 可省略，以使用 OpenSSH 默认密钥或 SSH Agent；相对私钥路径以仓库根目录为基准。不要在配置中保存密码或私钥内容。

将本机公钥（如 `id_ed25519.pub`）的完整一行追加到远程登录用户的 `~/.ssh/authorized_keys`，私钥留在本机。远程 `.ssh` 目录权限为 `700`，`authorized_keys` 为 `600`，所有者为登录用户。首次手动 SSH 登录时，核对服务器指纹并记录到本机 `known_hosts`。脚本使用非交互密钥认证并严格检查主机公钥，不自动接受新指纹；有口令的私钥需先加载到 SSH Agent。

远程目标目录需提前创建，并赋予登录用户读取、写入及进入目录的权限。脚本拒绝系统目录、符号链接目标和路径中带符号链接的目录。目标直接包含 `index.html`；例如站点 `base` 为 `/blog`、Nginx 根目录为 `/var/www/html` 时，目标应填 `/var/www/html/blog`。若通过 Docker 提供服务，目标必须是容器实际使用的宿主机挂载目录；不会自动修改镜像或重启容器。

```sh
npm run build
npm run sync -- --dry-run
npm run sync
```

`--dry-run` 仅在本地验证配置、产物和命令可用性，显示来源、目标及镜像删除规则，**不连接服务器**，不检查远程权限，也不会列出远程待删除文件。

正式同步先检查远程环境，再将完整产物打包上传至 `/tmp/` 下的独立临时目录，成功解压后才执行 `rsync -rc --delete-delay`。包含隐藏文件，按内容校验识别变更。失败返回非零退出码并尝试清理本次临时文件；网络中断导致远程清理失败时，请按日志检查 `/tmp/cloud-nook-sync.*`，不要删除其他任务的临时目录。上传完整归档会消耗与产物体积相近的带宽，服务器需有足够空间容纳归档、解压内容及 rsync 更新文件。

完全镜像会删除旧版 `_astro/` 资源和目标目录内的其他额外文件，已经打开旧页面的访客可能遇到旧资源失效。直接镜像不是整站原子发布，rsync 中断时可能留下部分更新；本功能不提供自动回滚。

### Docker

仓库的 [Dockerfile](Dockerfile) 使用 Node.js 构建站点，运行时由 Nginx 提供静态文件。使用 Linux 容器，在仓库根目录运行以下命令，以域名根路径部署。

```sh
docker build --build-arg SITE_URL=https://example.com -t cloud-nook:latest .
docker run -d --name cloud-nook --restart unless-stopped -p 8080:80 cloud-nook:latest
```

将示例域名替换成实际公开地址。本机可访问 <http://localhost:8080/>。站点配置在构建时写入静态产物，更新配置或内容后需重新构建镜像并替换容器。

如果加密文章使用共享密码，通过 BuildKit secret 将仓库根目录下包含 `POSTS_PASSWORD` 的 `.env` 挂载到构建步骤。

```sh
docker build --build-arg SITE_URL=https://example.com --secret id=posts_env,src=.env -t cloud-nook:latest .
```

## 开发验证

| 命令                   | 用途                                                                           |
| ---------------------- | ------------------------------------------------------------------------------ |
| `npm run check`        | 检查 Astro 和 TypeScript                                                       |
| `npm run format:check` | 检查 Prettier 格式                                                             |
| `npm test`             | 测试文章排序、阅读进度、目录锚点、搜索筛选及远程同步（模拟命令，不连接服务器） |
| `npm run test:site`    | 验证无域名、有域名和子路径三种构建场景，检查路由、链接、资源、SEO 和加密产物   |
| `npm run build`        | 生成静态产物到 `dist/`                                                         |
| `npm run preview`      | 本地预览已构建的站点                                                           |

修改界面或交互后，先构建再预览，并在窄屏和系统减少动画模式下检查受影响的操作。开发和提交约定见 [AGENTS.md](AGENTS.md)。
