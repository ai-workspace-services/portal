"use client";

import { useSearchParams } from "next/navigation";
import useSWR from "swr";

import {
  XdsBadge,
  XdsCard,
  XdsCardBody,
  XdsCardHead,
} from "@/components/ui/xds";

export const OAUTH_IDENTITIES_KEY = "/api/auth/oauth/identities";

export type OAuthProvider = "google" | "github" | "apple";
export const OAUTH_PROVIDERS: OAuthProvider[] = ["google", "github", "apple"];

type IdentitiesResponse = {
  identities?: Array<{ provider?: string; email?: string }>;
  availableProviders?: string[];
};

async function fetchIdentities(url: string): Promise<IdentitiesResponse> {
  const response = await fetch(url, {
    credentials: "include",
    cache: "no-store",
    headers: { Accept: "application/json" },
  });
  if (!response.ok) throw new Error(`identities_${response.status}`);
  return (await response.json()) as IdentitiesResponse;
}

function providerName(provider: OAuthProvider, zh: boolean) {
  if (provider === "google") return "Google";
  if (provider === "github") return "GitHub";
  return zh ? "Apple（国际版）" : "Apple (Global)";
}

export function oauthLinkHref(provider: OAuthProvider) {
  const query = new URLSearchParams({ mode: "link", return_to: "/panel" });
  return `/api/auth/oauth/login/${provider}?${query}`;
}

function linkErrorMessage(code: string, zh: boolean) {
  if (code === "identity_already_linked") {
    return zh
      ? "该第三方账号已绑定到其他账户"
      : "This third-party account is already linked to another account";
  }
  return zh
    ? `绑定失败（${code}），请稍后重试`
    : `Linking failed (${code}). Please try again.`;
}

export default function ConnectedAccountsCard({ zh }: { zh: boolean }) {
  const searchParams = useSearchParams();
  const { data } = useSWR<IdentitiesResponse>(
    OAUTH_IDENTITIES_KEY,
    fetchIdentities,
  );
  const linkedParam = searchParams?.get("oauth_linked") ?? "";
  const errorParam = searchParams?.get("oauth_link_error") ?? "";
  const linked = new Set(
    (data?.identities ?? []).map((item) => item.provider?.toLowerCase()),
  );
  if (OAUTH_PROVIDERS.includes(linkedParam as OAuthProvider)) {
    linked.add(linkedParam);
  }

  return (
    <XdsCard data-testid="connected-accounts-card">
      <XdsCardHead
        title={zh ? "关联第三方登录" : "Connected Sign-in Accounts"}
      />
      <XdsCardBody>
        {OAUTH_PROVIDERS.includes(linkedParam as OAuthProvider) ? (
          <div
            role="status"
            className="mb-3 rounded-lg border border-emerald-300/70 bg-emerald-50/80 p-3 text-sm text-emerald-950"
          >
            {zh
              ? `已成功绑定 ${providerName(linkedParam as OAuthProvider, zh)}`
              : `${providerName(linkedParam as OAuthProvider, zh)} linked successfully`}
          </div>
        ) : null}
        {errorParam ? (
          <div
            role="alert"
            className="mb-3 rounded-lg border border-amber-300/80 bg-amber-50/90 p-3 text-sm text-amber-950"
          >
            {linkErrorMessage(errorParam, zh)}
          </div>
        ) : null}
        <ul className="divide-y divide-[color:var(--color-surface-border)]">
          {OAUTH_PROVIDERS.map((provider) => (
            <li
              key={provider}
              className="flex min-h-12 items-center justify-between gap-3"
            >
              <span className="text-sm font-medium">
                {providerName(provider, zh)}
              </span>
              {linked.has(provider) ? (
                <XdsBadge tone="success">{zh ? "已绑定" : "Linked"}</XdsBadge>
              ) : (
                <a
                  className="xds-btn xds-btn-secondary xds-btn-sm"
                  href={oauthLinkHref(provider)}
                  aria-label={`${zh ? "绑定" : "Link"} ${providerName(provider, zh)}`}
                >
                  {zh ? "绑定" : "Link"}
                </a>
              )}
            </li>
          ))}
        </ul>
      </XdsCardBody>
    </XdsCard>
  );
}
