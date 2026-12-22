<h1 align="center">Portal</h1>
<p align="center"><strong>Cloud Neutral Toolkit 的开放云控制面板 | Open Cloud Control Panel for Ops / Infra / AI</strong></p>

<p align="center">
  <a href="https://console.svc.plus"><img src="https://img.shields.io/badge/Console-console.svc.plus-0B5C7A?style=for-the-badge" alt="Console" /></a>
  <a href="LICENSE"><img src="https://img.shields.io/badge/License-Apache--2.0-2F855A?style=for-the-badge" alt="Apache-2.0" /></a>
  <img src="https://img.shields.io/badge/Next.js-App%20Router-000000?style=for-the-badge&logo=nextdotjs&logoColor=white" alt="Next.js" />
  <img src="https://img.shields.io/badge/Node.js-%E2%89%A518.17%20%3C25-339933?style=for-the-badge&logo=nodedotjs&logoColor=white" alt="Node.js" />
</p>

<p align="center">
  <strong>🇨🇳 简体中文</strong> ｜ <a href="README_EN.md">🌐 English Version</a>
</p>

---

## 🇨🇳 项目概览

Portal 是一个 Next.js 前端，把官网、文档、账户与控制台、AI Workspace 放在同一套源码里；
面向 Ops / Infra / AI，强调技术自由与可迁移性。

Portal 只负责 UI、交互、路由与服务端代理：账户、会话与订阅数据由 Accounts 提供，
模型与工具由 XWorkmate Bridge 提供，网站文案与文档由内容服务提供，运行时配置由 GitOps 下发。

[console.svc.plus](https://console.svc.plus) 是 Portal 主站，提供平台入口与管理功能。[xconnect.svc.plus](https://xconnect.svc.plus) 是 XConnect 服务专用站，提供产品介绍、客户端下载、用户中心和订阅。

### 工程准则

- **边界清晰**：同一份源码按 boundary 构建成独立 worker，跨界跳转由守卫脚本拦截。
- **不存机密**：Stripe Secret Key、Webhook Secret 等不进入 Portal；服务端令牌只从环境变量读取。
- **内容外置**：网站文案、产品文档与博客不再新增到 Portal，权威来源是 [`ai-workspace-services/knowledge`](https://github.com/ai-workspace-services/knowledge)。
- **可追溯发布**：镜像由 CI 构建，目标主机只拉取镜像；版本信息经 `/api/ping` 与 `validate` 对齐。

---

## 🏛️ 架构与生产部署

生产环境由 VPS 上的 Traefik 接入，GitOps 声明镜像版本、域名和流量规则，由 Flux 部署。

| 入口 | 当前生产路径 |
|---|---|
| [Portal 主站](https://console.svc.plus) | Traefik 将登录、控制台与 API 请求送到自托管 `web-saas-console`。已配置的公开内容路径由 Fluxgate 优先分流到 Cloudflare Pages 或 Worker，并按路由配置回退到 VPS 服务。 |
| [XConnect 服务专用站](https://xconnect.svc.plus) | VPS Traefik 将 `/` 内部改写为 `/products/xconnect`，并将 `/panel`、`/panel/subscription` 和同源请求送到自托管 `web-saas-console`。 |

XConnect 独立实例正在交付。Helm Chart `xconnect-console` 已发布，独立实例将通过现有 Accounts、Billing 和内容服务 API 工作，数据库仍由原后端访问。生产切换先验证 VPS 独立实例，再为公开首页及静态资源启用 Fluxgate 到 Pages / Worker 的分流。登录和订阅继续从 VPS 提供。

Portal 还支持按 public、content、auth、console、workspace 五个边界构建独立 Worker，由 frontend-router 按路径分发。边界路由来自 GitOps 的 EdgeRoutingConfig，仓库内的 `config/cloudflare-boundaries.json` 用于本地验证。跨边界跳转使用 `BoundaryLink`，并由 `yarn check:boundary-links` 检查。

## 🧭 主要入口

| 路径 | 内容 |
|---|---|
| `/` | 首页：对话到交付的主视觉，可由 CDN 资源覆盖文案与图片 |
| `/products/*` | XWorkmate、AI Workspace、Cloud Hub、XConnect、开放平台等产品页 |
| `/prices` | 套餐与价格，套餐目录来自 Accounts |
| `/docs`、`/blogs` | 文档与博客，内容由内容服务提供 |
| `/services` | 服务导航页 |
| `/panel/*` | 控制台：账户、团队、订阅、AI Aggregator、Cloud Hub |
| `/panel/connector` | 连接器中心：GitHub、Google Drive/Sheets、OpenClaw Gateway、Vault 与自定义 MCP 的配置与探测 |
| `/ai-workspace` | AI Workspace，见下节 |
| `/xworkmate` | 独立的 XWorkmate 在线工作区，与 `/ai-workspace` 共用同一个外壳 |
| `/cloud_iac/[provider]` | 云 IaC 目录 |

## 🤖 AI Workspace

`/ai-workspace` 是 XWorkmate App 首页的 Web 版本：一个外壳、一个边栏，页面只渲染自己的内容区。

- **边栏**：应用标识与收起按钮、任务搜索、工作台 / 新对话 / Bot 团队、任务分组
  （Gateway、云端会话、置顶任务、共享工程）、底部齿轮菜单。收起后，展开按钮出现在各页面顶部工具栏。
- **对话**：顶部工具栏有对话工作流、渲染、Bridge 连接状态和右侧制品面板开关；
  Bridge 不可达时显示「先连接 Bridge」。
- **输入框**：附件、内置插件，以及 6 档角色
  `Chat ⟶ Worker ⟶ Engineer ⟶ Architect ⟷ Researcher ⟶ Specialist`。
  - **Chat** 直连 Bridge，立即得到回答。
  - **其余角色**交给 DS Bot 团队执行：「立即执行」等待结果并回到当前对话，
    「交给 Bot 团队」立即返回，任务在后台运行，可在会话或 Bot 团队页跟进。
  - 访客只能使用 Chat；Bot 角色在确认账号身份后才可选。
- **Bot 团队**（`/ai-workspace/bot-team`）：派发后台任务，查看账号下的任务会话。
- **任务中枢**（`/ai-workspace/tasks`）：跨 Agent 的任务与共享记忆视图。

请求流向：Chat 经登录后的 `/api/xworkmate/bridge` 到 Bridge（须登录；访客试用已下线）；
Bot 团队任务经 `/api/ai-workspace/sessions/*` 到 Accounts 的任务会话 API，
消息携带 `routing: {roleMode: "auto", role}`，事件按序号折叠成每次运行的状态。
角色名与 XWorkmate App 一致，改动时两端需同步。

## 🚀 快速开始

```bash
corepack enable          # 仓库使用 Yarn 4（packageManager 字段）
yarn install --immutable
cp .env.example .env     # 按需填写，见下节
yarn dev                 # 默认 http://localhost:3000
```

要求 Node.js `>=18.17 <25`（`.nvmrc` 为 20）。
`yarn dev` 会先运行 `scripts/Dev-MCP-Server.sh`（启动带远程调试端口的 Chrome，路径为 macOS 的 Google Chrome，并预热 `chrome-devtools-mcp`），再执行 `next dev --turbo`；
没有 macOS Chrome 的环境直接运行 `yarn next dev --turbo`。`/docs`、`/blogs` 的内容由内容服务提供。

仓库提供 `scripts/setup.sh` 作为初始化脚本（只复制 `.env.example`，不写入密钥），运行前请先阅读内容。
生产部署应使用已审核的 tag / commit 和 CI 产出的镜像，不要在目标主机上构建。

## 🔧 环境变量

只列常用项，完整清单和默认值见 [`.env.example`](.env.example) 与
[`docs/getting-started/installation.md`](https://github.com/ai-workspace-services/knowledge/blob/main/docs/01-console/zh/getting-started/installation.md)。
带 `NEXT_PUBLIC_` 前缀的变量会打进浏览器端，只能放公开值。

| 变量 | 用途 |
|---|---|
| `ACCOUNT_SERVICE_URL` | Accounts 服务地址：登录、会话、订阅、任务会话 |
| `BRIDGE_SERVER_URL` | XWorkmate Bridge 服务根地址，服务端代理使用 |
| `BRIDGE_AUTH_TOKEN` | Bridge bearer token，仅服务端 |
| `AI_WORKSPACE_AUTH_TOKEN` | 任务会话代理的服务端回退令牌，仅服务端；请求没有账号会话时使用 |
| `DOCS_SERVICE_URL` | 文档与博客内容服务 |
| `NEXT_PUBLIC_HOME_HERO_*` | 首页主视觉的内容 JSON、图片根地址与版本号，见 [首页资源](https://github.com/ai-workspace-services/knowledge/blob/main/docs/01-console/integrations/homepage-hero-assets.md) |
| `NEXT_PUBLIC_STRIPE_PRICE_*` | 公开的 Stripe `price_...` 标识 |

Stripe Secret Key 与 Webhook Secret 不进入 Portal：Portal 只把用户选中的套餐提交给 Accounts，
联调见 [Stripe 配置](https://github.com/ai-workspace-services/knowledge/blob/main/docs/01-console/integrations/stripe-billing.md)。

## 📦 构建与部署

| 目标 | 命令 |
|---|---|
| Node 服务 | `yarn build` → `yarn start` |
| 静态仪表盘 | `yarn build:static-dashboard` |
| Cloudflare Workers（单体） | `yarn build:workers` |
| 按 boundary 构建 | `yarn build:ssr:public`、`build:ssr:content`、`build:ssr:auth`、`build:ssr:console`、`build:ssr:workspace` |

镜像由 GitHub Actions 构建并推送，目标主机只拉取镜像，不在本机构建。
`Dockerfile`（all-in-one）、`Dockerfile.frontend-server`、`Dockerfile.static-dashboard` 分别对应三种运行形态，
单节点编排见 [`deploy/single-node`](deploy/single-node)。
发布链路和 `/api/ping` 的版本信息遵循 [`skills/release-traceability`](skills/release-traceability/SKILL.md)。

## ✅ 开发与验证

```bash
yarn typecheck
yarn test                       # Vitest 单元测试
yarn test:e2e                   # Playwright
yarn check:boundary-links       # 跨 boundary 软导航守卫
yarn check:type-scale           # 字号阶梯守卫，规范见 skills/ui-typography
./node_modules/.bin/eslint . --no-eslintrc --config .eslintrc.json --resolve-plugins-relative-to .
```

改动 UI 文字请遵守字号阶梯，不要新增任意值字号。

技术栈：Next.js（App Router）、TypeScript、Tailwind CSS、Radix UI、Zustand、Contentlayer。

## 📚 文档导航

| 文档 | 内容 |
|---|---|
| [docs/README.md](https://github.com/ai-workspace-services/knowledge/blob/main/docs/01-console/zh/README.md) | 文档总入口，含中英文规范页 |
| [架构概览](https://github.com/ai-workspace-services/knowledge/blob/main/docs/01-console/zh/architecture/overview.md) | 组件、设计决策与路线图 |
| [安装与配置](https://github.com/ai-workspace-services/knowledge/blob/main/docs/01-console/zh/getting-started/installation.md) | 环境变量与本地联调 |
| [部署指南](https://github.com/ai-workspace-services/knowledge/blob/main/docs/01-console/zh/usage/deployment.md) | 单节点部署与交付模型 |
| [OIDC 登录](https://github.com/ai-workspace-services/knowledge/blob/main/docs/01-console/zh/integrations/oidc-auth.md) | 身份认证集成 |
| [Stripe 配置](https://github.com/ai-workspace-services/knowledge/blob/main/docs/01-console/integrations/stripe-billing.md) | 计费联调 |
| [Cloudflare Web Analytics](https://github.com/ai-workspace-services/knowledge/blob/main/docs/01-console/zh/integrations/cloudflare-web-analytics.md) | 访问统计 |
| [Vault 与 GitHub Actions](https://github.com/ai-workspace-services/knowledge/blob/main/docs/01-console/zh/operations/vault-github-actions.md) | CI 无密钥取密与角色约束，含 403 排障 |
| [发布流程](https://github.com/ai-workspace-services/knowledge/blob/main/docs/01-console/zh/governance/release-process.md) | 版本与发布记录 |

网站文案、产品文档与技术博客的权威来源是 [`ai-workspace-services/knowledge`](https://github.com/ai-workspace-services/knowledge)，Portal 不再新增静态文案；
运行时配置由 `ai-workspace-infra/gitops` 管理。
本项目使用 [Apache-2.0](LICENSE) 许可证。

---

<p align="center">
  <strong>开放 · 可迁移 · 可观测 · AI 驱动</strong><br/>
  <sub>Open · Portable · Observable · AI-Powered</sub>
</p>

## License

[![License: MITNC-1.0](https://img.shields.io/badge/License-MITNC--1.0-red.svg)](https://github.com/the-shop/mitnc/blob/main/LICENSE)

- **Primary License**: [Apache-2.0](LICENSE)
- **Supplemental Addendum**: [NO CLAUDE License (`MITNC-1.0`)](LICENSE-MITNC-1.0) (upstream reference: <https://github.com/the-shop/mitnc>)
- **SPDX Expression**: `Apache-2.0 AND LicenseRef-MITNC-1.0`

The supplemental `MITNC-1.0` addendum applies to Shipyard original works and modifications only. It is a source-available addendum (not OSI-approved open source); existing upstream and third-party license notices remain intact.
