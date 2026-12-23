export const USER_CENTER_PATH = "/panel";

export const XCONNECT_RETURN_NOTICE_PENDING_KEY =
  "xconnect_return_notice_pending";
export const XCONNECT_RETURN_NOTICE_SHOWN_KEY = "xconnect_return_notice_shown";

function readStorage(
  storage: Storage | undefined,
  key: string,
): string | null {
  try {
    return storage?.getItem(key) ?? null;
  } catch {
    return null;
  }
}

function writeStorage(
  storage: Storage | undefined,
  key: string,
  value: string,
): void {
  try {
    storage?.setItem(key, value);
  } catch {
    // Ignore storage failures in restricted browsing modes.
  }
}

function removeStorage(storage: Storage | undefined, key: string): void {
  try {
    storage?.removeItem(key);
  } catch {
    // Ignore storage failures in restricted browsing modes.
  }
}

export function markXConnectReturnNoticePending(): void {
  if (typeof window === "undefined") {
    return;
  }
  writeStorage(window.sessionStorage, XCONNECT_RETURN_NOTICE_PENDING_KEY, "1");
}

export function consumeXConnectReturnNoticePending(): boolean {
  if (typeof window === "undefined") {
    return false;
  }
  const pending =
    readStorage(window.sessionStorage, XCONNECT_RETURN_NOTICE_PENDING_KEY) ===
    "1";
  if (pending) {
    removeStorage(window.sessionStorage, XCONNECT_RETURN_NOTICE_PENDING_KEY);
  }
  return pending && !hasSeenXConnectReturnNotice();
}

export function hasSeenXConnectReturnNotice(): boolean {
  if (typeof window === "undefined") {
    return false;
  }
  return (
    readStorage(window.localStorage, XCONNECT_RETURN_NOTICE_SHOWN_KEY) ===
      "1" ||
    readStorage(window.sessionStorage, XCONNECT_RETURN_NOTICE_SHOWN_KEY) === "1"
  );
}

export function markXConnectReturnNoticeShown(): void {
  if (typeof window === "undefined") {
    return;
  }
  removeStorage(window.sessionStorage, XCONNECT_RETURN_NOTICE_PENDING_KEY);
  writeStorage(window.localStorage, XCONNECT_RETURN_NOTICE_SHOWN_KEY, "1");
  writeStorage(window.sessionStorage, XCONNECT_RETURN_NOTICE_SHOWN_KEY, "1");
}
