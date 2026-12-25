import type { TWebReleaseMetadata } from "./webReleaseMetadata";

/**
 * 观测云（Guance）旁路验证层 — 零硬编码绑定、默认关闭、失败开放（fail-open）。
 *
 * 设计约束：
 * - 不将 @cloudcare/browser-rum 或 @cloudcare/gfeature-web 列为强制 npm 依赖；
 * - 源码中不硬编码任何 applicationId / clientToken / site / DataWay endpoint / environmentKey；
 * - 未显式开启 GUANCE_BYPASS_ENABLED（或触发 NEXT_PUBLIC_ANALYTICS_DISABLED=1）时零脚本、零网络请求；
 * - 服务端使用动态 bracket 读取 process.env[key]，保证同一不可变 Docker digest 可在多环境按运行时配置切换，
 *   并兼容静态构建期的 NEXT_PUBLIC_GUANCE_* 前缀回退。
 */

export const DEFAULT_GUANCE_RUM_SDK_URL =
  "https://static.guance.com/browser-sdk/v3/dataflux-rum.js";

const DISABLED_VALUES = new Set(["", "0", "false", "off", "no"]);
const ENABLED_VALUES = new Set(["1", "true", "on", "yes"]);

export type GuanceRumTransport = "openway" | "datakit";

export type GuanceRumConfig = {
  sdkUrl: string;
  transport: GuanceRumTransport;
  applicationId: string;
  site?: string;
  clientToken?: string;
  datakitOrigin?: string;
  service: string;
  env: string;
  version?: string;
  canaryLane?: string;
  sessionSampleRate: number;
  sessionReplaySampleRate: number;
  trackInteractions: boolean;
};

export type GuanceGFeatureConfig = {
  endpoint: string;
  environment: string;
  sdkUrl?: string;
  applicationId?: string;
  clientToken?: string;
  timeoutMs: number;
};

export type GuanceBypassConfig = {
  enabled: boolean;
  rum: GuanceRumConfig | null;
  gfeature: GuanceGFeatureConfig | null;
};

export type GuanceBypassRuntimeSnapshot = {
  enabled: boolean;
  rumEnabled: boolean;
  rumTransport: GuanceRumTransport | "none";
  gfeatureEnabled: boolean;
  gfeatureMode: "remote_ofrep" | "none";
  service: string | null;
  env: string | null;
  version: string | null;
  canaryLane: string | null;
};

export type GFeatureEvalSource =
  | "disabled"
  | "openfeature_bridge"
  | "remote_ofrep"
  | "fallback_error";

export type GFeatureEvalResult<T extends boolean | string | number> = {
  key: string;
  value: T;
  source: GFeatureEvalSource;
  variant?: string;
  reason?: string;
};

export type OpenFeatureLikeClient = {
  getBooleanValue?: (flagKey: string, defaultValue: boolean, context?: Record<string, unknown>) => boolean | Promise<boolean>;
  getStringValue?: (flagKey: string, defaultValue: string, context?: Record<string, unknown>) => string | Promise<string>;
  getNumberValue?: (flagKey: string, defaultValue: number, context?: Record<string, unknown>) => number | Promise<number>;
};

export type DatafluxRumGlobal = {
  onReady?: (cb: () => void) => void;
  init?: (config: Record<string, unknown>) => void;
  setGlobalContextProperty?: (key: string, value: unknown) => void;
  addAction?: (name: string, context?: Record<string, unknown>) => void;
};

export type EvaluateFlagOptions = {
  fetchImpl?: typeof fetch;
  openFeatureClient?: OpenFeatureLikeClient | null;
  rumClient?: DatafluxRumGlobal | null;
};

type EnvRecord = Record<string, string | undefined>;

function readEnv(env: EnvRecord, ...keys: string[]): string | undefined {
  for (const key of keys) {
    const raw = env[key];
    if (typeof raw === "string") {
      const trimmed = raw.trim();
      if (trimmed.length > 0) {
        return trimmed;
      }
    }
  }
  return undefined;
}

function isFlagEnabled(raw: string | undefined, fallback: boolean): boolean {
  if (raw === undefined) return fallback;
  const normalized = raw.trim().toLowerCase();
  if (DISABLED_VALUES.has(normalized)) return false;
  return ENABLED_VALUES.has(normalized) ? true : fallback;
}

function clampNumber(raw: string | undefined, fallback: number, min: number, max: number): number {
  if (raw === undefined) return fallback;
  const parsed = Number(raw.trim());
  if (!Number.isFinite(parsed)) return fallback;
  return Math.min(max, Math.max(min, parsed));
}

function sanitizeHttpUrl(raw: string | undefined): string | null {
  if (!raw) return null;
  try {
    const parsed = new URL(raw.trim());
    if (parsed.protocol === "https:") {
      return parsed.toString().replace(/\/$/, "");
    }
    if (
      parsed.protocol === "http:" &&
      (parsed.hostname === "localhost" || parsed.hostname === "127.0.0.1")
    ) {
      return parsed.toString().replace(/\/$/, "");
    }
    return null;
  } catch {
    return null;
  }
}

export function resolveGuanceBypassConfig(
  env: EnvRecord = typeof process !== "undefined" ? process.env : {},
  releaseMeta?: Partial<TWebReleaseMetadata>,
): GuanceBypassConfig {
  if (isFlagEnabled(readEnv(env, "NEXT_PUBLIC_ANALYTICS_DISABLED"), false)) {
    return { enabled: false, rum: null, gfeature: null };
  }

  const bypassEnabled = isFlagEnabled(
    readEnv(env, "GUANCE_BYPASS_ENABLED", "NEXT_PUBLIC_GUANCE_BYPASS_ENABLED"),
    false,
  );
  if (!bypassEnabled) {
    return { enabled: false, rum: null, gfeature: null };
  }

  const applicationId = readEnv(
    env,
    "GUANCE_RUM_APPLICATION_ID",
    "NEXT_PUBLIC_GUANCE_RUM_APPLICATION_ID",
  );
  const siteRaw = readEnv(env, "GUANCE_RUM_SITE", "NEXT_PUBLIC_GUANCE_RUM_SITE");
  const clientToken = readEnv(
    env,
    "GUANCE_RUM_CLIENT_TOKEN",
    "NEXT_PUBLIC_GUANCE_RUM_CLIENT_TOKEN",
  );
  const datakitOrigin = sanitizeHttpUrl(
    readEnv(env, "GUANCE_RUM_DATAKIT_ORIGIN", "NEXT_PUBLIC_GUANCE_RUM_DATAKIT_ORIGIN"),
  );
  const site = sanitizeHttpUrl(siteRaw);
  const sdkUrl =
    sanitizeHttpUrl(readEnv(env, "GUANCE_RUM_SDK_URL", "NEXT_PUBLIC_GUANCE_RUM_SDK_URL")) ??
    DEFAULT_GUANCE_RUM_SDK_URL;

  const service =
    readEnv(env, "GUANCE_RUM_SERVICE", "NEXT_PUBLIC_GUANCE_RUM_SERVICE") ??
    "web-saas-console";
  const runtimeEnv =
    readEnv(
      env,
      "GUANCE_RUM_ENV",
      "NEXT_PUBLIC_GUANCE_RUM_ENV",
      "RUNTIME_ENV",
      "NEXT_PUBLIC_RUNTIME_ENVIRONMENT",
    ) ?? "prod";
  const version =
    readEnv(env, "GUANCE_RUM_VERSION", "NEXT_PUBLIC_GUANCE_RUM_VERSION") ??
    releaseMeta?.version ??
    releaseMeta?.tag ??
    releaseMeta?.commit ??
    undefined;
  const canaryLane = readEnv(env, "GUANCE_CANARY_LANE", "NEXT_PUBLIC_GUANCE_CANARY_LANE");

  let rum: GuanceRumConfig | null = null;
  if (applicationId) {
    if (datakitOrigin) {
      rum = {
        sdkUrl,
        transport: "datakit",
        applicationId,
        datakitOrigin,
        service,
        env: runtimeEnv,
        version: version || undefined,
        canaryLane,
        sessionSampleRate: clampNumber(
          readEnv(env, "GUANCE_RUM_SESSION_SAMPLE_RATE", "NEXT_PUBLIC_GUANCE_RUM_SESSION_SAMPLE_RATE"),
          100,
          0,
          100,
        ),
        sessionReplaySampleRate: clampNumber(
          readEnv(env, "GUANCE_RUM_SESSION_REPLAY_SAMPLE_RATE", "NEXT_PUBLIC_GUANCE_RUM_SESSION_REPLAY_SAMPLE_RATE"),
          0,
          0,
          100,
        ),
        trackInteractions: isFlagEnabled(
          readEnv(env, "GUANCE_RUM_TRACK_INTERACTIONS", "NEXT_PUBLIC_GUANCE_RUM_TRACK_INTERACTIONS"),
          false,
        ),
      };
    } else if (site && clientToken) {
      rum = {
        sdkUrl,
        transport: "openway",
        applicationId,
        site,
        clientToken,
        service,
        env: runtimeEnv,
        version: version || undefined,
        canaryLane,
        sessionSampleRate: clampNumber(
          readEnv(env, "GUANCE_RUM_SESSION_SAMPLE_RATE", "NEXT_PUBLIC_GUANCE_RUM_SESSION_SAMPLE_RATE"),
          100,
          0,
          100,
        ),
        sessionReplaySampleRate: clampNumber(
          readEnv(env, "GUANCE_RUM_SESSION_REPLAY_SAMPLE_RATE", "NEXT_PUBLIC_GUANCE_RUM_SESSION_REPLAY_SAMPLE_RATE"),
          0,
          0,
          100,
        ),
        trackInteractions: isFlagEnabled(
          readEnv(env, "GUANCE_RUM_TRACK_INTERACTIONS", "NEXT_PUBLIC_GUANCE_RUM_TRACK_INTERACTIONS"),
          false,
        ),
      };
    }
  }

  const gfeatureEndpoint = sanitizeHttpUrl(
    readEnv(env, "GUANCE_GFEATURE_ENDPOINT", "NEXT_PUBLIC_GUANCE_GFEATURE_ENDPOINT"),
  );
  const gfeatureEnvironment = readEnv(
    env,
    "GUANCE_GFEATURE_ENVIRONMENT",
    "NEXT_PUBLIC_GUANCE_GFEATURE_ENVIRONMENT",
  );
  const gfeatureSdkUrl = sanitizeHttpUrl(
    readEnv(env, "GUANCE_GFEATURE_SDK_URL", "NEXT_PUBLIC_GUANCE_GFEATURE_SDK_URL"),
  );

  let gfeature: GuanceGFeatureConfig | null = null;
  if (gfeatureEndpoint && gfeatureEnvironment) {
    gfeature = {
      endpoint: gfeatureEndpoint,
      environment: gfeatureEnvironment,
      sdkUrl: gfeatureSdkUrl ?? undefined,
      applicationId:
        readEnv(env, "GUANCE_GFEATURE_APPLICATION_ID", "NEXT_PUBLIC_GUANCE_GFEATURE_APPLICATION_ID") ??
        applicationId,
      clientToken:
        readEnv(env, "GUANCE_GFEATURE_CLIENT_TOKEN", "NEXT_PUBLIC_GUANCE_GFEATURE_CLIENT_TOKEN") ??
        clientToken,
      timeoutMs: clampNumber(
        readEnv(env, "GUANCE_GFEATURE_TIMEOUT_MS", "NEXT_PUBLIC_GUANCE_GFEATURE_TIMEOUT_MS"),
        3000,
        500,
        10000,
      ),
    };
  }

  return {
    enabled: Boolean(rum || gfeature),
    rum,
    gfeature,
  };
}

export function buildGuanceRumInitPayload(rum: GuanceRumConfig): Record<string, unknown> {
  const payload: Record<string, unknown> = {
    applicationId: rum.applicationId,
    service: rum.service,
    env: rum.env,
    sessionSampleRate: rum.sessionSampleRate,
    sessionReplaySampleRate: rum.sessionReplaySampleRate,
    trackInteractions: rum.trackInteractions,
  };

  if (rum.transport === "datakit" && rum.datakitOrigin) {
    payload.datakitOrigin = rum.datakitOrigin;
  } else {
    if (rum.site) payload.site = rum.site;
    if (rum.clientToken) payload.clientToken = rum.clientToken;
  }

  if (rum.version) payload.version = rum.version;
  return payload;
}

export function toSanitizedBypassSnapshot(config: GuanceBypassConfig): GuanceBypassRuntimeSnapshot {
  return {
    enabled: config.enabled,
    rumEnabled: Boolean(config.rum),
    rumTransport: config.rum?.transport ?? "none",
    gfeatureEnabled: Boolean(config.gfeature),
    gfeatureMode: config.gfeature ? "remote_ofrep" : "none",
    service: config.rum?.service ?? null,
    env: config.rum?.env ?? config.gfeature?.environment ?? null,
    version: config.rum?.version ?? null,
    canaryLane: config.rum?.canaryLane ?? null,
  };
}

function getDefaultRumClient(): DatafluxRumGlobal | null {
  const g = globalThis as { DATAFLUX_RUM?: DatafluxRumGlobal };
  return g.DATAFLUX_RUM ?? null;
}

function getDefaultOpenFeatureClient(): OpenFeatureLikeClient | null {
  const g = globalThis as { __GUANCE_GFEATURE_CLIENT__?: OpenFeatureLikeClient };
  return g.__GUANCE_GFEATURE_CLIENT__ ?? null;
}

function emitFlagAction(
  rumClient: DatafluxRumGlobal | null,
  flagKey: string,
  value: unknown,
  source: GFeatureEvalSource,
  variant?: string,
  reason?: string,
): void {
  try {
    rumClient?.addAction?.("gfeature_flag_evaluation", {
      flag_key: flagKey,
      value,
      source,
      ...(variant ? { variant } : {}),
      ...(reason ? { reason } : {}),
    });
  } catch {
    // Observability must never interrupt product flows.
  }
}

export async function evaluateGuanceFeatureFlag<T extends boolean | string | number>(
  config: GuanceBypassConfig,
  flagKey: string,
  defaultValue: T,
  evalContext: Record<string, unknown> = {},
  options: EvaluateFlagOptions = {},
): Promise<GFeatureEvalResult<T>> {
  if (!config.enabled || !config.gfeature) {
    return {
      key: flagKey,
      value: defaultValue,
      source: "disabled",
      reason: "BYPASS_DISABLED",
    };
  }

  const rumClient = options.rumClient !== undefined ? options.rumClient : getDefaultRumClient();
  const bridge =
    options.openFeatureClient !== undefined
      ? options.openFeatureClient
      : getDefaultOpenFeatureClient();

  if (bridge) {
    try {
      let resolved: unknown;
      if (typeof defaultValue === "boolean" && typeof bridge.getBooleanValue === "function") {
        resolved = await bridge.getBooleanValue(flagKey, defaultValue, evalContext);
      } else if (typeof defaultValue === "string" && typeof bridge.getStringValue === "function") {
        resolved = await bridge.getStringValue(flagKey, defaultValue, evalContext);
      } else if (typeof defaultValue === "number" && typeof bridge.getNumberValue === "function") {
        resolved = await bridge.getNumberValue(flagKey, defaultValue, evalContext);
      }

      if (typeof resolved === typeof defaultValue) {
        emitFlagAction(rumClient, flagKey, resolved, "openfeature_bridge", undefined, "OPENFEATURE_BRIDGE");
        return {
          key: flagKey,
          value: resolved as T,
          source: "openfeature_bridge",
          reason: "OPENFEATURE_BRIDGE",
        };
      }
    } catch {
      // Fail open to OFREP or default value.
    }
  }

  const fetchImpl = options.fetchImpl ?? globalThis.fetch;
  if (typeof fetchImpl !== "function") {
    return {
      key: flagKey,
      value: defaultValue,
      source: "fallback_error",
      reason: "FETCH_UNAVAILABLE",
    };
  }

  const url = `${config.gfeature.endpoint}/ofrep/v1/evaluate/flags/${encodeURIComponent(flagKey)}`;
  const headers: Record<string, string> = {
    "Content-Type": "application/json",
    "X-Guance-Environment": config.gfeature.environment,
  };
  if (config.gfeature.applicationId) {
    headers["X-Guance-Application-Id"] = config.gfeature.applicationId;
  }
  if (config.gfeature.clientToken) {
    headers["X-Guance-Client-Token"] = config.gfeature.clientToken;
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), config.gfeature.timeoutMs);

  try {
    const res = await fetchImpl(url, {
      method: "POST",
      headers,
      body: JSON.stringify({
        context: {
          ...evalContext,
          environment: config.gfeature.environment,
        },
      }),
      signal: controller.signal,
    });

    if (!res.ok) {
      emitFlagAction(rumClient, flagKey, defaultValue, "fallback_error", undefined, `HTTP_${res.status}`);
      return {
        key: flagKey,
        value: defaultValue,
        source: "fallback_error",
        reason: `HTTP_${res.status}`,
      };
    }

    const body = (await res.json()) as {
      value?: unknown;
      variant?: unknown;
      reason?: unknown;
    };

    if (typeof body?.value !== typeof defaultValue) {
      emitFlagAction(rumClient, flagKey, defaultValue, "fallback_error", undefined, "TYPE_MISMATCH");
      return {
        key: flagKey,
        value: defaultValue,
        source: "fallback_error",
        reason: "TYPE_MISMATCH",
      };
    }

    const variant = typeof body.variant === "string" ? body.variant : undefined;
    const reason = typeof body.reason === "string" ? body.reason : "REMOTE_OFREP";
    emitFlagAction(rumClient, flagKey, body.value, "remote_ofrep", variant, reason);

    return {
      key: flagKey,
      value: body.value as T,
      source: "remote_ofrep",
      variant,
      reason,
    };
  } catch (error) {
    const reason =
      error instanceof Error && error.name === "AbortError" ? "TIMEOUT" : "NETWORK_ERROR";
    emitFlagAction(rumClient, flagKey, defaultValue, "fallback_error", undefined, reason);
    return {
      key: flagKey,
      value: defaultValue,
      source: "fallback_error",
      reason,
    };
  } finally {
    clearTimeout(timer);
  }
}
