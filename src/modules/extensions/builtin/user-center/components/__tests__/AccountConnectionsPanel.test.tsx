import React from "react";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { SWRConfig } from "swr";
import { describe, expect, it, vi } from "vitest";

import AccountConnectionsPanel from "../AccountConnectionsPanel";
import { fetchAgentNodes } from "../../lib/fetchAgentNodes";
import type { VlessNode } from "../../lib/vless";

vi.mock("@i18n/LanguageProvider", () => ({
  useLanguage: () => ({ language: "zh" }),
}));

vi.mock("../../lib/fetchAgentNodes", () => ({
  fetchAgentNodes: vi.fn(),
}));

vi.mock("../VlessQrCard", () => ({
  default: () => <div data-testid="vless-qr-card">VLESS QR</div>,
}));

const mockedFetch = vi.mocked(fetchAgentNodes);
const nodes: VlessNode[] = [
  {
    name: "JP-XHTTP.SVC.PLUS",
    address: "jp-xhttp.svc.plus",
    server_name: "jp-xhttp.svc.plus",
    transport: "xhttp",
    port: 443,
    xhttp_port: 443,
    tcp_port: 1443,
    protocols: ["VLESS"],
  },
  {
    name: "Internal Agents (Shared Token)",
    address: "internal.svc.plus",
    transport: "tcp",
    port: 1443,
  },
];

function isolatedCache() {
  const config = {
    provider: () => new Map(),
    shouldRetryOnError: false,
    keepPreviousData: true,
  };
  return function IsolatedCache({ children }: { children: React.ReactNode }) {
    return <SWRConfig value={config}>{children}</SWRConfig>;
  };
}

describe("AccountConnectionsPanel", () => {
  it("renders service-provided node details without inventing health status", async () => {
    mockedFetch.mockResolvedValueOnce(nodes);
    render(
      <AccountConnectionsPanel accountId="account-a" proxyUuid="proxy-1" />,
      { wrapper: isolatedCache() },
    );
    await screen.findByText("JP-XHTTP.SVC.PLUS");

    expect(screen.getAllByText("jp-xhttp.svc.plus")).toHaveLength(2);
    expect(screen.getByText("443 / 1443")).toBeInTheDocument();
    expect(screen.getByText("VLESS")).toBeInTheDocument();
    expect(
      screen.queryByText("Internal Agents (Shared Token)"),
    ).not.toBeInTheDocument();
    expect(screen.queryByText("Online")).not.toBeInTheDocument();
    expect(screen.getByTestId("vless-qr-card")).toBeInTheDocument();
  });

  it("isolates cached nodes when another account uses the same browser", async () => {
    mockedFetch.mockResolvedValueOnce(nodes);
    mockedFetch.mockRejectedValueOnce(new Error("quota_exhausted"));
    const { rerender } = render(
      <AccountConnectionsPanel accountId="account-a" proxyUuid="proxy-1" />,
      { wrapper: isolatedCache() },
    );
    await screen.findByText("JP-XHTTP.SVC.PLUS");

    // Keep the provider and proxy UUID fixed to prove account isolation.
    rerender(
      <AccountConnectionsPanel accountId="account-b" proxyUuid="proxy-1" />,
    );
    expect(screen.queryByText("JP-XHTTP.SVC.PLUS")).not.toBeInTheDocument();
    await screen.findByText(/quota_exhausted/);
    expect(screen.queryByText("jp-xhttp.svc.plus")).not.toBeInTheDocument();
  });

  it("hides retained nodes when revalidation rejects access", async () => {
    mockedFetch.mockResolvedValueOnce(nodes);
    mockedFetch.mockRejectedValueOnce(new Error("quota_exhausted"));
    render(
      <AccountConnectionsPanel accountId="account-a" proxyUuid="proxy-1" />,
      { wrapper: isolatedCache() },
    );
    await screen.findByText("JP-XHTTP.SVC.PLUS");

    fireEvent.click(screen.getByRole("button", { name: "刷新节点" }));
    await waitFor(() =>
      expect(screen.getByText(/quota_exhausted/)).toBeInTheDocument(),
    );
    expect(screen.queryByText("JP-XHTTP.SVC.PLUS")).not.toBeInTheDocument();
  });
});
