import { beforeEach, describe, expect, it, vi } from "vitest";

import {
  consumeXConnectReturnNoticePending,
  hasSeenXConnectReturnNotice,
  markXConnectReturnNoticePending,
  markXConnectReturnNoticeShown,
  XCONNECT_RETURN_NOTICE_PENDING_KEY,
} from "./xconnect-return-notice";

describe("xconnect-return-notice", () => {
  beforeEach(() => {
    window.localStorage.clear();
    window.sessionStorage.clear();
    vi.restoreAllMocks();
  });

  it("consumes pending once and suppresses subsequent calls", () => {
    markXConnectReturnNoticePending();
    expect(consumeXConnectReturnNoticePending()).toBe(true);
    expect(consumeXConnectReturnNoticePending()).toBe(false);
    expect(
      window.sessionStorage.getItem(XCONNECT_RETURN_NOTICE_PENDING_KEY),
    ).toBeNull();
  });

  it("clears pending and returns false when notice was already seen", () => {
    markXConnectReturnNoticeShown();
    markXConnectReturnNoticePending();
    expect(consumeXConnectReturnNoticePending()).toBe(false);
    expect(hasSeenXConnectReturnNotice()).toBe(true);
    expect(
      window.sessionStorage.getItem(XCONNECT_RETURN_NOTICE_PENDING_KEY),
    ).toBeNull();
  });

  it("fails safely when storage throws", () => {
    vi.spyOn(Storage.prototype, "getItem").mockImplementation(() => {
      throw new Error("blocked");
    });
    vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
      throw new Error("blocked");
    });
    vi.spyOn(Storage.prototype, "removeItem").mockImplementation(() => {
      throw new Error("blocked");
    });

    expect(() => markXConnectReturnNoticePending()).not.toThrow();
    expect(() => markXConnectReturnNoticeShown()).not.toThrow();
    expect(consumeXConnectReturnNoticePending()).toBe(false);
    expect(hasSeenXConnectReturnNotice()).toBe(false);
  });
});
