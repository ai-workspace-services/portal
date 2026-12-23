export type AgentPluginCollection = "first_party" | "community";

export type AgentPluginCategory =
  | "release_ops"
  | "multi_agent_bridge"
  | "providers_connectors"
  | "workbench_sync"
  | "ecosystem";

export type AgentPluginHost =
  | "DSH"
  | "XWorkmate"
  | "AGY"
  | "Codex"
  | "GPT Actions"
  | "Grok Build"
  | "QMD";

export type AgentPluginHostGuide = {
  host: "AGY" | "Codex" | "GPT Actions" | "Grok Build";
  label: string;
  labelZh: string;
  url: string;
};

export const AGENT_PLUGIN_HOST_ORDER: AgentPluginHost[] = [
  "AGY",
  "Codex",
  "GPT Actions",
  "DSH",
  "XWorkmate",
  "Grok Build",
  "QMD",
];

export const AGENT_PLUGIN_HOST_LABELS: Record<
  AgentPluginHost,
  { en: string; zh: string }
> = {
  AGY: { en: "AGY (Antigravity)", zh: "AGY (Antigravity)" },
  Codex: { en: "Codex (OpenAI)", zh: "Codex (GPT)" },
  "GPT Actions": { en: "GPT Actions", zh: "GPT Actions" },
  DSH: { en: "DSH", zh: "DSH" },
  XWorkmate: { en: "XWorkmate", zh: "XWorkmate" },
  "Grok Build": { en: "Grok Build", zh: "Grok Build" },
  QMD: { en: "QMD", zh: "QMD" },
};

export type InstallCommandMode = "dsh" | "npm" | "npx";

export type AgentPluginEntry = {
  id: string;
  packageName: string;
  collection: AgentPluginCollection;
  category: AgentPluginCategory;
  label: string;
  labelZh: string;
  description: string;
  descriptionZh: string;
  hosts: AgentPluginHost[];
  hostGuides?: AgentPluginHostGuide[];
  fallbackVersion: string;
  npmUrl: string;
  githubUrl: string;
  note?: string;
  noteZh?: string;
};

export type ResolvedAgentPlugin = AgentPluginEntry & {
  version: string;
  versionSource: "npm" | "fallback";
};

export const AGENT_PLUGIN_CATEGORY_LABELS: Record<
  AgentPluginCategory,
  { en: string; zh: string }
> = {
  release_ops: { en: "Release & Ops", zh: "发布与运维" },
  multi_agent_bridge: { en: "Multi-Agent & Bridge", zh: "多智能体与桥接" },
  providers_connectors: { en: "Providers & Connectors", zh: "模型与连接器" },
  workbench_sync: { en: "Workbench & Sync", zh: "工作台与同步" },
  ecosystem: { en: "Market & Ecosystem", zh: "市场与生态" },
};

export const INSTALL_COMMAND_MODES: Array<{
  id: InstallCommandMode;
  label: string;
}> = [
  { id: "dsh", label: "dsh plugin add" },
  { id: "npm", label: "npm i -g" },
  { id: "npx", label: "npx" },
];

export function buildPluginInstallCommand(
  packageName: string,
  mode: InstallCommandMode,
): string {
  switch (mode) {
    case "npm":
      return `npm i -g ${packageName}`;
    case "npx":
      return `npx -y ${packageName}`;
    case "dsh":
    default:
      return `dsh plugin add ${packageName}`;
  }
}

function npmPackageUrl(packageName: string): string {
  return `https://www.npmjs.com/package/${packageName}`;
}

function shipyardRepoUrl(repo: string): string {
  return `https://github.com/shipyard-products/${repo}`;
}

const RELEASE_ORCH_HOST_GUIDES: AgentPluginHostGuide[] = [
  {
    host: "AGY",
    label: "AGY Plugin",
    labelZh: "AGY 原生插件",
    url: "https://github.com/shipyard-products/dsh-release-orchestrator/blob/main/integrations/agy-plugin/README.md",
  },
  {
    host: "Codex",
    label: "Codex Skill",
    labelZh: "Codex 接入",
    url: "https://github.com/shipyard-products/dsh-release-orchestrator/tree/main/integrations/codex-skill",
  },
  {
    host: "GPT Actions",
    label: "GPT Actions OpenAPI",
    labelZh: "GPT Actions OpenAPI",
    url: "https://github.com/shipyard-products/dsh-release-orchestrator/blob/main/integrations/gpt-actions/openapi.yaml",
  },
  {
    host: "Grok Build",
    label: "Grok Build",
    labelZh: "Grok Build 插件",
    url: "https://github.com/shipyard-products/dsh-release-orchestrator/blob/main/integrations/grok-build/plugin.json",
  },
];

const A2A_BRIDGE_HOST_GUIDES: AgentPluginHostGuide[] = [
  {
    host: "AGY",
    label: "AGY Plugin",
    labelZh: "AGY 原生插件",
    url: "https://github.com/shipyard-products/dsh-a2a-bridge/blob/main/integrations/antigravity/plugin.json",
  },
  {
    host: "Codex",
    label: "Codex Plugin",
    labelZh: "Codex 原生插件",
    url: "https://github.com/shipyard-products/dsh-a2a-bridge/blob/main/integrations/codex/.codex-plugin/plugin.json",
  },
];

const CHAT_IMPORT_HOST_GUIDES: AgentPluginHostGuide[] = [
  {
    host: "AGY",
    label: "AGY Plugin",
    labelZh: "AGY 原生插件",
    url: "https://github.com/shipyard-products/dsh-chat-import/blob/main/integrations/antigravity/plugin.json",
  },
  {
    host: "Codex",
    label: "Codex Plugin",
    labelZh: "Codex 原生插件",
    url: "https://github.com/shipyard-products/dsh-chat-import/blob/main/integrations/codex/.codex-plugin/plugin.json",
  },
];

export const FIRST_PARTY_AGENT_PLUGINS: AgentPluginEntry[] = [
  // Release & Ops (6)
  {
    id: "@ai-workspace-lab/dsh-release-orchestrator",
    packageName: "@ai-workspace-lab/dsh-release-orchestrator",
    collection: "first_party",
    category: "release_ops",
    label: "Release Orchestrator",
    labelZh: "多端发布编排插件",
    description:
      "Multi-host 5-platform (macOS, Windows, Linux, iOS, Android) release orchestrator for DSH, AGY, Codex, GPT Actions, and Grok Build.",
    descriptionZh:
      "面向 macOS、Windows、Linux、iOS 与 Android 五端发布的多宿主编排插件，原生支持 DSH、AGY、Codex、GPT Actions 与 Grok Build。",
    hosts: ["DSH", "XWorkmate", "AGY", "Codex", "GPT Actions", "Grok Build"],
    hostGuides: RELEASE_ORCH_HOST_GUIDES,
    fallbackVersion: "0.1.0",
    npmUrl: npmPackageUrl("@ai-workspace-lab/dsh-release-orchestrator"),
    githubUrl: shipyardRepoUrl("dsh-release-orchestrator"),
    note: "Native AGY sidecar + Codex skill + ChatGPT Actions OpenAPI",
    noteZh: "含 AGY Release Ops 侧边栏插件 + Codex 接入 + ChatGPT Actions OpenAPI",
  },
  {
    id: "@ai-workspace-lab/release-orchestrator-core",
    packageName: "@ai-workspace-lab/release-orchestrator-core",
    collection: "first_party",
    category: "release_ops",
    label: "Release Orchestrator Core",
    labelZh: "发布编排核心引擎",
    description:
      "Zero-host-dependency 5-platform release orchestration engine, state store, and credential contract helpers backing AGY, Codex, GPT Actions, and DSH.",
    descriptionZh:
      "零宿主依赖的五端发布编排核心引擎、状态存储与凭据契约库，支撑 AGY、Codex、GPT Actions 与 DSH。",
    hosts: ["DSH", "XWorkmate", "AGY", "Codex", "GPT Actions"],
    hostGuides: RELEASE_ORCH_HOST_GUIDES,
    fallbackVersion: "0.1.0",
    npmUrl: npmPackageUrl("@ai-workspace-lab/release-orchestrator-core"),
    githubUrl: shipyardRepoUrl("dsh-release-orchestrator"),
  },
  {
    id: "@ai-workspace-lab/release-orchestrator-mcp",
    packageName: "@ai-workspace-lab/release-orchestrator-mcp",
    collection: "first_party",
    category: "release_ops",
    label: "Release Orchestrator MCP",
    labelZh: "发布编排 MCP 网关",
    description:
      "MCP stdio server and fail-closed HTTP/REST gateway for AGY, Codex, ChatGPT Custom GPT Actions, and DSH.",
    descriptionZh:
      "面向 AGY、Codex、ChatGPT Custom GPT Actions 与 DSH 的 MCP stdio 服务及 Fail-Closed HTTP/REST 网关。",
    hosts: ["DSH", "XWorkmate", "AGY", "Codex", "GPT Actions", "Grok Build"],
    hostGuides: RELEASE_ORCH_HOST_GUIDES,
    fallbackVersion: "0.1.0",
    npmUrl: npmPackageUrl("@ai-workspace-lab/release-orchestrator-mcp"),
    githubUrl: shipyardRepoUrl("dsh-release-orchestrator"),
  },
  {
    id: "@ai-workspace-lab/release-orchestrator-cli",
    packageName: "@ai-workspace-lab/release-orchestrator-cli",
    collection: "first_party",
    category: "release_ops",
    label: "Release Orchestrator CLI",
    labelZh: "发布编排 CLI",
    description:
      "Command-line tool (`release-orch`) for 5-platform release execution, preflight checks, AGY plugin install (`install-agy`), and host setup.",
    descriptionZh:
      "五端发布编排 CLI（release-orch），支持预检、侧边栏 UI 及 AGY / Codex 宿主一键安装（install-agy / install-host）。",
    hosts: ["DSH", "XWorkmate", "AGY", "Codex", "GPT Actions", "Grok Build"],
    hostGuides: RELEASE_ORCH_HOST_GUIDES,
    fallbackVersion: "0.1.0",
    npmUrl: npmPackageUrl("@ai-workspace-lab/release-orchestrator-cli"),
    githubUrl: shipyardRepoUrl("dsh-release-orchestrator"),
  },
  {
    id: "@ai-workspace-lab/dsh-release-agent-loop",
    packageName: "@ai-workspace-lab/dsh-release-agent-loop",
    collection: "first_party",
    category: "release_ops",
    label: "Release Agent Loop",
    labelZh: "发布 Agent 闭环",
    description:
      "Standalone multi-platform build, test, and release AgentTeams loop plugin for DSH and XWorkmate.",
    descriptionZh:
      "面向 DSH 与 XWorkmate 的独立多端构建、测试与发布 AgentTeams 闭环插件。",
    hosts: ["DSH", "XWorkmate"],
    fallbackVersion: "0.1.0",
    npmUrl: npmPackageUrl("@ai-workspace-lab/dsh-release-agent-loop"),
    githubUrl: shipyardRepoUrl("dsh-release-agent-loop"),
    note: "Ships 3 SKILL.md workflows reusable in AGY / Codex (no native plugin.json)",
    noteZh: "内置 3 份 SKILL.md，可被 AGY / Codex 复用（无原生 plugin.json）",
  },
  {
    id: "@ai-workspace-lab/dsh-sre-agent-loop",
    packageName: "@ai-workspace-lab/dsh-sre-agent-loop",
    collection: "first_party",
    category: "release_ops",
    label: "SRE Agent Loop",
    labelZh: "SRE 故障闭环插件",
    description:
      "Standalone SRE closed-loop incident orchestrator with Alertmanager and observability correlation.",
    descriptionZh:
      "独立 SRE 故障闭环编排插件，联动 Alertmanager 与可观测性诊断。",
    hosts: ["DSH", "XWorkmate"],
    fallbackVersion: "0.1.0",
    npmUrl: npmPackageUrl("@ai-workspace-lab/dsh-sre-agent-loop"),
    githubUrl: shipyardRepoUrl("dsh-sre-agent-loop"),
  },

  // Multi-Agent & Bridge (4)
  {
    id: "@ai-workspace-lab/dsh-a2a-bridge",
    packageName: "@ai-workspace-lab/dsh-a2a-bridge",
    collection: "first_party",
    category: "multi_agent_bridge",
    label: "A2A Bridge",
    labelZh: "A2A 智能体桥接",
    description:
      "Native AGY, Codex, and DSH Agent-to-Agent bridge for delegating tasks and sharing structured handoffs across AI runtimes.",
    descriptionZh:
      "跨 DSH、AGY 与 Codex 的原生 A2A 桥接插件，支持 MCP / JSON-RPC 任务委派与结构化交接。",
    hosts: ["DSH", "XWorkmate", "AGY", "Codex", "QMD"],
    hostGuides: A2A_BRIDGE_HOST_GUIDES,
    fallbackVersion: "0.1.0",
    npmUrl: npmPackageUrl("@ai-workspace-lab/dsh-a2a-bridge"),
    githubUrl: shipyardRepoUrl("dsh-a2a-bridge"),
    note: "Native AGY plugin + Codex plugin (.codex-plugin/plugin.json + .mcp.json)",
    noteZh: "原生支持 AGY 插件 + Codex 插件（含 MCP 与 Rules）",
  },
  {
    id: "@ai-workspace-lab/dsh-chat-import",
    packageName: "@ai-workspace-lab/dsh-chat-import",
    collection: "first_party",
    category: "multi_agent_bridge",
    label: "Chat Import",
    labelZh: "多端会话导入导出",
    description:
      "Native AGY, Codex, and DSH plugin to import and export complete coding-agent conversation history across 25+ agents.",
    descriptionZh:
      "原生支持 AGY、Codex 与 DSH 的会话迁移插件，在 25+ 编程助手之间导入/导出完整历史。",
    hosts: ["DSH", "XWorkmate", "AGY", "Codex", "QMD"],
    hostGuides: CHAT_IMPORT_HOST_GUIDES,
    fallbackVersion: "0.27.0",
    npmUrl: npmPackageUrl("@ai-workspace-lab/dsh-chat-import"),
    githubUrl: shipyardRepoUrl("dsh-chat-import"),
    note: "Native AGY sidecar plugin + Codex plugin (.codex-plugin/plugin.json + .mcp.json)",
    noteZh: "原生支持 AGY 侧边栏插件 + Codex 插件（已双端安装验证）",
  },
  {
    id: "@ai-workspace-lab/dsh-subagent-antigravity",
    packageName: "@ai-workspace-lab/dsh-subagent-antigravity",
    collection: "first_party",
    category: "multi_agent_bridge",
    label: "Subagent Antigravity",
    labelZh: "Antigravity 子代理",
    description:
      "DSH/XWorkmate subagent provider that invokes the official Antigravity CLI (agy) in headless mode.",
    descriptionZh:
      "DSH/XWorkmate 子代理接入插件，用于在工作台内调用官方 Antigravity CLI（agy）headless 模式。",
    hosts: ["DSH", "XWorkmate"],
    fallbackVersion: "0.1.0",
    npmUrl: npmPackageUrl("@ai-workspace-lab/dsh-subagent-antigravity"),
    githubUrl: shipyardRepoUrl("dsh-subagent-antigravity"),
    note: "Calls agy CLI from DSH (not installed into AGY)",
    noteZh: "在 DSH 内调用 agy CLI（非 AGY 宿主插件）",
  },
  {
    id: "@ai-workspace-lab/dsh-subagent-acp",
    packageName: "@ai-workspace-lab/dsh-subagent-acp",
    collection: "first_party",
    category: "multi_agent_bridge",
    label: "Subagent ACP",
    labelZh: "ACP 协议子代理",
    description:
      "DSH/XWorkmate ACP (Agent Client Protocol) subagent provider for calling Gemini CLI, Codex, and compatible agents.",
    descriptionZh:
      "独立 ACP（Agent Client Protocol）子代理插件，用于在 DSH/XWorkmate 内调用 Gemini CLI、Codex 等外部代理。",
    hosts: ["DSH", "XWorkmate"],
    fallbackVersion: "0.1.0",
    npmUrl: npmPackageUrl("@ai-workspace-lab/dsh-subagent-acp"),
    githubUrl: shipyardRepoUrl("dsh-subagent-acp"),
    note: "Calls Codex / Gemini CLI via ACP from DSH (not installed into Codex)",
    noteZh: "在 DSH 内经 ACP 调用 Codex / Gemini CLI（非 Codex 宿主插件）",
  },

  // Providers & Connectors (5)
  {
    id: "@ai-workspace-lab/dsh-aistudio-cloud-provider",
    packageName: "@ai-workspace-lab/dsh-aistudio-cloud-provider",
    collection: "first_party",
    category: "providers_connectors",
    label: "AI Studio Cloud Provider",
    labelZh: "Google AI Studio 模型接入",
    description:
      "Google AI Studio cloud model provider integration for DeepSeek Harness and XWorkmate.",
    descriptionZh:
      "为 DeepSeek Harness 与 XWorkmate 提供 Google AI Studio 云端模型接入。",
    hosts: ["DSH", "XWorkmate"],
    fallbackVersion: "0.1.0",
    npmUrl: npmPackageUrl("@ai-workspace-lab/dsh-aistudio-cloud-provider"),
    githubUrl: shipyardRepoUrl("dsh-aistudio-cloud-provider"),
  },
  {
    id: "@ai-workspace-lab/dsh-nvidia-cloud-provider",
    packageName: "@ai-workspace-lab/dsh-nvidia-cloud-provider",
    collection: "first_party",
    category: "providers_connectors",
    label: "NVIDIA NIM Cloud Provider",
    labelZh: "NVIDIA NIM 模型接入",
    description:
      "NVIDIA NIM cloud inference provider plugin for DeepSeek Harness and XWorkmate.",
    descriptionZh: "为 DeepSeek Harness 与 XWorkmate 提供 NVIDIA NIM 云端模型接入。",
    hosts: ["DSH", "XWorkmate"],
    fallbackVersion: "0.1.39",
    npmUrl: npmPackageUrl("@ai-workspace-lab/dsh-nvidia-cloud-provider"),
    githubUrl: shipyardRepoUrl("dsh-nvidia-cloud-provider"),
  },
  {
    id: "@ai-workspace-lab/dsh-connectors",
    packageName: "@ai-workspace-lab/dsh-connectors",
    collection: "first_party",
    category: "providers_connectors",
    label: "Remote MCP & Cloud Connectors",
    labelZh: "远程 MCP 与云端连接器",
    description:
      "Settings Connectors panel for remote MCP servers, cloud APIs, and OAuth/Token auth flows.",
    descriptionZh:
      "面向远程 MCP 服务、云端与 DevOps 接口的连接器管理插件，支持 OAuth 与令牌鉴权。",
    hosts: ["DSH", "XWorkmate"],
    fallbackVersion: "0.1.0",
    npmUrl: npmPackageUrl("@ai-workspace-lab/dsh-connectors"),
    githubUrl: shipyardRepoUrl("dsh-connectors"),
  },
  {
    id: "@ai-workspace-lab/dsh-connector-owl",
    packageName: "@ai-workspace-lab/dsh-connector-owl",
    collection: "first_party",
    category: "providers_connectors",
    label: "Guance Owl Connector",
    labelZh: "观测云 Owl 连接器",
    description:
      "Standalone Guance Owl observability connector for DSH and XWorkmate with Vault KV secret lookup.",
    descriptionZh:
      "独立的观测云 Owl 可观测性连接器，支持 Vault KV 凭据读取与诊断查询。",
    hosts: ["DSH", "XWorkmate"],
    fallbackVersion: "0.1.0",
    npmUrl: npmPackageUrl("@ai-workspace-lab/dsh-connector-owl"),
    githubUrl: shipyardRepoUrl("dsh-connector-owl"),
  },
  {
    id: "@ai-workspace-lab/dsh-connector-otel-prom",
    packageName: "@ai-workspace-lab/dsh-connector-otel-prom",
    collection: "first_party",
    category: "providers_connectors",
    label: "OTel / Prometheus Connector",
    labelZh: "OTel / Prometheus 连接器",
    description:
      "Standalone connector for OpenTelemetry, Prometheus, VictoriaMetrics, Loki, and Alertmanager.",
    descriptionZh:
      "连接 OpenTelemetry、Prometheus、VictoriaMetrics、Loki 与 Alertmanager 的可观测性插件。",
    hosts: ["DSH", "XWorkmate"],
    fallbackVersion: "0.1.0",
    npmUrl: npmPackageUrl("@ai-workspace-lab/dsh-connector-otel-prom"),
    githubUrl: shipyardRepoUrl("dsh-connector-otel-prom"),
  },

  // Workbench & Sync (2)
  {
    id: "@ai-workspace-lab/dsh-workbench-analytics",
    packageName: "@ai-workspace-lab/dsh-workbench-analytics",
    collection: "first_party",
    category: "workbench_sync",
    label: "Workbench Analytics",
    labelZh: "工作台效能分析看板",
    description:
      "Standalone workbench analytics dashboard featuring KPI overview and 12-month activity trends.",
    descriptionZh: "独立工作台效能分析看板插件，提供 KPI 概览与 12 个月活跃趋势。",
    hosts: ["DSH", "XWorkmate"],
    fallbackVersion: "0.2.0",
    npmUrl: npmPackageUrl("@ai-workspace-lab/dsh-workbench-analytics"),
    githubUrl: shipyardRepoUrl("dsh-workbench-analytics"),
  },
  {
    id: "@ai-workspace-lab/dsh-profile-backup-rollback-and-cloud-sync",
    packageName: "@ai-workspace-lab/dsh-profile-backup-rollback-and-cloud-sync",
    collection: "first_party",
    category: "workbench_sync",
    label: "Profile Backup & Cloud Sync",
    labelZh: "配置快照备份与云同步",
    description:
      "Profile snapshot backup, plugin manifest import/export, state rollback, and multi-account cloud sync.",
    descriptionZh:
      "支持配置快照备份、插件清单导入导出、状态回滚与多账号云端同步。",
    hosts: ["DSH", "XWorkmate"],
    fallbackVersion: "0.1.0",
    npmUrl: npmPackageUrl(
      "@ai-workspace-lab/dsh-profile-backup-rollback-and-cloud-sync",
    ),
    githubUrl: shipyardRepoUrl("dsh-profile-backup-rollback-and-cloud-sync"),
  },
];

export const COMMUNITY_AGENT_PLUGINS: AgentPluginEntry[] = [
  {
    id: "dshmarket",
    packageName: "dshmarket",
    collection: "community",
    category: "ecosystem",
    label: "DSH Market",
    labelZh: "DSH 可视化插件市场",
    description:
      "Official visual plugin marketplace inside DeepSeek Harness to browse, search, and install plugins.",
    descriptionZh:
      "DeepSeek Harness 内置可视化插件市场，支持浏览、搜索与一键安装社区插件。",
    hosts: ["DSH", "XWorkmate"],
    fallbackVersion: "1.88.8",
    npmUrl: npmPackageUrl("dshmarket"),
    githubUrl: "https://github.com/dsh-market/dsh-market",
  },
  {
    id: "@nanmicoder/dsh-agent-teams",
    packageName: "@nanmicoder/dsh-agent-teams",
    collection: "community",
    category: "multi_agent_bridge",
    label: "DSH AgentTeams",
    labelZh: "AgentTeams 多智能体协作",
    description:
      "Multi-agent team collaboration with captain, workers, dependency-tracked tasks, and team messaging.",
    descriptionZh:
      "多智能体团队协作插件，支持队长调度、成员分工、任务依赖与消息协同。",
    hosts: ["DSH", "XWorkmate"],
    fallbackVersion: "0.1.34",
    npmUrl: npmPackageUrl("@nanmicoder/dsh-agent-teams"),
    githubUrl: "https://github.com/NanmiCoder/dsh-agent-teams",
  },
  {
    id: "@goodandready/dsh-ollama-cloud-provider",
    packageName: "@goodandready/dsh-ollama-cloud-provider",
    collection: "community",
    category: "providers_connectors",
    label: "Ollama Cloud Provider",
    labelZh: "Ollama Cloud 模型接入",
    description: "Ollama Cloud LLM provider plugin for DeepSeek Harness.",
    descriptionZh: "为 DeepSeek Harness 提供 Ollama Cloud 云端大模型接入。",
    hosts: ["DSH", "XWorkmate"],
    fallbackVersion: "0.1.45",
    npmUrl: npmPackageUrl("@goodandready/dsh-ollama-cloud-provider"),
    githubUrl: "https://github.com/GooDAnDReaDY/dsh-ollama-cloud-provider",
  },
  {
    id: "@linxin666/dsh-client-ui-task-board",
    packageName: "@linxin666/dsh-client-ui-task-board",
    collection: "community",
    category: "workbench_sync",
    label: "Task Board UI",
    labelZh: "多列任务看板 UI",
    description:
      "Host-authoritative multi-column task board for DSH Web GUI with real session execution and cron scheduling.",
    descriptionZh:
      "DSH Web 侧边栏多列任务看板，卡片直接交给真实智能体会话与定时任务执行。",
    hosts: ["DSH", "XWorkmate"],
    fallbackVersion: "0.4.33",
    npmUrl: npmPackageUrl("@linxin666/dsh-client-ui-task-board"),
    githubUrl: "https://github.com/zhu1090093659/dsh-web",
  },
  {
    id: "dsh-mobile-plugin",
    packageName: "dsh-mobile-plugin",
    collection: "community",
    category: "ecosystem",
    label: "DSH Mobile Plugin",
    labelZh: "DSH 移动端接入插件",
    description:
      "Mobile API (/api/mobile/v1) and relay client connecting desktop DSH profiles to the mobile app.",
    descriptionZh:
      "提供 /api/mobile/v1 与中继客户端，连接桌面端 DSH 配置与移动伴侣应用。",
    hosts: ["DSH"],
    fallbackVersion: "0.5.209",
    npmUrl: npmPackageUrl("dsh-mobile-plugin"),
    githubUrl: "https://github.com/WNLUO/dsh-mobile-plugin",
  },
  {
    id: "dsh-session-superagent",
    packageName: "dsh-session-superagent",
    collection: "community",
    category: "multi_agent_bridge",
    label: "Session Superagent",
    labelZh: "会话级仓库监听代理",
    description:
      "Session-level superagent that watches a GitHub repository and wakes a DSH session when action is needed.",
    descriptionZh:
      "监听 GitHub 仓库动态并在有待办事项时自动唤醒 DSH 会话的超级代理。",
    hosts: ["DSH"],
    fallbackVersion: "2.0.127",
    npmUrl: npmPackageUrl("dsh-session-superagent"),
    githubUrl: "https://github.com/MYCF711/dsh-session-superagent",
  },
  {
    id: "@deepseek-ai/dsh-cua-bundle",
    packageName: "@deepseek-ai/dsh-cua-bundle",
    collection: "community",
    category: "ecosystem",
    label: "DSH CUA Bundle",
    labelZh: "macOS Computer Use 能力包",
    description:
      "Optional official DeepSeek macOS Computer Use and desktop permission setup bundle.",
    descriptionZh: "官方可选的 macOS Computer Use 与系统权限配置能力包。",
    hosts: ["DSH"],
    fallbackVersion: "0.2.2-alpha.2",
    npmUrl: npmPackageUrl("@deepseek-ai/dsh-cua-bundle"),
    githubUrl: "https://github.com/deepseek-ai/deepseek-harness",
    note: "macOS optional · check dsh version compatibility",
    noteZh: "macOS 可选 · 安装前请核对 dsh 版本兼容性",
  },
];

export const AGENT_PLUGINS: AgentPluginEntry[] = [
  ...FIRST_PARTY_AGENT_PLUGINS,
  ...COMMUNITY_AGENT_PLUGINS,
];

const NPM_VERSION_REVALIDATE_SECONDS = 3600;
const NPM_VERSION_TIMEOUT_MS = 2500;

export async function resolveAgentPluginVersions(
  plugins: AgentPluginEntry[] = AGENT_PLUGINS,
  fetchImpl: typeof fetch = fetch,
): Promise<ResolvedAgentPlugin[]> {
  const results = await Promise.all(
    plugins.map(async (plugin): Promise<ResolvedAgentPlugin> => {
      const encoded = encodeURIComponent(plugin.packageName);
      const url = `https://registry.npmjs.org/${encoded}/latest`;
      try {
        const signal =
          typeof AbortSignal !== "undefined" &&
          typeof AbortSignal.timeout === "function"
            ? AbortSignal.timeout(NPM_VERSION_TIMEOUT_MS)
            : undefined;
        const response = await fetchImpl(url, {
          headers: { Accept: "application/json" },
          signal,
          next: { revalidate: NPM_VERSION_REVALIDATE_SECONDS },
        });
        if (!response.ok) {
          return {
            ...plugin,
            version: plugin.fallbackVersion,
            versionSource: "fallback",
          };
        }
        const data = (await response.json()) as { version?: unknown };
        const version =
          typeof data?.version === "string" && data.version.trim().length > 0
            ? data.version.trim()
            : undefined;
        if (!version) {
          return {
            ...plugin,
            version: plugin.fallbackVersion,
            versionSource: "fallback",
          };
        }
        return {
          ...plugin,
          version,
          versionSource: "npm",
        };
      } catch {
        return {
          ...plugin,
          version: plugin.fallbackVersion,
          versionSource: "fallback",
        };
      }
    }),
  );

  return results;
}
