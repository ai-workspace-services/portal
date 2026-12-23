import { type ProductConfig } from "./registry";

const xconnect: ProductConfig = {
  slug: "xconnect",
  name: "XConnect",
  title: "XConnect — AI Workspace Connector",
  title_en: "XConnect — AI Workspace Connector",
  tagline_zh: "面向 AI 工作空间的连接器，支持 AI 加速与实时协作。",
  tagline_en:
    "The connector for AI workspaces, with AI acceleration and real-time collaboration.",
  ogImage: "https://xworktech.com/assets/og/xconnect.png",
  repoUrl: "https://github.com/shipyard-products",
  docsQuickstart: "https://github.com/shipyard-products/xconnect-app#readme",
  docsApi: "https://github.com/shipyard-kit/knowledge/tree/main/docs/reference/xconnect-docs",
  docsIssues: "https://github.com/shipyard-products/xconnect-app/issues",
  blogUrl: "https://xworktech.com/blogs",
  videosUrl: "https://xworktech.com/docs",
  downloadUrl: "https://github.com/shipyard-products/xconnect-app/releases",
  editions: {
    selfhost: [
      {
        label: "GitHub 仓库",
        href: "https://github.com/shipyard-products",
        external: true,
      },
      {
        label: "部署指南",
        href: "https://github.com/shipyard-products/xconnect-app#readme",
        external: true,
      },
    ],
    managed: [
      {
        label: "联系咨询",
        href: "/contact",
      },
    ],
    paygo: [
      {
        label: "价格与方案",
        href: "/prices",
      },
    ],
    saas: [
      {
        label: "注册与试用",
        href: "/register",
      },
    ],
  },
};

export default xconnect;
