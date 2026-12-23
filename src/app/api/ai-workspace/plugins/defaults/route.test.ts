// @vitest-environment node

import { NextRequest } from "next/server";
import { afterEach, describe, expect, it, vi } from "vitest";

const { getAccountSession, loadOfficialCatalog } = vi.hoisted(() => ({
  getAccountSession: vi.fn(),
  loadOfficialCatalog: vi.fn(),
}));

vi.mock("@/server/account/session", () => ({
  getAccountSession,
}));

vi.mock("@/server/dsh-market/catalog", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/server/dsh-market/catalog")>();
  return {
    ...actual,
    loadOfficialCatalog,
  };
});

import { GET } from "./route";

describe("default DSH plugin desired state", () => {
  afterEach(() => {
    getAccountSession.mockReset();
    loadOfficialCatalog.mockReset();
  });

  it("requires a portal session", async () => {
    getAccountSession.mockResolvedValue({ token: undefined, user: null });
    const response = await GET(
      new NextRequest("http://localhost/api/ai-workspace/plugins/defaults"),
    );
    expect(response.status).toBe(401);
    expect(loadOfficialCatalog).not.toHaveBeenCalled();
  });

  it("returns official install names and does not mark incompatible plugins as enabled", async () => {
    getAccountSession.mockResolvedValue({
      token: "xc-session-token",
      user: { id: "user-1" },
    });
    loadOfficialCatalog.mockResolvedValue([
      { name: "dshmarket", inOfficialCatalog: true },
      { name: "dsh-deja", inOfficialCatalog: true },
    ]);

    const response = await GET(
      new NextRequest("http://localhost/api/ai-workspace/plugins/defaults"),
    );
    expect(response.status).toBe(200);
    const body = await response.json();
    const byName = Object.fromEntries(
      body.plugins.map((plugin: { installName: string }) => [
        plugin.installName,
        plugin,
      ]),
    );
    expect(byName.dshmarket.policy).toBe("enabled");
    expect(byName.dshmarket.inOfficialCatalog).toBe(true);
    expect(byName["@deepseek-ai/dsh-cua-bundle"].policy).toBe(
      "installed_incompatible",
    );
    expect(byName["@linxin666/dsh-client-ui-task-board"].policy).toBe(
      "imported_disabled",
    );
    expect(byName["dsh-subagent-antigravity"].requestedName).toBe(
      "@ai-workspace-lab/dsh-subagent-antigravity",
    );
    expect(
      byName["@ai-workspace-lab/dsh-nvidia-cloud-provider"].inOfficialCatalog,
    ).toBe(false);
    expect(byName["ds-harness-remote"].remoteEntry).toEqual(
      expect.objectContaining({
        status: "reserved",
        url: "https://mausbot.svc.plus",
      }),
    );
    expect(byName.dshmarket.remoteEntry).toBeUndefined();
  });
});
