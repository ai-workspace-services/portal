"use client";

import { useSyncExternalStore } from "react";
import { XCONNECT_HOST } from "./xconnect-site";

const query = "(width < 768px)";

function subscribe(callback: () => void) {
  const media = window.matchMedia(query);
  media.addEventListener("change", callback);
  return () => media.removeEventListener("change", callback);
}

function snapshot() {
  return (
    window.location.hostname === XCONNECT_HOST &&
    window.matchMedia(query).matches
  );
}

export function useXConnectMobile() {
  return useSyncExternalStore(subscribe, snapshot, () => false);
}
