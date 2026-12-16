import { cloudHubCopy } from "@/lib/cloud-hub-copy";
import {
  ChartNoAxesCombined,
  Cpu,
  CreditCard,
  ExternalLink,
  Globe,
  Home,
  LayoutDashboard,
  Palette,
  PlugZap,
  Server,
  Settings,
  Shield,
  User,
  UsersRound,
} from "lucide-react";

import type { DashboardExtension } from "../../types";

export const userCenterExtension: DashboardExtension = {
  id: "builtin.user-center",
  meta: {
    title: "用户中心",
    description: "核心控制台能力，包括账户、管理与观测功能。",
    version: "1.0.0",
    author: "XWork Tech",
    keywords: ["dashboard", "accounts", "management"],
  },
  routes: [
    {
      id: "dashboard",
      path: "/panel",
      label: "Dashboard",
      description: "专属于你的信息总览",
      icon: Home,
      loader: () => import("./routes/home"),
      match: "startsWith",
      guard: { requireLogin: true },
      redirect: { unauthenticated: "/login" },
      sidebar: { section: "workspace", order: 0 },
    },
    {
      id: "finops",
      path: "/panel/finops",
      label: "FinOps",
      description: "多云额度、成本归集与持续优化",
      icon: ChartNoAxesCombined,
      loader: () => import("./routes/finops"),
      guard: { requireLogin: true },
      redirect: { unauthenticated: "/login" },
      sidebar: { section: "workspace", order: 1 },
    },
    {
      id: "globalMesh",
      path: "/panel/cloud-hub",
      label: cloudHubCopy.zh.navTopology,
      description: "全球多云互联与算力 PoP 拓扑",
      icon: Globe,
      loader: () => import("./routes/global-mesh"),
      guard: { requireLogin: true },
      redirect: { unauthenticated: "/login" },
      sidebar: { section: "workspace", order: 2 },
    },
    {
      id: "productsGlobalMesh",
      path: "/products/cloud-hub",
      label: cloudHubCopy.zh.navProduct,
      description: "全球多云互联与算力 PoP 产品全景",
      icon: ExternalLink,
      loader: () => import("./routes/global-mesh"),
      sidebar: { section: "workspace", order: 3 },
    },
    {
      id: "agents",
      path: "/panel/agent",
      label: "Agent 分组",
      description: "按资源等级查看和管理边缘代理 Agent 分组与区域入口",
      icon: Server,
      loader: () => import("./routes/agent"),
      guard: { requireLogin: true, roles: ["admin"] },
      redirect: { unauthenticated: "/login", forbidden: "/panel" },
      sidebar: { section: "admin", order: 9 },
      featureFlag: {
        id: "user-center.agent",
        title: "Agent 分组",
        description: "启用管理员 Agent 分组与区域入口页面。",
        envVar: "NEXT_PUBLIC_FEATURE_AGENT_MODULE",
        defaultEnabled: true,
      },
    },
    {
      id: "apis",
      path: "/panel/connector",
      label: "连接器",
      description: "管理外部服务与自建 AI Workspace 连接",
      icon: PlugZap,
      loader: () => import("./routes/connector"),
      guard: { requireLogin: true },
      redirect: { unauthenticated: "/login" },
      sidebar: { section: "productivity", order: 11 },
      featureFlag: {
        id: "user-center.api",
        title: "连接器",
        description: "启用连接器中心页面。",
        envVar: "NEXT_PUBLIC_FEATURE_API_MODULE",
        defaultEnabled: true,
      },
    },
    {
      id: "ai-aggregator",
      path: "/panel/ai-aggregator",
      label: "AI Aggregator",
      description: "多模型算力汇聚与 API 网关调度控制台",
      icon: Cpu,
      loader: () => import("./routes/ai-aggregator"),
      guard: { requireLogin: true },
      redirect: { unauthenticated: "/login" },
      sidebar: { section: "productivity", order: 12 },
      featureFlag: {
        id: "user-center.ai_aggregator",
        title: "AI Aggregator 控制台",
        description: "启用 AI Aggregator 调度控制台页面。",
        envVar: "NEXT_PUBLIC_FEATURE_AI_AGGREGATOR",
        defaultEnabled: false,
      },
    },
    {
      id: "accounts",
      path: "/panel/account",
      label: "Accounts",
      description: "目录与多因素设置",
      icon: User,
      loader: () => import("./routes/account"),
      guard: { requireLogin: true },
      redirect: { unauthenticated: "/login" },
      sidebar: { section: "management", order: 20, hidden: true },
    },
    {
      id: "subscription",
      path: "/panel/subscription",
      label: "Subscription",
      description: "订阅方案与计费规则",
      icon: CreditCard,
      loader: () => import("./routes/subscription"),
      guard: { requireLogin: true },
      redirect: { unauthenticated: "/login" },
      sidebar: { section: "management", order: 21 },
      featureFlag: {
        id: "user-center.subscription",
        title: "订阅与计费",
        description: "启用订阅与计费配置页面。",
        envVar: "NEXT_PUBLIC_FEATURE_SUBSCRIPTION_MODULE",
        defaultEnabled: true,
      },
    },
    {
      id: "team",
      path: "/panel/team",
      label: "Team management",
      description: "Dedicated team resources and members",
      icon: UsersRound,
      loader: () => import("./routes/team"),
      guard: { requireLogin: true },
      redirect: { unauthenticated: "/login" },
      sidebar: { section: "management", order: 22 },
    },
    {
      id: "ldp",
      path: "/panel/ldp",
      label: "LDP",
      description: "低时延身份平面",
      icon: Shield,
      loader: () => import("./routes/ldp"),
      guard: { requireLogin: true },
      redirect: { unauthenticated: "/login" },
      sidebar: { section: "management", order: 23 },
      featureFlag: {
        id: "user-center.ldp",
        title: "LDP 管理",
        description: "启用低时延身份平面管理模块。",
        envVar: "NEXT_PUBLIC_FEATURE_LDP_MODULE",
        defaultEnabled: false,
      },
    },
    {
      id: "appearance",
      path: "/panel/appearance",
      label: "Appearance",
      description: "个性化主题设置",
      icon: Palette,
      loader: () => import("./routes/theme"),
      guard: { requireLogin: true },
      redirect: { unauthenticated: "/login" },
      sidebar: { section: "preferences", order: 30 },
    },
    {
      id: "management",
      path: "/panel/management",
      label: "Management",
      description: "集中化的权限矩阵与用户编排",
      icon: Settings,
      loader: () => import("./routes/management"),
      guard: {
        requireLogin: true,
        roles: ["admin", "operator"] as Array<"admin" | "operator">,
        permissions: [
          "admin.settings.read",
          "admin.users.metrics.read",
          "admin.users.list.read",
          "admin.agents.status.read",
          "admin.blacklist.read",
        ],
      },
      match: "startsWith",
      redirect: { unauthenticated: "/login", forbidden: "/panel" },
      // 对 admin / operator（含由组继承而来的）显示在侧边栏；普通用户看不到，
      // 也进不去。PanelSidebarContent 对每个带 roles 的路由都会跑一次
      // resolveAccess，不通过就整条隐藏，所以取消 hidden 不会把入口暴露给
      // 无权限的人——hidden 原本只是"连有权限的人也不显示"。
      sidebar: { section: "admin", order: 99 },
    },
    {
      id: "ops",
      path: "/panel/ops",
      label: "运营工作台",
      description: "经营状态与账号处置",
      icon: LayoutDashboard,
      loader: () => import("./routes/ops"),
      match: "startsWith",
      guard: {
        requireLogin: true,
        roles: ["admin", "operator"] as Array<"admin" | "operator">,
      },
      redirect: { unauthenticated: "/login", forbidden: "/panel" },
      sidebar: { section: "admin", order: 10 },
    },
    {
      id: "ops-accounts",
      path: "/panel/ops/accounts",
      label: "账号处置台",
      description: "检索账号并执行运营处置",
      icon: LayoutDashboard,
      loader: () => import("./routes/ops"),
      match: "startsWith",
      guard: {
        requireLogin: true,
        roles: ["admin", "operator"] as Array<"admin" | "operator">,
      },
      redirect: { unauthenticated: "/login", forbidden: "/panel" },
      sidebar: { section: "admin", order: 11, hidden: true },
    },
    ...[
      "billing/plans",
      "billing/ledger",
      "audit",
      "system",
      "ai-bot-policy",
      "traffic-dispatch",
      "tracing",
    ].map((suffix) => ({
      id: `ops-${suffix.replace("/", "-")}`,
      path: `/panel/ops/${suffix}`,
      label:
        suffix === "audit"
          ? "审计与系统"
          : suffix === "system"
            ? "系统管理"
            : suffix === "billing/plans"
              ? "套餐与订阅"
              : suffix === "ai-bot-policy"
                ? "AI Bot 与 SEO/GEO 策略"
                : suffix === "traffic-dispatch"
                  ? "流量调度"
                  : suffix === "tracing"
                    ? "链路调试"
                    : "账单与对账",
      description:
        suffix === "tracing"
          ? "管理员内网临时链路调试（TTL 自动关闭）"
          : "运营工作台子模块",
      icon: LayoutDashboard,
      loader: () => import("./routes/ops"),
      match: "startsWith" as const,
      guard: {
        requireLogin: true,
        roles:
          suffix === "tracing"
            ? (["admin"] as Array<"admin" | "operator">)
            : (["admin", "operator"] as Array<"admin" | "operator">),
      },
      redirect: { unauthenticated: "/login", forbidden: "/panel" },
      sidebar: { section: "admin", order: 12, hidden: true },
    })),
  ],
};
