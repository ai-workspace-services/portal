import React from "react";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import {
  NodesTable,
  OnboardingProgress,
  QuotaCard,
  VlessConnectionCard,
} from "./AccountPanels";
import type { RegionalPool } from "../../lib/regionalPools";
import type { VlessNode } from "../../lib/vless";

const { toDataURLMock } = vi.hoisted(() => ({
  toDataURLMock: vi.fn(() => Promise.resolve("data:image/png;base64,test")),
}));

vi.mock("next/image", () => ({
  default: () => null,
}));

vi.mock("qrcode", () => ({
  toDataURL: toDataURLMock,
}));

describe("QuotaCard", () => {
  it("shows missing policy and no collection without a fabricated zero-second delay", () => {
    render(
      <QuotaCard
        zh
        usage={{
          accountUuid: "missing",
          totalBytes: 0,
          networkAccessState: "active",
          syncDelaySeconds: 0,
          lastBucketAt: null,
        }}
        policy={null}
      />,
    );
    expect(screen.getByText("策略未生成")).toBeInTheDocument();
    expect(screen.getByText("暂无采集记录")).toBeInTheDocument();
    expect(screen.queryByText("正常")).not.toBeInTheDocument();
    expect(screen.queryByText("~0 s")).not.toBeInTheDocument();
  });

  it("shows a configuration-sync pause when monthly quota is exhausted", () => {
    render(
      <QuotaCard
        zh
        usage={{
          accountUuid: "account-1",
          totalBytes: 1024,
          includedQuotaBytes: 1024,
          remainingIncludedQuota: 0,
          usedBytes: 1024,
          usagePercent: 100,
          quotaExhausted: true,
          networkAccessState: "paused",
          networkAccessReason: "quota_exhausted",
          billingProfile: { packageName: "default" },
        }}
      />,
    );

    expect(screen.getByText("已暂停 · 配额用尽")).toBeInTheDocument();
    expect(screen.getByRole("status")).toHaveTextContent(
      "本月配额已用尽，用户配置同步已暂停。可通过升级套餐恢复；新套餐支付成功并生效后，按新额度恢复访问。配额续期或调整后也会自动恢复。",
    );
  });

  it("keeps active accounts in the normal state", () => {
    render(
      <QuotaCard
        zh
        policy={{
          accountUuid: "account-2",
          preferredStrategy: "ewma",
          eligibleNodeGroups: ["shared"],
          expiresAt: new Date(Date.now() + 3600000).toISOString(),
        }}
        usage={{
          accountUuid: "account-2",
          totalBytes: 512,
          lastBucketAt: new Date().toISOString(),
          syncDelaySeconds: 1,
          includedQuotaBytes: 1024,
          remainingIncludedQuota: 512,
          usedBytes: 512,
          usagePercent: 50,
          quotaExhausted: false,
          networkAccessState: "active",
          networkAccessReason: "",
        }}
      />,
    );

    expect(screen.getByText("正常")).toBeInTheDocument();
    expect(screen.queryByRole("status")).not.toBeInTheDocument();
  });

  it("shows the catalog Free maximum as reference without assigning it to a legacy account", () => {
    render(
      <QuotaCard
        zh
        usage={{
          accountUuid: "account-default",
          totalBytes: 0,
          includedQuotaBytes: 0,
          remainingIncludedQuota: 0,
          usedBytes: 0,
          usagePercent: 0,
          planAssignmentStatus: "unassigned",
          defaultPlan: {
            planId: "FREE",
            displayName: "Free",
            packageName: "free",
            maxTrafficBytes: 5 * 1024 * 1024 * 1024,
            quotaCycle: "natural_month",
            unlimited: false,
            assigned: false,
            source: "local_catalog_default",
          },
        }}
      />,
    );

    expect(
      screen.getByText("套餐 Free（默认参考） · 最大流量 5 GB / 月 · 自然月"),
    ).toBeInTheDocument();
    expect(screen.getByText("未分配 · 5 GB 默认额度参考")).toBeInTheDocument();
    expect(screen.queryByText("0 B / 5 GB")).not.toBeInTheDocument();
  });

  it("shows an assigned Plus plan's maximum from the API", () => {
    render(
      <QuotaCard
        zh
        usage={{
          accountUuid: "account-plus",
          totalBytes: 1024 * 1024 * 1024,
          includedQuotaBytes: 20 * 1024 * 1024 * 1024,
          remainingIncludedQuota: 19 * 1024 * 1024 * 1024,
          usedBytes: 1024 * 1024 * 1024,
          usagePercent: 5,
          planAssignmentStatus: "assigned",
          currentPlan: {
            planId: "PLUS",
            displayName: "Plus",
            packageName: "plus",
            maxTrafficBytes: 20 * 1024 * 1024 * 1024,
            catalogMaxTrafficBytes: 20 * 1024 * 1024 * 1024,
            quotaCycle: "natural_month",
            unlimited: false,
            assigned: true,
            source: "account_entitlement",
          },
        }}
      />,
    );

    expect(
      screen.getByText("套餐 Plus · 最大流量 20 GB / 月 · 自然月"),
    ).toBeInTheDocument();
    expect(screen.getByText("1 GB / 20 GB")).toBeInTheDocument();
  });

  it("renders separate High-speed and VPS meters for dual-bucket Pro plans and notifies when only high-speed quota is exhausted", () => {
    const gib = 1024 * 1024 * 1024;
    render(
      <QuotaCard
        zh
        usage={{
          accountUuid: "account-pro",
          totalBytes: 40 * gib,
          includedQuotaBytes: 50 * gib,
          remainingIncludedQuota: 40 * gib,
          usedBytes: 10 * gib,
          usagePercent: 20,
          highSpeedQuotaBytes: 30 * gib,
          remainingHighSpeedQuota: 0,
          highSpeedUsedBytes: 30 * gib,
          highSpeedUsagePercent: 100,
          highSpeedQuotaExhausted: true,
          vpsQuotaBytes: 50 * gib,
          remainingVpsQuota: 40 * gib,
          vpsUsedBytes: 10 * gib,
          vpsUsagePercent: 20,
          vpsQuotaExhausted: false,
          quotaExhausted: false,
          planAssignmentStatus: "assigned",
          currentPlan: {
            planId: "PRO-MONTHLY-V2",
            displayName: "Pro 月付",
            packageName: "pro",
            maxTrafficBytes: 50 * gib,
            catalogMaxTrafficBytes: 50 * gib,
            quotaCycle: "natural_month",
            unlimited: false,
            assigned: true,
            source: "account_entitlement",
          },
        }}
      />,
    );

    expect(
      screen.getByLabelText("高速流量 (Pro-EC2-Pool) · 30 GB / 30 GB"),
    ).toBeInTheDocument();
    expect(
      screen.getByLabelText("VPS 流量 (Media-Pool) · 10 GB / 50 GB"),
    ).toBeInTheDocument();
    expect(
      screen.getByText("剩余 高速 0 B · VPS 40 GB"),
    ).toBeInTheDocument();
    expect(screen.getByRole("status")).toHaveTextContent(
      "高速流量（Pro-EC2-Pool）已用尽，VPS 流量（Media-Pool）仍可继续使用。",
    );
  });

  it("shows unlimited internal plans without rendering a zero-byte cap", () => {
    render(
      <QuotaCard
        zh
        usage={{
          accountUuid: "account-beta",
          totalBytes: 1024,
          includedQuotaBytes: 0,
          remainingIncludedQuota: 0,
          usedBytes: 1024,
          usagePercent: 0,
          planAssignmentStatus: "assigned",
          currentPlan: {
            planId: "UNLIMITED-BETA",
            displayName: "无限制（内测）",
            packageName: "unlimited-beta",
            maxTrafficBytes: 0,
            catalogMaxTrafficBytes: 0,
            quotaCycle: "none",
            unlimited: true,
            assigned: true,
            source: "account_entitlement",
          },
        }}
      />,
    );

    expect(screen.getAllByText(/无限制/).length).toBeGreaterThan(0);
    expect(screen.queryByText(/0 B/)).not.toBeInTheDocument();
  });

  it("builds the subscription with the reported regional entry", async () => {
    render(
      <VlessConnectionCard
        proxyUuid="11111111-1111-4111-8111-111111111111"
        nodes={[
          {
            name: "US-XHTTP",
            address: "us.entry.example",
            region: "us-ca",
            pool_count: 1,
            open_to_users: true,
            port: 443,
            transport: "xhttp",
            uri_scheme_xhttp:
              "vless://${UUID}@${DOMAIN}:443?type=xhttp&sni=${SNI}#${TAG}",
          },
        ]}
        zh
      />,
    );

    expect(screen.getByText("VLESS 连接")).toBeInTheDocument();
    await waitFor(() => {
      expect(toDataURLMock).toHaveBeenCalledWith(
        expect.stringContaining("@us.entry.example"),
        expect.any(Object),
      );
    });
  });
});

describe("NodesTable resource groups", () => {
  it("separates shared public pools from team-only pools", () => {
    const pool = (entry: string): RegionalPool => ({
      key: entry,
      code: "tw",
      shortCode: "TW",
      zhName: "台湾",
      enName: "Taiwan",
      entry,
      poolCount: 1,
      openToUsers: false,
    });

    render(
      <NodesTable
        zh
        pools={[
          {
            ...pool("agent-team-selfhost-uat.onwalk.net"),
            resourceClass: "team",
            teamId: "alpha",
          },
          {
            ...pool("agent-shared-selfhost-uat.onwalk.net"),
            resourceClass: "shared",
          },
        ]}
      />,
    );

    expect(screen.getByText("shared · Free + Plus + Pro")).toBeInTheDocument();
    expect(screen.getByText("team · Team · alpha")).toBeInTheDocument();
    expect(
      screen.getByText("agent-shared-selfhost-uat.onwalk.net"),
    ).toBeInTheDocument();
    expect(
      screen.getByText("agent-team-selfhost-uat.onwalk.net"),
    ).toBeInTheDocument();
  });
});

describe("VlessConnectionCard region selector", () => {
  const regionalNode = (shortCode: string): VlessNode => ({
    name: `${shortCode}-XHTTP`,
    address: `${shortCode.toLowerCase()}.entry.example`,
    region: shortCode.toLowerCase(),
    pool_count: 1,
    open_to_users: true,
    port: 443,
    transport: "xhttp",
    uri_scheme_xhttp:
      "vless://${UUID}@${DOMAIN}:443?type=xhttp&sni=${SNI}#${TAG}",
  });

  const renderWithRegions = (shortCodes: string[]) =>
    render(
      <VlessConnectionCard
        proxyUuid="11111111-1111-4111-8111-111111111111"
        nodes={shortCodes.map(regionalNode)}
        zh
      />,
    );

  it("uses a dropdown once a fourth region would wrap the pill row", () => {
    renderWithRegions(["JP", "US", "HK", "PH"]);

    const select = screen.getByRole("combobox", { name: "选择节点区域" });
    expect(select).toBeInTheDocument();
    expect(
      screen.getAllByRole("option").map((option) => option.textContent),
    ).toEqual([
      "HK · hk.entry.example",
      "JP · jp.entry.example",
      "PH · ph.entry.example",
      "US · us.entry.example",
    ]);
    // The pills and the select are alternatives, never both at once.
    expect(screen.queryByRole("button", { name: "HK 区域" })).toBeNull();
  });

  it("distinguishes nodes in the same region and updates the selected URI", async () => {
    const first = regionalNode("JP");
    const second = { ...first, address: "jp-second.entry.example" };
    render(
      <VlessConnectionCard
        proxyUuid="11111111-1111-4111-8111-111111111111"
        nodes={[first, second]}
        zh
      />,
    );
    const select = screen.getByRole("combobox", { name: "选择节点区域" });
    expect(screen.getByRole("group", { name: "日本" })).toBeInTheDocument();
    expect(
      screen.getAllByRole("option").map((option) => option.textContent),
    ).toEqual(["JP · jp-second.entry.example", "JP · jp.entry.example"]);
    fireEvent.change(select, {
      target: {
        value: (
          screen.getByRole("option", {
            name: "JP · jp.entry.example",
          }) as HTMLOptionElement
        ).value,
      },
    });
    await waitFor(() =>
      expect(toDataURLMock).toHaveBeenLastCalledWith(
        expect.stringContaining("@jp.entry.example:443"),
        expect.anything(),
      ),
    );
    expect(screen.getByText("jp.entry.example")).toBeInTheDocument();
  });

  it("keeps pills while the regions still fit on one row", () => {
    renderWithRegions(["JP", "US", "HK"]);

    expect(screen.queryByRole("combobox")).toBeNull();
    expect(screen.getByRole("button", { name: "HK 区域" })).toBeInTheDocument();
  });
});

describe("VlessConnectionCard availability", () => {
  it("hides stale credentials and QR while access is paused", () => {
    const { rerender } = render(
      <VlessConnectionCard proxyUuid="test-user" nodes={[]} zh accessPaused />,
    );
    expect(screen.getByText("连接已暂停")).toBeInTheDocument();
    expect(screen.queryByAltText("VLESS 订阅二维码")).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "复制订阅链接" })).toBeDisabled();
    expect(
      screen.queryByText(/当前暂无已开放的区域入口/),
    ).not.toBeInTheDocument();
    rerender(<VlessConnectionCard proxyUuid="test-user" nodes={[]} zh />);
    expect(screen.queryByText("连接已暂停")).not.toBeInTheDocument();
  });
  it("explains why no QR exists and recovers when an open region arrives", async () => {
    const { rerender } = render(
      <VlessConnectionCard proxyUuid="test-user" nodes={[]} zh />,
    );
    expect(screen.getByRole("status")).toHaveTextContent(
      "当前暂无已开放的区域入口",
    );
    expect(screen.getByRole("button", { name: "复制订阅链接" })).toBeDisabled();
    rerender(
      <VlessConnectionCard
        proxyUuid="test-user"
        nodes={[
          {
            name: "SG-XHTTP",
            address: "sg-xconnect.onwalk.net",
            port: 443,
            transport: "xhttp",
            region: "sg",
            pool_count: 1,
            open_to_users: true,
            uri_scheme_xhttp:
              "vless://${UUID}@${DOMAIN}:443?type=xhttp&sni=${SNI}#${TAG}",
          },
        ]}
        zh
      />,
    );
    await waitFor(() =>
      expect(
        screen.getByRole("button", { name: "复制订阅链接" }),
      ).toBeEnabled(),
    );
    expect(screen.queryByRole("status")).toBeNull();
    expect(toDataURLMock).toHaveBeenCalledWith(
      expect.stringContaining("@sg-xconnect.onwalk.net:443"),
      expect.any(Object),
    );
  });
});

describe("VlessConnectionCard JP05 advanced options", () => {
  const uuid = "11111111-1111-4111-8111-111111111111";
  const address = "jp-xconnect-05.svc.plus";
  const reality = `vless://${uuid}@${address}:443?type=raw&security=reality&sni=example.com&pbk=test&flow=xtls-rprx-vision`;
  const encrypted = `vless://${uuid}@${address}:443?type=xhttp&security=tls&path=%2Fsplit&flow=xtls-rprx-vision&encryption=mlkem768x25519plus.native.0rtt.test`;
  const standard: VlessNode = {
    name: "JP05",
    address,
    region: "jpn-tky",
    pool_count: 1,
    open_to_users: true,
    port: 1443,
    transport: "tcp",
    uri_scheme_xhttp:
      "vless://${UUID}@${DOMAIN}:443?type=xhttp&path=${PATH}&sni=${SNI}",
  };
  const node: VlessNode = {
    ...standard,
    connection_profiles: [
      { kind: "raw-reality-vision", uri: reality },
      { kind: "xhttp-encryption-vision", uri: encrypted },
    ],
  };

  it.each([false, true])("preserves standard by default with mobile=%s", async (mobile) => {
    const card = (nodes: VlessNode[], accountId = "account-a") => (
      <VlessConnectionCard accountId={accountId} proxyUuid={uuid} nodes={nodes} zh mobile={mobile} />
    );
    const expectQr = (value: string) =>
      expect(toDataURLMock).toHaveBeenLastCalledWith(expect.stringMatching(new RegExp("^" + value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&") + "(#.*)?$")), expect.any(Object));
    const { rerender } = render(card([node]));
    const standardUri = `vless://${uuid}@${address}:443?type=xhttp&path=%2Fsplit&sni=${address}&host=${address}`;
    await waitFor(() => expectQr(standardUri));

    fireEvent.click(screen.getByText(/高级选型/));
    expect(screen.getByText(/旧版 XConnect 请使用 XHTTP/)).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "RAW + REALITY + Vision" }));
    await waitFor(() => expectQr(reality));
    fireEvent.click(screen.getByRole("button", { name: "XHTTP + TLS + VLESS Encryption + Vision" }));
    await waitFor(() => expectQr(encrypted));

    rerender(card([standard]));
    await waitFor(() => expectQr(standardUri));
    expect(screen.queryByText(/高级选型/)).not.toBeInTheDocument();
    rerender(card([node]));
    fireEvent.click(screen.getByText(/高级选型/));
    expect(screen.getByRole("button", { name: "XHTTP + TLS" })).toHaveAttribute("aria-pressed", "true");

    fireEvent.click(screen.getByRole("button", { name: "RAW + REALITY + Vision" }));
    await waitFor(() => expectQr(reality));
    rerender(card([node], "account-b"));
    await waitFor(() => expectQr(standardUri));
    expect(screen.getByRole("button", { name: "XHTTP + TLS" })).toHaveAttribute("aria-pressed", "true");
  });
});

describe("OnboardingProgress meter tone", () => {
  it.each([false, true])("uses success tone (never danger) when 3/3 steps are complete with mobile=%s", (mobile) => {
    render(
      <OnboardingProgress
        zh
        mobile={mobile}
        onSetupMfa={vi.fn()}
        state={{
          emailVerified: true,
          mfaEnabled: true,
          mfaPending: false,
          credentialsReady: true,
          connectionVerified: true,
        }}
      />,
    );

    expect(screen.getByText("3 / 3")).toBeInTheDocument();
    const bar = screen.getByRole("progressbar", { name: "账户设置进度" });
    expect(bar).toHaveAttribute("aria-valuenow", "100");
    expect(bar).toHaveClass("xds-is-success");
    expect(bar).not.toHaveClass("xds-is-danger");
    expect(bar).not.toHaveClass("xds-is-warning");
  });

  it("uses primary tone (not success, warning, or danger) while setup is in progress", () => {
    render(
      <OnboardingProgress
        zh
        onSetupMfa={vi.fn()}
        state={{
          emailVerified: true,
          mfaEnabled: false,
          mfaPending: false,
          credentialsReady: false,
          connectionVerified: false,
        }}
      />,
    );

    expect(screen.getByText("1 / 3")).toBeInTheDocument();
    const bar = screen.getByRole("progressbar", { name: "账户设置进度" });
    expect(bar).not.toHaveClass("xds-is-success");
    expect(bar).not.toHaveClass("xds-is-danger");
    expect(bar).not.toHaveClass("xds-is-warning");
  });
});

describe("VlessConnectionCard mobile touch targets", () => {
  it("renders a full-width >=44px primary action button on mobile", async () => {
    render(
      <VlessConnectionCard
        mobile
        proxyUuid="11111111-1111-4111-8111-111111111111"
        nodes={[
          {
            name: "US-XHTTP",
            address: "us.entry.example",
            region: "us-ca",
            pool_count: 1,
            open_to_users: true,
            port: 443,
            transport: "xhttp",
            uri_scheme_xhttp:
              "vless://${UUID}@${DOMAIN}:443?type=xhttp&sni=${SNI}#${TAG}",
          },
        ]}
        zh
      />,
    );

    const copyButton = screen.getByRole("button", { name: "复制订阅链接" });
    expect(copyButton).toHaveClass("min-h-12", "w-full");
    expect(copyButton).not.toHaveClass("xds-btn-sm");
  });
});
