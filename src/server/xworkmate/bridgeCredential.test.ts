// @vitest-environment node

import { afterEach, describe, expect, it } from "vitest";

import { parseProfileSyncPayload } from "./bridgeCredential";

describe("parseProfileSyncPayload", () => {
  afterEach(() => {
    delete process.env.BRIDGE_SERVER_URL;
  });

  it("prefers the structured per-user credential over the legacy field", () => {
    const target = parseProfileSyncPayload({
      BRIDGE_SERVER_URL: "https://xworkmate-bridge.svc.plus/",
      BRIDGE_AUTH_TOKEN: "legacy-user-token",
      bridgeCredential: {
        credentialUuid: "cred-1",
        token: "user-bridge-token",
      },
    });
    expect(target).toEqual({
      url: "https://xworkmate-bridge.svc.plus",
      token: "user-bridge-token",
      credentialUuid: "cred-1",
    });
  });

  it("accepts the legacy sync key when the structured field is absent", () => {
    const target = parseProfileSyncPayload({
      BRIDGE_SERVER_URL: "https://bridge.example",
      BRIDGE_AUTH_TOKEN: "legacy-user-token",
    });
    expect(target).toEqual({
      url: "https://bridge.example",
      token: "legacy-user-token",
    });
  });

  it("does not invent a credential when Accounts omitted the token", () => {
    expect(
      parseProfileSyncPayload({
        BRIDGE_SERVER_URL: "https://xworkmate-bridge.svc.plus",
      }),
    ).toBeNull();
    expect(parseProfileSyncPayload(null)).toBeNull();
  });
});
