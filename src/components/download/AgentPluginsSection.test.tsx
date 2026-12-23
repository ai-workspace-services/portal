import React from "react";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("@i18n/LanguageProvider", () => ({
  useLanguage: () => ({ language: "zh" }),
}));

import {
  AGENT_PLUGINS,
  COMMUNITY_AGENT_PLUGINS,
  FIRST_PARTY_AGENT_PLUGINS,
  resolveAgentPluginVersions,
  type ResolvedAgentPlugin,
} from "@lib/download/agent-plugins";
import AgentPluginsSection from "./AgentPluginsSection";

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

function sampleResolvedPlugins(): ResolvedAgentPlugin[] {
  return AGENT_PLUGINS.map((plugin) => ({
    ...plugin,
    version: plugin.fallbackVersion,
    versionSource: "fallback",
  }));
}

describe("AgentPluginsSection", () => {
  it("contains 17 active first-party plugins and 7 community plugins with no archived or HarmonyOS entries", () => {
    expect(FIRST_PARTY_AGENT_PLUGINS).toHaveLength(17);
    expect(COMMUNITY_AGENT_PLUGINS).toHaveLength(7);
    expect(
      AGENT_PLUGINS.some((item) =>
        item.packageName.includes("openclaw-multi-session-plugins"),
      ),
    ).toBe(false);
    expect(
      AGENT_PLUGINS.some((item) =>
        `${item.label} ${item.description}`.toLowerCase().includes("harmony"),
      ),
    ).toBe(false);
  });

  it("switches tabs, filters by category and search, and toggles install commands", () => {
    render(<AgentPluginsSection plugins={sampleResolvedPlugins()} />);

    const firstPartyTab = screen.getByRole("tab", {
      name: /自有插件 \(shipyard-products · 17\)/,
    });
    const communityTab = screen.getByRole("tab", {
      name: /推荐社区 DSH 插件 \(官方 npm\)/,
    });
    expect(firstPartyTab).toHaveAttribute("aria-selected", "true");
    expect(
      screen.getByText("@ai-workspace-lab/dsh-release-orchestrator"),
    ).toBeInTheDocument();
    expect(
      screen.getByText("dsh plugin add @ai-workspace-lab/dsh-release-orchestrator"),
    ).toBeInTheDocument();

    // Switch install mode to npm i -g and npx
    fireEvent.click(screen.getByRole("button", { name: "npm i -g" }));
    expect(
      screen.getByText("npm i -g @ai-workspace-lab/dsh-release-orchestrator"),
    ).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "npx" }));
    expect(
      screen.getByText("npx -y @ai-workspace-lab/dsh-release-orchestrator"),
    ).toBeInTheDocument();

    // Category filter
    fireEvent.click(screen.getByRole("button", { name: "工作台与同步" }));
    expect(
      screen.getByText("@ai-workspace-lab/dsh-workbench-analytics"),
    ).toBeInTheDocument();
    expect(
      screen.queryByText("@ai-workspace-lab/dsh-release-orchestrator"),
    ).toBeNull();

    // Search input
    const search = screen.getByRole("searchbox", { name: "搜索插件" });
    fireEvent.change(search, { target: { value: "backup" } });
    expect(
      screen.getByText(
        "@ai-workspace-lab/dsh-profile-backup-rollback-and-cloud-sync",
      ),
    ).toBeInTheDocument();
    expect(
      screen.queryByText("@ai-workspace-lab/dsh-workbench-analytics"),
    ).toBeNull();

    // Clear search and switch to community tab
    fireEvent.change(search, { target: { value: "" } });
    fireEvent.click(communityTab);
    expect(communityTab).toHaveAttribute("aria-selected", "true");
    expect(screen.getByText("dshmarket")).toBeInTheDocument();
    expect(screen.getByText("@nanmicoder/dsh-agent-teams")).toBeInTheDocument();
    expect(screen.getByText("@deepseek-ai/dsh-cua-bundle")).toBeInTheDocument();
  });

  it("filters self-maintained plugins by AGY, Codex, and GPT Actions hosts and renders integration links", () => {
    render(<AgentPluginsSection plugins={sampleResolvedPlugins()} />);

    // Filter to native AGY plugins (4 release-orch pkgs + a2a-bridge + chat-import = 6)
    fireEvent.click(screen.getByRole("button", { name: /AGY \(Antigravity\)/ }));
    expect(
      screen.getByText("@ai-workspace-lab/dsh-release-orchestrator"),
    ).toBeInTheDocument();
    expect(
      screen.getByText("@ai-workspace-lab/dsh-a2a-bridge"),
    ).toBeInTheDocument();
    expect(
      screen.getByText("@ai-workspace-lab/dsh-chat-import"),
    ).toBeInTheDocument();
    // CLI-only / DSH-only wrappers must NOT appear under native AGY host filter
    expect(
      screen.queryByText("@ai-workspace-lab/dsh-subagent-antigravity"),
    ).toBeNull();
    expect(
      screen.queryByText("@ai-workspace-lab/dsh-workbench-analytics"),
    ).toBeNull();
    expect(
      screen.getAllByRole("link", { name: /AGY 原生插件/ }).length,
    ).toBeGreaterThanOrEqual(3);

    // Filter to GPT Actions (4 release-orch packages)
    fireEvent.click(screen.getByRole("button", { name: /GPT Actions/ }));
    expect(
      screen.getByText("@ai-workspace-lab/release-orchestrator-mcp"),
    ).toBeInTheDocument();
    expect(
      screen.queryByText("@ai-workspace-lab/dsh-a2a-bridge"),
    ).toBeNull();
    expect(
      screen.getAllByRole("link", { name: /GPT Actions OpenAPI/ }).length,
    ).toBeGreaterThanOrEqual(1);

    // Filter to Codex (GPT) (4 release-orch pkgs + a2a-bridge + chat-import = 6)
    fireEvent.click(screen.getByRole("button", { name: /Codex \(GPT\)/ }));
    expect(
      screen.getByText("@ai-workspace-lab/dsh-chat-import"),
    ).toBeInTheDocument();
    expect(
      screen.getByText("@ai-workspace-lab/dsh-a2a-bridge"),
    ).toBeInTheDocument();
    expect(
      screen.queryByText("@ai-workspace-lab/dsh-subagent-acp"),
    ).toBeNull();
  });

  it("renders focused standalone heading and back link", () => {
    render(<AgentPluginsSection plugins={sampleResolvedPlugins()} focused />);
    expect(
      screen.getByRole("heading", { level: 1, name: "Agent 插件中心" }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("link", { name: /返回全部客户端下载/ }),
    ).toHaveAttribute("href", "/download");
  });
});

describe("resolveAgentPluginVersions", () => {
  it("uses live npm versions when available and falls back safely on error", async () => {
    const subset = FIRST_PARTY_AGENT_PLUGINS.slice(0, 2);
    const mockFetch = vi.fn(async (input: string | URL | Request) => {
      const url = String(input);
      if (url.includes("dsh-release-orchestrator")) {
        return new Response(JSON.stringify({ version: "0.2.5" }), {
          status: 200,
        });
      }
      return new Response("not found", { status: 404 });
    }) as unknown as typeof fetch;

    const resolved = await resolveAgentPluginVersions(subset, mockFetch);
    expect(resolved[0]).toMatchObject({
      packageName: "@ai-workspace-lab/dsh-release-orchestrator",
      version: "0.2.5",
      versionSource: "npm",
    });
    expect(resolved[1]).toMatchObject({
      packageName: "@ai-workspace-lab/release-orchestrator-core",
      version: subset[1].fallbackVersion,
      versionSource: "fallback",
    });
  });
});
