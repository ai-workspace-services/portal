/**
 * Default DSH plugins for the signed-in Web AI Workspace.
 * Install names follow the official dsh-market / dsh-plugin-catalog (and npm
 * when a package is published but not yet listed). Policies match the
 * operator-requested import rules and never force-enable incompatible items.
 */
export const DSH_MARKET_REPO = "https://github.com/dsh-market/dsh-market";
export const DSH_MARKET_SITE = "https://dshmarket.com";
export const DSH_PLUGIN_CATALOG_URL =
  "https://cdn.jsdelivr.net/npm/dsh-plugin-catalog/index.json";
const DSH_PLUGIN_PROFILE = "web";

/**
 * Reserved hostnames for three independent services. Do not collapse them
 * onto one host, and do not use any of them as the live production
 * xworkmate-bridge.svc.plus or as BRIDGE_SERVER_URL in this change.
 *
 * - mausbot.svc.plus: remote robot entry for dsh-dbot-class plugins
 * - ai-desktop.svc.plus: AI desktop (separate service)
 * - bridge.svc.plus: Bridge (separate service; not the current prod Bridge)
 */
const INDEPENDENT_SERVICE_ENTRIES = {
  dshDbotRemoteRobot: "https://mausbot.svc.plus",
  aiDesktop: "https://ai-desktop.svc.plus",
  bridge: "https://bridge.svc.plus",
} as const;

/** Remote-bot entry for dsh-dbot-class plugins only. */
const DSH_DBOT_REMOTE_ENTRY_URL =
  INDEPENDENT_SERVICE_ENTRIES.dshDbotRemoteRobot;
const DSH_DBOT_CLASS_PLUGIN_NAMES = [
  "ds-harness-remote",
  "dsh-remote-bot-bridge",
] as const;

export type DshDbotRemoteEntry = {
  url: string;
  status: "reserved";
  note: string;
};

export function isDshDbotClassPlugin(name: string): boolean {
  return (DSH_DBOT_CLASS_PLUGIN_NAMES as readonly string[]).includes(name);
}

export function reservedDshDbotRemoteEntry(): DshDbotRemoteEntry {
  return {
    url: DSH_DBOT_REMOTE_ENTRY_URL,
    status: "reserved",
    note: "远程机器人入口预留为 https://mausbot.svc.plus（dsh-dbot 类插件，独立服务）。它不是 https://ai-desktop.svc.plus，也不是 https://bridge.svc.plus 或现网 xworkmate-bridge.svc.plus；该入口尚未并入生产工作区，部署由独立任务完成。",
  };
}

export type DefaultPluginPolicy =
  | "enabled"
  | "imported_disabled"
  | "installed_incompatible";

export type DefaultDshPluginSpec = {
  requestedName: string;
  installName: string;
  policy: DefaultPluginPolicy;
  summary: string;
  note?: string;
};

export const DEFAULT_DSH_PLUGINS: DefaultDshPluginSpec[] = [
  {
    requestedName: "dshmarket",
    installName: "dshmarket",
    policy: "enabled",
    summary: "官方 DeepSeek Harness 可视化插件市场（dsh-market）。",
    note: "dsh plugin --profile web add dshmarket",
  },
  {
    requestedName: "@ai-workspace-lab/dsh-subagent-antigravity",
    installName: "dsh-subagent-antigravity",
    policy: "enabled",
    summary:
      "通过官方 Antigravity CLI（agy）headless 模式提供一次性 subagent。",
    note: "官方目录与 npm 包名为 dsh-subagent-antigravity。",
  },
  {
    requestedName: "@deepseek-ai/dsh-cua-bundle",
    installName: "@deepseek-ai/dsh-cua-bundle",
    policy: "installed_incompatible",
    summary: "可选的 macOS Computer Use 与权限配置。",
    note: "与当前 dsh 不兼容：只安装不强行启用。公开 npm 有该包，官方目录暂未收录。",
  },
  {
    requestedName: "@goodandready/dsh-ollama-cloud-provider",
    installName: "@goodandready/dsh-ollama-cloud-provider",
    policy: "enabled",
    summary: "为 DeepSeek Harness 提供 Ollama Cloud 模型接入。",
  },
  {
    requestedName: "@ai-workspace-lab/dsh-nvidia-cloud-provider",
    installName: "@ai-workspace-lab/dsh-nvidia-cloud-provider",
    policy: "enabled",
    summary: "为 DeepSeek Harness 提供 NVIDIA NIM 云端模型接入。",
    note: "已发布至 npm 公开库（@ai-workspace-lab/dsh-nvidia-cloud-provider）；可通过 dsh plugin --profile web add @ai-workspace-lab/dsh-nvidia-cloud-provider 安装。",
  },
  {
    requestedName: "@linxin666/dsh-client-ui-task-board",
    installName: "@linxin666/dsh-client-ui-task-board",
    policy: "imported_disabled",
    summary: "侧边栏多列任务看板：卡片交给真实 DSH 智能体会话执行。",
    note: "导入但不默认启用。",
  },
  {
    requestedName: "@nanmicoder/dsh-agent-teams",
    installName: "@nanmicoder/dsh-agent-teams",
    policy: "enabled",
    summary: "AgentTeams 多智能体团队。",
  },
  {
    requestedName: "ds-harness-remote",
    installName: "ds-harness-remote",
    policy: "enabled",
    summary: "通过端到端加密通道远程访问 DeepSeek Harness 及编码工作区。",
    note: "dsh-dbot 类插件。远程机器人入口预留为 https://mausbot.svc.plus（独立于 ai-desktop.svc.plus 与 bridge.svc.plus），尚未接入生产工作区，不作为现网 Bridge。",
  },
  {
    requestedName: "dsh-better-sidebar",
    installName: "dsh-better-sidebar",
    policy: "enabled",
    summary: "侧边栏完整工作台：文件、终端、Git 与子代理。",
  },
  {
    requestedName: "dsh-browser-use-bundle",
    installName: "dsh-browser-use-bundle",
    policy: "installed_incompatible",
    summary: "Browser Use 能力包。",
    note: "与当前 dsh 不兼容：只安装不强行启用。公开 npm 有该包，官方目录暂未收录。",
  },
  {
    requestedName: "dsh-chat-import",
    installName: "dsh-chat-import",
    policy: "enabled",
    summary: "从多家 coding agent 导入/导出完整会话历史。",
  },
  {
    requestedName: "dsh-deja",
    installName: "dsh-deja",
    policy: "enabled",
    summary: "跨会话长期记忆与上下文恢复。",
    note: "dsh plugin --profile web add dsh-deja",
  },
];

export function officialInstallCommand(installName: string): string {
  return `dsh plugin --profile ${DSH_PLUGIN_PROFILE} add ${installName}`;
}

export function policyLabel(policy: DefaultPluginPolicy): string {
  switch (policy) {
    case "enabled":
      return "默认启用";
    case "imported_disabled":
      return "已导入 · 默认停用";
    case "installed_incompatible":
      return "已安装 · 与当前 dsh 不兼容 · 不启用";
    default:
      return policy;
  }
}
