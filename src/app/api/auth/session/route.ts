import { cookies } from "next/headers";
import { NextRequest, NextResponse } from "next/server";

import { SESSION_COOKIE_NAME, clearSessionCookie } from "@lib/authGateway";
import { resolvePublicUserEmail } from "@lib/publicUserIdentity";
import { normalizeServiceReadiness } from "@lib/serviceReadiness";
import { resolveForwardedHost } from "@server/account/requestHost";
import { getAccountServiceApiBaseUrl } from "@server/serviceConfig";

type AccountUser = {
  id?: string;
  uuid?: string;
  proxyUuid?: string;
  name?: string;
  username?: string;
  email: string;
  mfaEnabled?: boolean;
  mfaPending?: boolean;
  emailVerified?: boolean;
  passwordSet?: boolean;
  serviceReadiness?: unknown;
  mfa?: {
    totpEnabled?: boolean;
    totpPending?: boolean;
    totpSecretIssuedAt?: string;
    totpConfirmedAt?: string;
    totpLockedUntil?: string;
  };
  role?: string;
  groups?: string[];
  permissions?: string[];
  readOnly?: boolean;
  tenantId?: string;
  tenants?: Array<{
    id?: string;
    name?: string;
    role?: string;
    groups?: string[];
    permissions?: string[];
  }>;
};

type SessionResponse = {
  user?: AccountUser | null;
  error?: string;
};

type AuthenticatedRole = "user" | "operator" | "admin";

function normalizeRole(role: unknown): AuthenticatedRole | null {
  if (typeof role !== "string") {
    return null;
  }
  const normalized = role.trim().toLowerCase();
  if (!normalized) {
    return null;
  }
  if (normalized === "root" || normalized === "super_admin") {
    return "admin";
  }
  if (normalized === "readonly" || normalized === "read_only") {
    return "user";
  }
  if (
    normalized === "user" ||
    normalized === "member" ||
    normalized === "operator" ||
    normalized === "ops" ||
    normalized === "admin" ||
    normalized === "administrator"
  ) {
    if (normalized === "member") return "user";
    if (normalized === "ops") return "operator";
    if (normalized === "administrator") return "admin";
    return normalized;
  }
  return null;
}

async function fetchSession(token: string, requestHost?: string | null) {
  const accountApiBase = getAccountServiceApiBaseUrl(requestHost);
  try {
    const response = await fetch(`${accountApiBase}/session`, {
      headers: {
        Authorization: `Bearer ${token}`,
        ...(requestHost && requestHost.trim().length > 0
          ? {
              "X-Forwarded-Host": requestHost.trim(),
            }
          : {}),
      },
      cache: "no-store",
    });

    const data = (await response.json().catch(() => ({}))) as SessionResponse;
    return { response, data };
  } catch (error) {
    console.error("Session lookup proxy failed", error);
    return { response: null, data: null };
  }
}

export async function GET(request: NextRequest) {
  const token = (await cookies()).get(SESSION_COOKIE_NAME)?.value;
  if (!token) {
    return NextResponse.json({ user: null });
  }

  const requestHost = resolveForwardedHost(request);
  const { response, data } = await fetchSession(token, requestHost);

  // Only a 401 means the token itself is no longer a session. Everything else
  // -- a blocked account, a bad gateway, the service being unreachable -- says
  // nothing about the token, so dropping the cookie there logs the user out
  // over someone else's problem and destroys the evidence on the way.
  //
  // A 403 is the account being refused while the session is perfectly valid;
  // the reason travels back so the UI can say which account is blocked instead
  // of showing an empty sign-in form.
  if (!response) {
    return NextResponse.json({ user: null, error: "session_unavailable" });
  }

  if (response.status === 401) {
    const res = NextResponse.json({ user: null, error: "session_expired" });
    clearSessionCookie(res, requestHost ?? undefined);
    return res;
  }

  if (!response.ok) {
    const upstreamError =
      typeof data?.error === "string" && data.error.trim().length > 0
        ? data.error.trim()
        : "session_unavailable";
    return NextResponse.json({ user: null, error: upstreamError });
  }

  if (!data?.user) {
    const res = NextResponse.json({ user: null, error: "session_expired" });
    clearSessionCookie(res, requestHost ?? undefined);
    return res;
  }

  const rawUser = data.user as AccountUser;
  const identifier =
    typeof rawUser.uuid === "string" && rawUser.uuid.trim().length > 0
      ? rawUser.uuid.trim()
      : typeof rawUser.id === "string"
        ? rawUser.id.trim()
        : undefined;

  const rawMfa = rawUser.mfa ?? {};
  const derivedMfaEnabled = Boolean(rawUser.mfaEnabled ?? rawMfa.totpEnabled);
  const derivedMfaPendingSource =
    typeof rawUser.mfaPending === "boolean"
      ? rawUser.mfaPending
      : typeof rawMfa.totpPending === "boolean"
        ? rawMfa.totpPending
        : false;
  const derivedMfaPending = derivedMfaPendingSource && !derivedMfaEnabled;

  const normalizedRole = normalizeRole(rawUser.role);
  if (!normalizedRole) {
    const response = NextResponse.json({ user: null });
    clearSessionCookie(response, requestHost ?? undefined);
    return response;
  }
  const rawRole =
    typeof rawUser.role === "string" ? rawUser.role.trim().toLowerCase() : "";
  const normalizedGroups = Array.isArray(rawUser.groups)
    ? rawUser.groups
        .filter(
          (value): value is string =>
            typeof value === "string" && value.trim().length > 0,
        )
        .map((value) => value.trim())
    : [];
  const normalizedPermissions = Array.isArray(rawUser.permissions)
    ? rawUser.permissions
        .filter(
          (value): value is string =>
            typeof value === "string" && value.trim().length > 0,
        )
        .map((value) => value.trim())
    : [];
  const normalizedUsernameLower = String(rawUser.username ?? "")
    .trim()
    .toLowerCase();
  const normalizedNameLower = String(rawUser.name ?? "")
    .trim()
    .toLowerCase();
  const identifierLower = (identifier ?? "").toLowerCase();
  const normalizedReadOnly =
    Boolean(rawUser.readOnly) ||
    normalizedGroups.some((group) => group.toLowerCase() === "readonly role") ||
    rawRole === "readonly" ||
    rawRole === "read_only";

  const normalizedTenantId =
    typeof rawUser.tenantId === "string" && rawUser.tenantId.trim().length > 0
      ? rawUser.tenantId.trim()
      : undefined;
  const normalizedTenants = Array.isArray(rawUser.tenants)
    ? rawUser.tenants
        .map((tenant) => {
          if (!tenant || typeof tenant !== "object") {
            return null;
          }

          const identifier =
            typeof tenant.id === "string" && tenant.id.trim().length > 0
              ? tenant.id.trim()
              : undefined;
          if (!identifier) {
            return null;
          }

          const normalizedTenant: {
            id: string;
            name?: string;
            role?: string;
            groups?: string[];
            permissions?: string[];
          } = {
            id: identifier,
          };

          if (
            typeof tenant.name === "string" &&
            tenant.name.trim().length > 0
          ) {
            normalizedTenant.name = tenant.name.trim();
          }

          if (
            typeof tenant.role === "string" &&
            tenant.role.trim().length > 0
          ) {
            normalizedTenant.role = tenant.role.trim().toLowerCase();
          }

          if (Array.isArray(tenant.groups)) {
            normalizedTenant.groups = tenant.groups
              .filter(
                (value): value is string =>
                  typeof value === "string" && value.trim().length > 0,
              )
              .map((value) => value.trim());
          }

          if (Array.isArray(tenant.permissions)) {
            normalizedTenant.permissions = tenant.permissions
              .filter(
                (value): value is string =>
                  typeof value === "string" && value.trim().length > 0,
              )
              .map((value) => value.trim());
          }

          return normalizedTenant;
        })
        .filter(
          (
            tenant,
          ): tenant is {
            id: string;
            name?: string;
            role?: string;
            groups?: string[];
            permissions?: string[];
          } => Boolean(tenant),
        )
    : undefined;

  const normalizedMfa = Object.keys(rawMfa).length
    ? {
        ...rawMfa,
        totpEnabled: Boolean(rawMfa.totpEnabled ?? derivedMfaEnabled),
        totpPending: Boolean(rawMfa.totpPending ?? derivedMfaPending),
      }
    : {
        totpEnabled: derivedMfaEnabled,
        totpPending: derivedMfaPending,
      };

  const normalizedUser = identifier
    ? {
        ...rawUser,
        id: identifier,
        uuid: identifier,
        proxyUuid:
          typeof rawUser.proxyUuid === "string" ? rawUser.proxyUuid.trim() : "",
      }
    : rawUser;
  const publicEmail = resolvePublicUserEmail({
    email: normalizedUser.email,
    role: normalizedRole,
  });
  const serviceReadiness = normalizeServiceReadiness(rawUser.serviceReadiness);

  return NextResponse.json({
    user: {
      ...normalizedUser,
      email: publicEmail,
      mfaEnabled: derivedMfaEnabled,
      mfaPending: derivedMfaPending,
      mfa: normalizedMfa,
      emailVerified: Boolean(rawUser.emailVerified),
      passwordSet: Boolean(rawUser.passwordSet),
      ...(serviceReadiness ? { serviceReadiness } : {}),
      role: normalizedRole,
      isRoot: ["root", "super_admin"].includes(
        rawUser.role?.trim().toLowerCase() ?? "",
      ),
      groups: normalizedGroups,
      permissions: normalizedPermissions,
      readOnly: normalizedReadOnly,
      tenantId: normalizedTenantId,
      tenants: normalizedTenants,
    },
  });
}

export async function DELETE(request: NextRequest) {
  const requestHost = resolveForwardedHost(request);
  const accountApiBase = getAccountServiceApiBaseUrl(requestHost);
  const cookieStore = await cookies();
  const token = cookieStore.get(SESSION_COOKIE_NAME)?.value;
  if (token) {
    await fetch(`${accountApiBase}/session`, {
      method: "DELETE",
      headers: {
        Authorization: `Bearer ${token}`,
      },
      cache: "no-store",
    }).catch(() => null);
  }

  const response = NextResponse.json({ success: true });
  clearSessionCookie(response, requestHost ?? undefined);
  return response;
}
