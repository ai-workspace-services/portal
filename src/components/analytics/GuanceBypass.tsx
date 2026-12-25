"use client";

import Script from "next/script";
import { useCallback, useEffect, useRef } from "react";
import EmailPrivacyBoundary from "./EmailPrivacyBoundary";
import {
  buildGuanceRumInitPayload,
  evaluateGuanceFeatureFlag,
  toSanitizedBypassSnapshot,
  type DatafluxRumGlobal,
  type GuanceBypassConfig,
  type GuanceBypassRuntimeSnapshot,
  type GFeatureEvalResult,
} from "@/lib/guanceBypass";

declare global {
  interface Window {
    DATAFLUX_RUM?: DatafluxRumGlobal;
    __SHIPYARD_GUANCE_BYPASS__?: {
      status: GuanceBypassRuntimeSnapshot;
      evaluateFlag: <T extends boolean | string | number>(
        key: string,
        defaultValue: T,
        context?: Record<string, unknown>,
      ) => Promise<GFeatureEvalResult<T>>;
    };
  }
}

/**
 * 观测云（Guance）旁路验证组件。
 * - 默认关闭：config.enabled === false 时渲染 null，不加载任何脚本，不发任何请求；
 * - 包裹在 EmailPrivacyBoundary 内，确保 /email* 路径零追踪；
 * - 在 window.__SHIPYARD_GUANCE_BYPASS__ 暴露脱敏状态与 fail-open 评估入口，便于灰度旁路核验。
 */
export function GuanceBypass({ config }: { config: GuanceBypassConfig }) {
  const rumInitializedRef = useRef(false);

  const initRum = useCallback(() => {
    if (!config.rum || rumInitializedRef.current || typeof window === "undefined") {
      return;
    }
    const rum = window.DATAFLUX_RUM;
    if (!rum || typeof rum.init !== "function") {
      return;
    }
    const payload = buildGuanceRumInitPayload(config.rum);
    const applyInit = () => {
      if (rumInitializedRef.current) return;
      rumInitializedRef.current = true;
      rum.init?.(payload);
      if (config.rum?.canaryLane) {
        rum.setGlobalContextProperty?.("canary_lane", config.rum.canaryLane);
      }
    };

    if (typeof rum.onReady === "function") {
      rum.onReady(applyInit);
    } else {
      applyInit();
    }
  }, [config.rum]);

  useEffect(() => {
    if (!config.enabled || typeof window === "undefined") {
      return;
    }
    window.__SHIPYARD_GUANCE_BYPASS__ = {
      status: toSanitizedBypassSnapshot(config),
      evaluateFlag: (key, defaultValue, context) =>
        evaluateGuanceFeatureFlag(config, key, defaultValue, context),
    };
    initRum();
    return () => {
      delete window.__SHIPYARD_GUANCE_BYPASS__;
    };
  }, [config, initRum]);

  if (!config.enabled || (!config.rum && !config.gfeature)) {
    return null;
  }

  return (
    <EmailPrivacyBoundary>
      {config.rum ? (
        <Script
          id="guance-rum-sdk"
          src={config.rum.sdkUrl}
          strategy="afterInteractive"
          crossOrigin="anonymous"
          onLoad={initRum}
        />
      ) : null}
      {config.gfeature?.sdkUrl ? (
        <Script
          id="guance-gfeature-sdk"
          src={config.gfeature.sdkUrl}
          strategy="afterInteractive"
          crossOrigin="anonymous"
        />
      ) : null}
    </EmailPrivacyBoundary>
  );
}
