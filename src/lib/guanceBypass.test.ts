import { afterEach, describe, expect, it, vi } from "vitest";
import {
  DEFAULT_GUANCE_RUM_SDK_URL,
  buildGuanceRumInitPayload,
  evaluateGuanceFeatureFlag,
  resolveGuanceBypassConfig,
  toSanitizedBypassSnapshot,
  type DatafluxRumGlobal,
} from "./guanceBypass";

afterEach(() => {
  vi.restoreAllMocks();
});

describe("resolveGuanceBypassConfig", () => {
  it("stays completely disabled with zero config", () => {
    const cfg = resolveGuanceBypassConfig({});
    expect(cfg).toEqual({ enabled: false, rum: null, gfeature: null });
    expect(toSanitizedBypassSnapshot(cfg)).toEqual({
      enabled: false,
      rumEnabled: false,
      rumTransport: "none",
      gfeatureEnabled: false,
      gfeatureMode: "none",
      service: null,
      env: null,
      version: null,
      canaryLane: null,
    });
  });

  it("honors NEXT_PUBLIC_ANALYTICS_DISABLED kill-switch over GUANCE_BYPASS_ENABLED", () => {
    const cfg = resolveGuanceBypassConfig({
      NEXT_PUBLIC_ANALYTICS_DISABLED: "1",
      GUANCE_BYPASS_ENABLED: "true",
      GUANCE_RUM_APPLICATION_ID: "app_test",
      GUANCE_RUM_SITE: "https://rum-openway.example",
      GUANCE_RUM_CLIENT_TOKEN: "tok_test",
    });
    expect(cfg).toEqual({ enabled: false, rum: null, gfeature: null });
  });

  it("resolves Public OpenWay config with release metadata and canary lane", () => {
    const cfg = resolveGuanceBypassConfig(
      {
        GUANCE_BYPASS_ENABLED: "true",
        GUANCE_RUM_APPLICATION_ID: "app_123",
        GUANCE_RUM_SITE: "https://rum-openway.example/",
        GUANCE_RUM_CLIENT_TOKEN: "tok_secret",
        GUANCE_CANARY_LANE: "mode-a-deadbeef",
        GUANCE_RUM_SESSION_SAMPLE_RATE: "150",
        GUANCE_RUM_SESSION_REPLAY_SAMPLE_RATE: "-5",
      },
      { version: "v2026.12.25", commit: "deadbeef" },
    );

    expect(cfg.enabled).toBe(true);
    expect(cfg.rum).toMatchObject({
      sdkUrl: DEFAULT_GUANCE_RUM_SDK_URL,
      transport: "openway",
      applicationId: "app_123",
      site: "https://rum-openway.example",
      clientToken: "tok_secret",
      service: "web-saas-console",
      env: "prod",
      version: "v2026.12.25",
      canaryLane: "mode-a-deadbeef",
      sessionSampleRate: 100,
      sessionReplaySampleRate: 0,
      trackInteractions: false,
    });

    const payload = buildGuanceRumInitPayload(cfg.rum!);
    expect(payload).toEqual({
      applicationId: "app_123",
      service: "web-saas-console",
      env: "prod",
      site: "https://rum-openway.example",
      clientToken: "tok_secret",
      version: "v2026.12.25",
      sessionSampleRate: 100,
      sessionReplaySampleRate: 0,
      trackInteractions: false,
    });

    const snapshot = toSanitizedBypassSnapshot(cfg);
    expect(JSON.stringify(snapshot)).not.toContain("tok_secret");
    expect(JSON.stringify(snapshot)).not.toContain("app_123");
    expect(snapshot.rumTransport).toBe("openway");
    expect(snapshot.canaryLane).toBe("mode-a-deadbeef");
  });

  it("supports DataKit transport without clientToken", () => {
    const cfg = resolveGuanceBypassConfig({
      GUANCE_BYPASS_ENABLED: "true",
      GUANCE_RUM_APPLICATION_ID: "app_dk",
      GUANCE_RUM_DATAKIT_ORIGIN: "http://127.0.0.1:9529/",
      GUANCE_RUM_ENV: "uat",
    });
    expect(cfg.enabled).toBe(true);
    expect(cfg.rum?.transport).toBe("datakit");
    expect(cfg.rum?.datakitOrigin).toBe("http://127.0.0.1:9529");
    expect(buildGuanceRumInitPayload(cfg.rum!)).not.toHaveProperty("clientToken");
  });

  it("rejects insecure non-localhost HTTP and javascript: URLs", () => {
    const cfg = resolveGuanceBypassConfig({
      GUANCE_BYPASS_ENABLED: "true",
      GUANCE_RUM_APPLICATION_ID: "app_x",
      GUANCE_RUM_SITE: "http://insecure.example",
      GUANCE_RUM_CLIENT_TOKEN: "tok_x",
      GUANCE_GFEATURE_ENDPOINT: "javascript:alert(1)",
      GUANCE_GFEATURE_ENVIRONMENT: "prod",
    });
    expect(cfg).toEqual({ enabled: false, rum: null, gfeature: null });
  });
});

describe("evaluateGuanceFeatureFlag", () => {
  it("returns default without calling fetch when bypass is disabled", async () => {
    const fetchMock = vi.fn();
    const res = await evaluateGuanceFeatureFlag(
      { enabled: false, rum: null, gfeature: null },
      "new_panel_layout",
      false,
      { targetingKey: "user-1" },
      { fetchImpl: fetchMock as unknown as typeof fetch },
    );
    expect(fetchMock).not.toHaveBeenCalled();
    expect(res).toEqual({
      key: "new_panel_layout",
      value: false,
      source: "disabled",
      reason: "BYPASS_DISABLED",
    });
  });

  it("delegates to optional OpenFeature / @cloudcare/gfeature-web bridge and records RUM action", async () => {
    const cfg = resolveGuanceBypassConfig({
      GUANCE_BYPASS_ENABLED: "true",
      GUANCE_GFEATURE_ENDPOINT: "https://dataway.example",
      GUANCE_GFEATURE_ENVIRONMENT: "canary",
    });
    const addAction = vi.fn();
    const rumClient: DatafluxRumGlobal = { addAction };
    const fetchMock = vi.fn();

    const res = await evaluateGuanceFeatureFlag(
      cfg,
      "canary_banner",
      false,
      { targetingKey: "u-42" },
      {
        fetchImpl: fetchMock as unknown as typeof fetch,
        rumClient,
        openFeatureClient: {
          getBooleanValue: async () => true,
        },
      },
    );

    expect(fetchMock).not.toHaveBeenCalled();
    expect(res).toEqual({
      key: "canary_banner",
      value: true,
      source: "openfeature_bridge",
      reason: "OPENFEATURE_BRIDGE",
    });
    expect(addAction).toHaveBeenCalledWith("gfeature_flag_evaluation", {
      flag_key: "canary_banner",
      value: true,
      source: "openfeature_bridge",
      reason: "OPENFEATURE_BRIDGE",
    });
  });

  it("evaluates flags via OFREP and emits RUM action", async () => {
    const cfg = resolveGuanceBypassConfig({
      GUANCE_BYPASS_ENABLED: "true",
      GUANCE_GFEATURE_ENDPOINT: "https://dataway.example",
      GUANCE_GFEATURE_ENVIRONMENT: "prod",
      GUANCE_GFEATURE_APPLICATION_ID: "app_1",
      GUANCE_GFEATURE_CLIENT_TOKEN: "tok_1",
    });
    const addAction = vi.fn();
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({ value: "variant-b", variant: "b", reason: "TARGETING_MATCH" }),
    });

    const res = await evaluateGuanceFeatureFlag(
      cfg,
      "checkout_copy",
      "control",
      { targetingKey: "tenant-9" },
      {
        fetchImpl: fetchMock as unknown as typeof fetch,
        rumClient: { addAction },
      },
    );

    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(res).toEqual({
      key: "checkout_copy",
      value: "variant-b",
      source: "remote_ofrep",
      variant: "b",
      reason: "TARGETING_MATCH",
    });
    expect(addAction).toHaveBeenCalledWith("gfeature_flag_evaluation", {
      flag_key: "checkout_copy",
      value: "variant-b",
      source: "remote_ofrep",
      variant: "b",
      reason: "TARGETING_MATCH",
    });
  });

  it("fails open cleanly on HTTP 500, type mismatch, and abort timeout", async () => {
    const cfg = resolveGuanceBypassConfig({
      GUANCE_BYPASS_ENABLED: "true",
      GUANCE_GFEATURE_ENDPOINT: "https://dataway.example",
      GUANCE_GFEATURE_ENVIRONMENT: "prod",
      GUANCE_GFEATURE_TIMEOUT_MS: "500",
    });

    const httpFail = await evaluateGuanceFeatureFlag(
      cfg,
      "flag_a",
      42,
      {},
      {
        fetchImpl: (async () => ({ ok: false, status: 502 })) as unknown as typeof fetch,
        rumClient: null,
      },
    );
    expect(httpFail).toEqual({
      key: "flag_a",
      value: 42,
      source: "fallback_error",
      reason: "HTTP_502",
    });

    const mismatch = await evaluateGuanceFeatureFlag(
      cfg,
      "flag_b",
      true,
      {},
      {
        fetchImpl: (async () => ({
          ok: true,
          json: async () => ({ value: "not-a-bool" }),
        })) as unknown as typeof fetch,
        rumClient: null,
      },
    );
    expect(mismatch).toEqual({
      key: "flag_b",
      value: true,
      source: "fallback_error",
      reason: "TYPE_MISMATCH",
    });

    const abortErr = new Error("aborted");
    abortErr.name = "AbortError";
    const timedOut = await evaluateGuanceFeatureFlag(
      cfg,
      "flag_c",
      "default",
      {},
      {
        fetchImpl: (async () => {
          throw abortErr;
        }) as unknown as typeof fetch,
        rumClient: null,
      },
    );
    expect(timedOut).toEqual({
      key: "flag_c",
      value: "default",
      source: "fallback_error",
      reason: "TIMEOUT",
    });
  });
});
