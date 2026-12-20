"use client";

import { useSyncExternalStore } from "react";
import { publicEntry } from "./publicEntry";
import { BRAND_ORIGIN, CONSOLE_HOST, SVC_PLUS_ORIGIN } from "./seoHostPolicy";

const subscribe = () => () => {};

// Static pages can be served under multiple hosts. Keep SSR links relative
// until the browser identifies the public site.
export function usePublicNavigation() {
  const host = useSyncExternalStore(
    subscribe,
    () => window.location.hostname,
    () => "",
  );
  const consoleOrigin = publicEntry(host, "/login")?.origin;
  const home =
    host === CONSOLE_HOST || host === new URL(SVC_PLUS_ORIGIN).hostname
      ? BRAND_ORIGIN + "/"
      : "/";
  return { host, consoleOrigin, home };
}
