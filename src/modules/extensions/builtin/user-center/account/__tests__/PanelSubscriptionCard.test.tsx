import React from "react";
import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import PanelSubscriptionCard, {
  resolveActiveStoreProvider,
} from "../PanelSubscriptionCard";

vi.mock("@/components/common/BoundaryLink", () => ({
  default: ({ children, ...props }: { children: React.ReactNode }) => (
    <a {...props}>{children}</a>
  ),
}));

const future = new Date(Date.now() + 30 * 86_400_000).toISOString();
const usage = {
  accountUuid: "a",
  totalBytes: 0,
  currentPlan: { displayName: "Pro" },
} as never;

describe("PanelSubscriptionCard", () => {
  it("shows the synced Apple App Store subscription", () => {
    const records = [
      {
        id: "1",
        provider: "apple",
        kind: "subscription",
        status: "active",
        meta: { expiresAt: future },
      },
    ];
    render(<PanelSubscriptionCard records={records} usageSummary={usage} zh />);
    expect(screen.getByText("Pro")).toBeInTheDocument();
    expect(screen.getByText("订阅有效")).toBeInTheDocument();
    expect(screen.getByText("由 Apple App Store 订阅与管理")).toBeInTheDocument();
    expect(screen.getByText(/设置 → Apple 账户 → 订阅/)).toBeInTheDocument();
    expect(
      screen.getByRole("link", { name: "查看订阅详情" }),
    ).toHaveAttribute("href", "/panel/subscription");
    expect(resolveActiveStoreProvider(records)).toBe("apple");
  });

  it("labels active Stripe subscriptions as web-only", () => {
    render(
      <PanelSubscriptionCard
        records={[
          { id: "2", provider: "stripe", kind: "subscription", status: "active" },
        ]}
        usageSummary={usage}
        zh={false}
      />,
    );
    expect(screen.getByText("Web subscription (Stripe)")).toBeInTheDocument();
    expect(screen.getByText(/do not sync to App Store/)).toBeInTheDocument();
    expect(screen.queryByText(/Managed via/)).toBeNull();
  });

  it("ignores expired store records", () => {
    expect(
      resolveActiveStoreProvider([
        {
          id: "3",
          provider: "google_play",
          status: "active",
          meta: { expiresAt: new Date(Date.now() - 1000).toISOString() },
        },
      ]),
    ).toBeNull();
  });

  it("shows an active free-trial badge for whitelist plans without a billing record", () => {
    render(
      <PanelSubscriptionCard
        records={[]}
        usageSummary={{
          accountUuid: "wl-1",
          totalBytes: 0,
          periodEnd: "2027-01-01T00:00:00.000Z",
          planAssignmentStatus: "assigned",
          isWhitelistFree: true,
          networkAccessState: "active",
          currentPlan: {
            planId: "WHITELIST-FREE",
            displayName: "白名单免费体验组",
            packageName: "whitelist",
            maxTrafficBytes: 50 * 1024 ** 3,
            unlimited: false,
            assigned: true,
            source: "account_entitlement",
          },
        }}
        zh
      />,
    );

    expect(screen.getByText("白名单免费体验组")).toBeInTheDocument();
    expect(screen.getByText("免费体验有效")).toBeInTheDocument();
    expect(screen.queryByText("无有效订阅")).toBeNull();
  });

  it("shows Free trial active in English for whitelist plans without a billing record", () => {
    render(
      <PanelSubscriptionCard
        records={[]}
        usageSummary={{
          accountUuid: "wl-2",
          totalBytes: 0,
          periodEnd: "2027-01-01T00:00:00.000Z",
          currentPlan: {
            displayName: "白名单免费体验组",
          },
        } as never}
        zh={false}
      />,
    );

    expect(screen.getByText("Free trial active")).toBeInTheDocument();
    expect(screen.queryByText("No active subscription")).toBeNull();
  });

  it("shows Trial active for one-time trial plans without a billing record", () => {
    render(
      <PanelSubscriptionCard
        records={[]}
        usageSummary={{
          accountUuid: "trial-1",
          totalBytes: 0,
          periodEnd: future,
          planAssignmentStatus: "assigned",
          isOneTimeTrial: true,
          networkAccessState: "active",
          currentPlan: {
            planId: "TRIAL-5GB-ONCE",
            displayName: "5 GB Trial",
            packageName: "trial",
            maxTrafficBytes: 5 * 1024 ** 3,
            unlimited: false,
            assigned: true,
            source: "account_entitlement",
          },
        }}
        zh={false}
      />,
    );

    expect(screen.getByText("Trial active")).toBeInTheDocument();
    expect(screen.queryByText("No active subscription")).toBeNull();
  });

  it("shows No active subscription when there is genuinely no assigned plan", () => {
    const { rerender } = render(
      <PanelSubscriptionCard records={[]} usageSummary={undefined} zh />,
    );
    expect(screen.getByText("无有效订阅")).toBeInTheDocument();

    rerender(
      <PanelSubscriptionCard
        records={[]}
        usageSummary={{
          accountUuid: "unassigned-1",
          totalBytes: 0,
          planAssignmentStatus: "unassigned",
          currentPlan: {
            planId: "FREE",
            displayName: "Free",
            packageName: "free",
            maxTrafficBytes: 5 * 1024 ** 3,
            unlimited: false,
            assigned: false,
            source: "local_catalog_default",
          },
        }}
        zh
      />,
    );
    expect(screen.getByText("无有效订阅")).toBeInTheDocument();
  });

  it("shows exhausted or expired states instead of active when trial/plan is unusable", () => {
    const { rerender } = render(
      <PanelSubscriptionCard
        records={[]}
        usageSummary={{
          accountUuid: "trial-exp",
          totalBytes: 5 * 1024 ** 3,
          periodEnd: future,
          planAssignmentStatus: "assigned",
          networkAccessState: "paused",
          networkAccessReason: "trial_exhausted",
          currentPlan: {
            planId: "TRIAL-5GB-ONCE",
            displayName: "一次性 5GB 体验",
            packageName: "trial",
            maxTrafficBytes: 5 * 1024 ** 3,
            unlimited: false,
            assigned: true,
            source: "account_entitlement",
          },
        }}
        zh
      />,
    );
    expect(screen.getByText("体验已用尽")).toBeInTheDocument();

    rerender(
      <PanelSubscriptionCard
        records={[]}
        usageSummary={{
          accountUuid: "wl-expired",
          totalBytes: 0,
          periodEnd: new Date(Date.now() - 86_400_000).toISOString(),
          planAssignmentStatus: "assigned",
          isWhitelistFree: true,
          currentPlan: {
            planId: "WHITELIST-FREE",
            displayName: "白名单免费体验组",
            packageName: "whitelist",
            maxTrafficBytes: 50 * 1024 ** 3,
            unlimited: false,
            assigned: true,
            source: "account_entitlement",
          },
        }}
        zh
      />,
    );
    expect(screen.getByText("已到期")).toBeInTheDocument();
  });
});
