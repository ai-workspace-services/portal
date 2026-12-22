import React from "react";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { SWRConfig } from "swr";
import { afterEach, describe, expect, it, vi } from "vitest";
import { BillingOperationsOverview } from "../components/OpsAccountTriage";

vi.mock("next/link", () => ({
  default: ({
    href,
    children,
    className,
  }: {
    href: string;
    children: React.ReactNode;
    className?: string;
  }) => (
    <a href={href} className={className}>
      {children}
    </a>
  ),
}));

afterEach(() => {
  vi.restoreAllMocks();
});

describe("BillingOperationsOverview App IAP audit", () => {
  it("lists App IAP subscriptions and triggers reconcile-subscriptions on audit click", async () => {
    const fetchMock = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input);
      if (url.endsWith("/api/auth/admin/billing/ledger")) {
        return new Response(
          JSON.stringify({
            items: [
              {
                paymentReference: "apple:Sandbox:orig-1",
                accountId: "user-apple-1",
                accountEmail: "iap@example.invalid",
                provider: "apple",
                exceptionType: "App 订阅未放行",
                ledgerStatus: "权益未同步",
                processingStatus: "pending",
                updatedAt: "2026-12-22T08:00:00Z",
              },
            ],
            appSubscriptions: [
              {
                subscriptionId: "sub-apple-1",
                accountId: "user-apple-1",
                accountEmail: "iap@example.invalid",
                provider: "apple",
                environment: "Sandbox",
                planId: "PRO-MONTHLY-V2",
                transactionId: "2000001282201136",
                externalId: "apple:Sandbox:orig-1",
                status: "active",
                granted: false,
                proxyAccessState: "paused",
                expiresAt: "2026-12-23T07:53:10Z",
                auditStatus: "exception_ungranted",
                updatedAt: "2026-12-22T08:00:00Z",
              },
            ],
            pendingApprovals: [
              {
                title: "App 内置订阅待复核",
                target: "iap@example.invalid",
                requestedBy: "apple",
                createdAt: "2026-12-22T08:00:00Z",
              },
            ],
            cashflow: { collected: 0, credited: 0, refunded: 0, chargedOut: 0, unposted: 0, reconciliationRate: 100 },
          }),
          { status: 200, headers: { "Content-Type": "application/json" } },
        );
      }
      if (url.includes("/api/auth/admin/billing/reconciliation")) {
        return new Response(
          JSON.stringify({
            items: [],
            summary: { totalCount: 0, byProfile: {}, byTag: {} },
          }),
          { status: 200, headers: { "Content-Type": "application/json" } },
        );
      }
      if (
        url.endsWith("/api/auth/admin/billing/accounts/user-apple-1/reconcile-subscriptions") &&
        init?.method === "POST"
      ) {
        return new Response(JSON.stringify({ ok: true, accountUuid: "user-apple-1" }), {
          status: 200,
          headers: { "Content-Type": "application/json" },
        });
      }
      return new Response("{}", { status: 404 });
    });
    vi.stubGlobal("fetch", fetchMock);

    render(
      <SWRConfig value={{ provider: () => new Map() }}>
        <BillingOperationsOverview />
      </SWRConfig>,
    );

    await waitFor(() => {
      expect(screen.getByText("App 端内置订阅审核")).toBeInTheDocument();
      expect(screen.getByText("2000001282201136")).toBeInTheDocument();
      expect(screen.getByText("待复核同步")).toBeInTheDocument();
    });

    fireEvent.click(screen.getByRole("button", { name: "App 内置订阅 (Apple / Play)" }));
    await waitFor(() => {
      expect(
        fetchMock.mock.calls.some(([u]) =>
          String(u).includes("/api/auth/admin/billing/reconciliation?stripeProfile=app"),
        ),
      ).toBe(true);
    });

    fireEvent.click(screen.getByRole("button", { name: "复核同步" }));
    await waitFor(() => {
      expect(
        fetchMock.mock.calls.some(
          ([u, init]) =>
            String(u).endsWith("/api/auth/admin/billing/accounts/user-apple-1/reconcile-subscriptions") &&
            init?.method === "POST",
        ),
      ).toBe(true);
      expect(screen.getByText("已完成复核同步：iap@example.invalid")).toBeInTheDocument();
    });
  });
});
