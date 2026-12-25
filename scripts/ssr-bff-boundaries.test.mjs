import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import { bffBoundaryForRoute } from "./ssr-bff-boundaries.mjs";

test("Operations catalog, plan and MCP share the console boundary", () => {
  for (const route of [
    "api/operations/catalog/route.ts",
    "api/operations/plans/route.ts",
    "api/operations/mcp/route.ts",
  ])
    assert.equal(bffBoundaryForRoute(route), "console");
});

test("Zero catch-all is bundled in Console, not auth/public or excluded", async () => {
  const route = "api/xconnect-zero/[...segments]/route.ts";
  assert.equal(bffBoundaryForRoute(route), "console");
  const source = await readFile(
    new URL(`../src/app/${route}`, import.meta.url),
    "utf8",
  );
  for (const endpoint of [
    "GET overview",
    "GET networks",
    "GET devices",
    "GET invites",
    "POST invites",
    "POST networks/bootstrap",
  ]) {
    assert.ok(source.includes(endpoint), endpoint);
  }
  const builder = await readFile(
    new URL("./build-open-next-boundary.mjs", import.meta.url),
    "utf8",
  );
  assert.match(builder, /bffBoundaryForRoute\(relativePath\)/);
  assert.match(builder, /return id === bffBoundary/);
});

test("existing auth and Console BFF boundaries are preserved", () => {
  for (const path of [
    "api/auth/login/route.ts",
    "api/auth/register/route.ts",
    "api/auth/register/send/route.ts",
    "api/auth/register/verify/route.ts",
    "api/auth/password/forgot/route.ts",
    "api/auth/password/forgot/send-code/route.ts",
    "api/auth/password/forgot/confirm-code/route.ts",
    "api/auth/verify-email/route.ts",
    "api/auth/verify-email/send/route.ts",
    "api/auth/session/route.ts",
    "api/auth/token/exchange/route.ts",
    "api/auth/mfa/verify/route.ts",
    "api/auth/mfa/recovery-codes/route.ts",
  ]) {
    assert.equal(bffBoundaryForRoute(path), "auth");
  }
  for (const prefix of ["agent", "agent-server", "account"]) {
    assert.equal(
      bffBoundaryForRoute(`api/${prefix}/[...segments]/route.ts`),
      "console",
    );
  }
  assert.equal(bffBoundaryForRoute("api/global-mesh/nodes/route.ts"), "public");
});

test("public workspace service APIs are bundled in the workspace boundary", () => {
  for (const path of [
    "api/ai-workspace/free/route.ts",
    "api/ai-workspace/sessions/[...segments]/route.ts",
    "api/ai-workspace/tasks/catalog/route.ts",
    "api/xworkmate/bridge/route.ts",
  ]) {
    assert.equal(bffBoundaryForRoute(path), "workspace");
  }
});

test("no generic API or similar prefix gains a BFF handler", () => {
  for (const path of [
    "api/xconnect-zero-evil/[...segments]/route.ts",
    "api/overlay/v1/route.ts",
    "panel/xconnect-zero/page.tsx",
  ]) {
    assert.equal(bffBoundaryForRoute(path), undefined);
  }
});

test("release status is bundled in Console with a fixed read-only route", () => {
  assert.equal(
    bffBoundaryForRoute("api/operations/releases/route.ts"),
    "console",
  );
  assert.equal(
    bffBoundaryForRoute("api/operations/releases/dispatch/route.ts"),
    undefined,
  );
});

test("Referral self-service BFF routes stay in console, campaign stays public", async () => {
  assert.equal(bffBoundaryForRoute("api/auth/referrals/route.ts"), "console");
  assert.equal(
    bffBoundaryForRoute("api/auth/referrals/settlements/route.ts"),
    "console",
  );
  assert.equal(
    bffBoundaryForRoute("api/auth/referrals/unknown/route.ts"),
    undefined,
  );
  const { buildBoundaryRoutes, resolveBoundaryForPath } =
    await import("./ssr-boundary-routes.mjs");
  const config = JSON.parse(
    await readFile(
      new URL("../config/cloudflare-boundaries.json", import.meta.url),
      "utf8",
    ),
  );
  const routes = buildBoundaryRoutes(config.boundaries);
  assert.equal(resolveBoundaryForPath("/referral", routes), "public");
  assert.equal(resolveBoundaryForPath("/referrals", routes), "console");
  assert.equal(resolveBoundaryForPath("/account-recovery", routes), "auth");
  assert.equal(resolveBoundaryForPath("/email/preferences", routes), "auth");
  assert.equal(resolveBoundaryForPath("/email/unsubscribe", routes), "auth");
  assert.equal(resolveBoundaryForPath("/account-deletion", routes), "auth");
  assert.equal(resolveBoundaryForPath("/support", routes), "public");
  assert.equal(resolveBoundaryForPath("/support/discussions", routes), "public");
  assert.equal(resolveBoundaryForPath("/xworkmate-suite", routes), "public");
  assert.equal(resolveBoundaryForPath("/xworkmate", routes), "workspace");
  assert.equal(resolveBoundaryForPath("/xworkmate/admin", routes), "workspace");
  assert.equal(
    resolveBoundaryForPath("/xworkmate/integrations", routes),
    "workspace",
  );
});

test("public campaign BFF is bundled without exposing arbitrary referral APIs", () => {
  assert.equal(
    bffBoundaryForRoute("api/referrals/campaign/route.ts"),
    "public",
  );
  assert.equal(bffBoundaryForRoute("api/referrals/other/route.ts"), undefined);
});
