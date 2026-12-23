"use client";

import { useState, type FormEvent } from "react";
import BoundaryLink from "@/components/common/BoundaryLink";
import {
  AUTH_CHECKBOX_CLASS,
  AUTH_INPUT_CLASS,
  AUTH_PRIMARY_BUTTON_CLASS,
  AUTH_TEXT_LINK_CLASS,
} from "@/components/auth/AuthLayout";
import { useLanguage } from "@/i18n/LanguageProvider";
import { translations } from "@/i18n/translations";
import {
  safeAuthDestination,
  XCONNECT_APP_REGISTRATION_COMPLETE,
} from "@/lib/auth-navigation";
import {
  markXConnectReturnNoticePending,
  USER_CENTER_PATH,
} from "@/lib/xconnect-return-notice";
import { useReferralAttribution } from "@/state/referral-attribution";

export type OAuthEmailBindingInfo = { email: string; emailSent: boolean };

export async function exchangeBrowserOAuth(payload: Record<string, string>) {
  const response = await fetch("/api/auth/token/exchange", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
    cache: "no-store",
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok)
    throw new Error(
      typeof data.error === "string" ? data.error : "exchange_failed",
    );
  return data;
}

export default function OAuthEmailBinding({
  info,
  destination,
}: {
  info: OAuthEmailBindingInfo;
  destination: string | null;
}) {
  const { language } = useLanguage();
  const { form, alerts } = translations[language].auth.register;
  const [sent, setSent] = useState(info.emailSent);
  const [code, setCode] = useState("");
  const [agreed, setAgreed] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [expired, setExpired] = useState(false);

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (busy || expired || (sent && (!agreed || code.length !== 6))) return;
    setBusy(true);
    setError(null);
    try {
      await submitAction(sent ? "confirm_email" : "send_email");
    } finally {
      setBusy(false);
    }
  };

  const submitAction = async (action: "send_email" | "confirm_email") => {
    try {
      const data = await exchangeBrowserOAuth({
        action,
        ...(action === "confirm_email" ? { code } : {}),
      });
      if (action === "send_email") {
        setSent(true);
        setCode("");
        return;
      }
      useReferralAttribution.getState().clear();
      const target =
        safeAuthDestination(data.redirectTo) ?? destination ?? USER_CENTER_PATH;
      if (target === XCONNECT_APP_REGISTRATION_COMPLETE) {
        markXConnectReturnNoticePending();
        window.location.assign(USER_CENTER_PATH);
        return;
      }
      window.location.assign(target);
    } catch (e) {
      const reason = e instanceof Error ? e.message : "";
      if (
        reason === "oauth_enrollment_expired" ||
        reason === "verification_locked"
      ) {
        setExpired(true);
      }
      if (reason === "verification_required") setSent(false);
      setError(
        reason === "invalid_code"
          ? (alerts.invalidCode ?? alerts.genericError)
          : alerts.genericError,
      );
    }
  };

  return (
    <form onSubmit={submit} className="space-y-4">
      <label className="block space-y-1.5">
        <span>{form.email}</span>
        <input
          type="email"
          value={info.email}
          readOnly
          className={AUTH_INPUT_CLASS}
        />
      </label>
      {sent && (
        <>
          <label className="block space-y-1.5">
            <span>{form.verificationCodeLabel}</span>
            <input
              inputMode="numeric"
              autoComplete="one-time-code"
              value={code}
              onChange={(event) =>
                setCode(event.target.value.replace(/\D/g, "").slice(0, 6))
              }
              required
              className={AUTH_INPUT_CLASS}
            />
          </label>
          <button
            type="button"
            className={AUTH_TEXT_LINK_CLASS}
            disabled={busy || expired}
            onClick={async () => {
              setBusy(true);
              setError(null);
              try {
                await submitAction("send_email");
              } finally {
                setBusy(false);
              }
            }}
          >
            {form.verificationCodeResend}
          </button>
          <div className="flex items-start gap-2">
            <input
              id="oauth-registration-agreement"
              type="checkbox"
              checked={agreed}
              onChange={(event) => setAgreed(event.target.checked)}
              className={AUTH_CHECKBOX_CLASS}
            />
            <label htmlFor="oauth-registration-agreement">
              {form.agreement}{" "}
              <BoundaryLink href="/docs" className={AUTH_TEXT_LINK_CLASS}>
                {form.terms}
              </BoundaryLink>
            </label>
          </div>
        </>
      )}
      {sent && !error && (
        <p role="status" className="text-sm">
          {
            translations[language].auth.emailVerification.alerts
              .verificationSent
          }
        </p>
      )}
      {error && (
        <p role="alert" className="text-sm text-red-700">
          {error}
        </p>
      )}
      <button
        type="submit"
        disabled={busy || expired || (sent && (!agreed || code.length !== 6))}
        className={`w-full ${AUTH_PRIMARY_BUTTON_CLASS}`}
      >
        {sent
          ? (form.verifySubmit ?? form.submit)
          : translations[language].auth.emailVerification.form.submit}
      </button>
    </form>
  );
}
