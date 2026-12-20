// @vitest-environment node

import { NextRequest } from "next/server";
import { describe, expect, it, vi } from "vitest";

vi.mock("./lib/consoleNavigation", async (importOriginal) => ({
  ...(await importOriginal<typeof import("./lib/consoleNavigation")>()),
  CONSOLE_ORIGIN: "https://configured.example",
}));
import { middleware } from "./middleware";

describe("configured console boundary", () => {
  it.each([
    "/email-verification",
    "/referrals",
    "/logout",
    "/dashboard",
    "/register/complete",
  ])("keeps %s on configured console", (path) => {
    const response = middleware(
      new NextRequest("https://xworktech.com" + path + "?flow=test"),
    );
    expect(response?.headers.get("location")).toBe(
      "https://configured.example" + path + "?flow=test",
    );
    expect(response?.headers.get("cache-control")).toContain("no-store");
  });

  it.each(["/login", "/register", "/logout", "/panel", "/email-verification"])(
    "never forwards POST %s to the configured console",
    (path) => {
      const response = middleware(
        new NextRequest("https://xworktech.com" + path, { method: "POST" }),
      );
      expect(response?.headers.get("location") || "").not.toContain(
        "configured.example",
      );
    },
  );
});
