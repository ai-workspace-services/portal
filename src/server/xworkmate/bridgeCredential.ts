import "server-only";

import type { NextRequest } from "next/server";

import { resolveForwardedHost } from "@/server/account/requestHost";
import { getAccountSession } from "@/server/account/session";
import { getAccountServiceApiBaseUrl } from "@/server/serviceConfig";

const DEFAULT_BRIDGE_SERVER_URL = "https://xworkmate-bridge.svc.plus";

export type ResolvedUserBridgeTarget = {
  url: string;
  token: string;
  credentialUuid?: string;
};

export type UserBridgeCredentialFailure = {
  ok: false;
  status: number;
  code: string;
  message: string;
};

export type UserBridgeCredentialSuccess = {
  ok: true;
  target: ResolvedUserBridgeTarget;
};

export type UserBridgeCredentialResult =
  | UserBridgeCredentialSuccess
  | UserBridgeCredentialFailure;

type ProfileSyncPayload = {
  BRIDGE_SERVER_URL?: unknown;
  BRIDGE_AUTH_TOKEN?: unknown;
  bridgeCredential?: {
    credentialUuid?: unknown;
    token?: unknown;
  };
  error?: unknown;
  message?: unknown;
};

function trimSlash(value: string): string {
  return value.replace(/\/+$/, "");
}

function readString(value: unknown): string | undefined {
  if (typeof value !== "string") {
    return undefined;
  }
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : undefined;
}

function defaultBridgeServerUrl(): string {
  return (
    trimSlash(process.env.BRIDGE_SERVER_URL?.trim() || "") ||
    DEFAULT_BRIDGE_SERVER_URL
  );
}

/**
 * Parse Accounts GET /api/auth/xworkmate/profile/sync. The token in this
 * payload is the per-user Bridge credential, not the portal `xc_session`
 * and not the installation BRIDGE_AUTH_TOKEN environment value.
 */
export function parseProfileSyncPayload(
  payload: unknown,
): ResolvedUserBridgeTarget | null {
  if (!payload || typeof payload !== "object") {
    return null;
  }
  const body = payload as ProfileSyncPayload;
  const token =
    readString(body.bridgeCredential?.token) ??
    readString(body.BRIDGE_AUTH_TOKEN);
  if (!token) {
    return null;
  }
  const url =
    trimSlash(readString(body.BRIDGE_SERVER_URL) ?? "") ||
    defaultBridgeServerUrl();
  const credentialUuid = readString(body.bridgeCredential?.credentialUuid);
  return {
    url,
    token,
    ...(credentialUuid ? { credentialUuid } : {}),
  };
}

export async function resolveUserBridgeCredential(
  sessionToken: string,
  requestHost?: string | null,
): Promise<UserBridgeCredentialResult> {
  const token = sessionToken.trim();
  if (!token) {
    return {
      ok: false,
      status: 401,
      code: "unauthorized",
      message: "Authentication required.",
    };
  }

  const accountApiBase = getAccountServiceApiBaseUrl(requestHost).replace(/\/+$/, "");
  let response: Response;
  try {
    response = await fetch(`${accountApiBase}/xworkmate/profile/sync`, {
      method: "GET",
      headers: {
        Accept: "application/json",
        Authorization: `Bearer ${token}`,
        ...(requestHost && requestHost.trim().length > 0
          ? { "X-Forwarded-Host": requestHost.trim() }
          : {}),
      },
      cache: "no-store",
    });
  } catch {
    return {
      ok: false,
      status: 502,
      code: "account_service_unreachable",
      message: "Accounts profile sync is unreachable.",
    };
  }

  const payload = (await response.json().catch(() => null)) as
    | ProfileSyncPayload
    | null;

  if (response.status === 401) {
    return {
      ok: false,
      status: 401,
      code: "unauthorized",
      message: "Authentication required.",
    };
  }

  if (!response.ok) {
    const code =
      readString(payload?.error) ??
      (response.status === 409
        ? "bridge_credential_unavailable"
        : "bridge_credential_sync_failed");
    const message =
      readString(payload?.message) ??
      "Unable to issue a per-user Bridge credential.";
    const status =
      response.status === 403 || response.status === 409
        ? response.status
        : 502;
    return { ok: false, status, code, message };
  }

  const target = parseProfileSyncPayload(payload);
  if (!target) {
    return {
      ok: false,
      status: 409,
      code: "bridge_credential_unavailable",
      message: "Accounts did not return a per-user Bridge credential.",
    };
  }

  return { ok: true, target };
}

export function userBridgeCredentialErrorResponse(
  failure: UserBridgeCredentialFailure,
): Response {
  return Response.json(
    { error: { code: failure.code, message: failure.message } },
    { status: failure.status },
  );
}

export function isSitRuntime(): boolean {
  return process.env.NEXT_PUBLIC_RUNTIME_ENVIRONMENT === "sit";
}

export function sitBridgeUnavailableResponse(): Response {
  return Response.json({ error: "bridge_unavailable" }, { status: 503 });
}

/**
 * Resolve the signed-in Accounts session, then exchange it for the user's
 * Bridge credential. Never returns the portal session token or an
 * installation BRIDGE_AUTH_TOKEN as the Bridge bearer.
 */
export async function resolveAuthenticatedUserBridge(
  request: NextRequest,
): Promise<UserBridgeCredentialResult> {
  const session = await getAccountSession(request).catch(() => ({
    token: undefined,
    user: null,
  }));
  if (!session.token) {
    return {
      ok: false,
      status: 401,
      code: "unauthorized",
      message: "Authentication required.",
    };
  }
  return resolveUserBridgeCredential(
    session.token,
    resolveForwardedHost(request) ?? request.headers.get("host"),
  );
}
