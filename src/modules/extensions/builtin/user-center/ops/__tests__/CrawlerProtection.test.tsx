import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import {
  ANTHROPIC_BLOCKED_AGENTS,
  VISIBLE_SEARCH_AND_AI_AGENTS,
} from "@/lib/seoHostPolicy";
import AiBotPolicyCenter from "../components/AiBotPolicyCenter";
import CrawlerProtection from "../components/CrawlerProtection";

describe("AiBotPolicyCenter / CrawlerProtection", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  function createFetchMock() {
    let baselineCalls = 0;
    const fetchMock = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input);
      if (url.includes("/api/ops/ai-bot-policy/baseline")) {
        baselineCalls += 1;
        return new Response(
          JSON.stringify({
            ok: true,
            checkedAt: "2026-12-16T02:00:00.000Z",
            sites: [
              {
                domain: "xworktech.com",
                robotsStatus: 200,
                cloudflareManagedRobots: false,
                missingAnthropicUas: [],
                anthropicBlockedAll: true,
                sitemaps: ["https://xworktech.com/sitemap.xml"],
                llmsTxtOk: true,
                llmsTxtStatus: 200,
                canonical: "https://xworktech.com/",
                canonicalMatchesSelf: true,
                leaksConsoleDomain: false,
                jsonLdTypes: ["Organization", "WebSite"],
              },
              {
                domain: "www.svc.plus",
                robotsStatus: 200,
                cloudflareManagedRobots: true,
                missingAnthropicUas: ["Claude-Agent"],
                anthropicBlockedAll: false,
                sitemaps: ["https://www.svc.plus/sitemap.xml"],
                llmsTxtOk: false,
                llmsTxtStatus: 404,
                canonical: "https://console.svc.plus/",
                canonicalMatchesSelf: false,
                leaksConsoleDomain: true,
                jsonLdTypes: ["WebSite"],
              },
              {
                domain: "xconnect.svc.plus",
                robotsStatus: 200,
                cloudflareManagedRobots: false,
                missingAnthropicUas: [],
                anthropicBlockedAll: true,
                sitemaps: ["https://xconnect.svc.plus/sitemap.xml"],
                llmsTxtOk: true,
                llmsTxtStatus: 200,
                canonical: "https://xconnect.svc.plus/",
                canonicalMatchesSelf: true,
                leaksConsoleDomain: false,
                jsonLdTypes: ["SoftwareApplication"],
              },
            ],
            baselineCalls,
          }),
          { status: 200 },
        );
      }
      if (url.includes("/api/ops/ai-bot-policy/providers")) {
        return new Response(
          JSON.stringify({
            providers: [
              {
                id: "cloudflare-default",
                type: "cloudflare",
                name: "Cloudflare WAF",
                enabled: true,
                builtIn: true,
                domain: "www.svc.plus",
                planTier: "free",
                credentialSource: "env",
                hasSecret: true,
                capabilities: {
                  supportsObserveMode: false,
                  supportsChallengeMode: true,
                  supportsZoneDiscovery: true,
                  supportsRemoteStatus: true,
                },
                updatedAt: new Date().toISOString(),
              },
            ],
          }),
          { status: 200 },
        );
      }
      if (url.includes("/api/ops/ai-bot-policy/publish") && init?.method === "POST") {
        const body = JSON.parse(String(init.body || "{}")) as {
          domain: string;
          mode: string;
          bots: string[];
        };
        return new Response(
          JSON.stringify({
            ok: true,
            providerId: "cloudflare-default",
            providerType: "cloudflare",
            domain: body.domain,
            mode: body.mode,
            appliedAction:
              body.mode === "challenge" ? "managed_challenge" : "block",
            ruleId: "rule-1",
            expression: 'http.user_agent contains "ClaudeBot"',
            message: "已下发到 Cloudflare",
            syncedAt: new Date().toISOString(),
          }),
          { status: 200 },
        );
      }
      return new Response("{}", { status: 404 });
    });
    return fetchMock;
  }

  it("renders all 3 policy sections, baseline alerts, locked agents, secret autocomplete=off, and publishes WAF rules", async () => {
    const fetchMock = createFetchMock();
    vi.stubGlobal("fetch", fetchMock);

    render(<CrawlerProtection />);

    // Section 1: 3 site cards & Cloudflare Managed robots.txt warning
    await waitFor(() => {
      expect(
        screen.getByText(/检测到 Cloudflare Managed robots\.txt 覆盖源站配置/),
      ).toBeTruthy();
    });
    expect(screen.getAllByText("xworktech.com").length).toBeGreaterThan(0);
    expect(screen.getAllByText("www.svc.plus").length).toBeGreaterThan(0);
    expect(screen.getAllByText("xconnect.svc.plus").length).toBeGreaterThan(0);
    expect(screen.getByText(/缺少：Claude-Agent/)).toBeTruthy();
    expect(screen.getByText(/告警：指向 console\.svc\.plus/)).toBeTruthy();
    expect(screen.getByText("Organization")).toBeTruthy();
    expect(screen.getByText("SoftwareApplication")).toBeTruthy();

    // Refresh baseline inspection
    fireEvent.click(screen.getByRole("button", { name: /重新巡检/ }));
    await waitFor(() => {
      const baselineFetches = fetchMock.mock.calls.filter(([u]) =>
        String(u).includes("/api/ops/ai-bot-policy/baseline"),
      );
      expect(baselineFetches.length).toBe(2);
    });

    // Section 2: Locked visible search/AI allowlist
    for (const agent of VISIBLE_SEARCH_AND_AI_AGENTS) {
      expect(screen.getByText(agent)).toBeTruthy();
    }

    // Section 3: Locked 4 Anthropic UAs
    for (const bot of ANTHROPIC_BLOCKED_AGENTS) {
      const checkbox = screen.getByLabelText(
        `${bot}（强制拦截）`,
      ) as HTMLInputElement;
      expect(checkbox.checked).toBe(true);
      expect(checkbox.disabled).toBe(true);
    }

    // Quick domain fill button & default mode = block
    const modeSelect = screen.getByLabelText(/执行模式/) as HTMLSelectElement;
    expect(modeSelect.value).toBe("block");

    fireEvent.click(screen.getByRole("button", { name: "xconnect.svc.plus" }));
    expect(screen.getByDisplayValue("xconnect.svc.plus")).toBeTruthy();

    // Provider form secret input has autoComplete="off"
    fireEvent.click(screen.getByRole("button", { name: "配置 Provider" }));
    fireEvent.change(screen.getByLabelText(/凭据来源/), {
      target: { value: "custom" },
    });
    const secretInput = screen.getByLabelText(
      /Cloudflare API Token/,
    ) as HTMLInputElement;
    expect(secretInput.getAttribute("autocomplete")).toBe("off");

    // Switch mode and publish
    fireEvent.change(modeSelect, { target: { value: "challenge" } });
    const publishBtn = screen.getByRole("button", { name: "下发规则到 WAF" });
    fireEvent.click(publishBtn);

    await waitFor(() => {
      expect(screen.getByText(/已下发到 Cloudflare/)).toBeTruthy();
    });

    const publishCall = fetchMock.mock.calls.find(([u]) =>
      String(u).includes("/api/ops/ai-bot-policy/publish"),
    );
    expect(publishCall).toBeTruthy();
    const sentBody = JSON.parse(String(publishCall?.[1]?.body || "{}")) as {
      domain: string;
      mode: string;
      bots: string[];
    };
    expect(sentBody.domain).toBe("xconnect.svc.plus");
    expect(sentBody.mode).toBe("challenge");
    for (const bot of ANTHROPIC_BLOCKED_AGENTS) {
      expect(sentBody.bots).toContain(bot);
    }
  });

  it("re-exports AiBotPolicyCenter from CrawlerProtection", () => {
    expect(CrawlerProtection).toBe(AiBotPolicyCenter);
  });
});
