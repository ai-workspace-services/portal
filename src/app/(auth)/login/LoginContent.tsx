"use client";

import {
  FormEvent,
  ReactNode,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import {
  buildAuthHref,
  buildOAuthHref,
  safeAuthDestination,
  XCONNECT_APP_REGISTRATION_COMPLETE,
} from "@/lib/auth-navigation";
import { useReferralAttribution } from "@/state/referral-attribution";
import OAuthEmailBinding, {
  exchangeBrowserOAuth,
  type OAuthEmailBindingInfo,
} from "@/components/auth/OAuthEmailBinding";
import BoundaryLink from "@/components/common/BoundaryLink";
import { useRouter, useSearchParams } from "next/navigation";
import { Apple, Github, Google, Microsoft } from "@/components/icons/brand";
import { Eye, EyeOff, Lock, User } from "lucide-react";

import {
  AUTH_CHECKBOX_CLASS,
  AUTH_INPUT_CLASS,
  AUTH_PRIMARY_BUTTON_CLASS,
  AUTH_TEXT_LINK_CLASS,
  AuthLayout,
  AuthLayoutSocialButton,
} from "@components/auth/AuthLayout";
import {
  markXConnectReturnNoticePending,
  USER_CENTER_PATH,
} from "@/lib/xconnect-return-notice";
import { useLanguage } from "@i18n/LanguageProvider";
import { translations } from "@i18n/translations";

type LoginContentProps = {
  accountServiceBaseUrl: string;
  children?: ReactNode;
};

export default function LoginContent({
  accountServiceBaseUrl,
  children,
}: LoginContentProps) {
  const { language } = useLanguage();
  const t = translations[language].auth.login;
  const pageCopy = translations[language].login;
  const alerts = t.alerts;
  const searchParams = useSearchParams();
  const router = useRouter();
  const referralCode = useReferralAttribution((s) => s.referralCode);
  const captureReferralLocation = useReferralAttribution(
    (s) => s.captureLocation,
  );
  useEffect(() => {
    captureReferralLocation();
  }, [captureReferralLocation]);

  useEffect(() => {
    const sensitiveKeys = ["username", "password", "email"];
    const hasSensitiveParams = sensitiveKeys.some((key) =>
      searchParams.has(key),
    );

    if (!hasSensitiveParams) {
      return;
    }

    const sanitized = new URLSearchParams(searchParams.toString());
    sensitiveKeys.forEach((key) => sanitized.delete(key));

    const queryString = sanitized.toString();
    router.replace(queryString ? `/login?${queryString}` : "/login", {
      scroll: false,
    });
  }, [router, searchParams]);

  const errorParam = searchParams.get("error");
  const registeredParam = searchParams.get("registered");
  const setupMfaParam = searchParams.get("setupMfa");
  const redirectParam = safeAuthDestination(
    searchParams.get("redirect") ?? searchParams.get("returnTo"),
  );
  const fromXConnectApp = redirectParam === XCONNECT_APP_REGISTRATION_COMPLETE;

  const normalize = useCallback(
    (value: string) =>
      value
        .trim()
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, "_")
        .replace(/^_+|_+$/g, ""),
    [],
  );

  const loginUrl =
    process.env.NEXT_PUBLIC_LOGIN_URL ||
    `${accountServiceBaseUrl}/api/auth/login`;

  const githubAuthUrl = buildOAuthHref("github", redirectParam, referralCode);
  const googleAuthUrl = buildOAuthHref("google", redirectParam, referralCode);
  const appleAuthUrl = buildOAuthHref("apple", redirectParam, referralCode);
  const [binding, setBinding] = useState<OAuthEmailBindingInfo | null>(null);
  const startedExchange = useRef<string | null>(null);
  const exchangeCode = searchParams.get("exchange_code");
  const resumeBinding = searchParams.get("bind_email") === "1";
  const socialButtonsDisabled = Boolean(exchangeCode || resumeBinding);

  useEffect(() => {
    const key = exchangeCode ?? (resumeBinding ? "email_status" : null);
    if (!key || startedExchange.current === key) return;
    startedExchange.current = key;
    setIsSubmitting(true);

    void exchangeBrowserOAuth(
      exchangeCode ? { exchangeCode } : { action: "email_status" },
    )
      .then((data) => {
        if (
          data.requiresEmailBinding === true &&
          typeof data.email === "string"
        ) {
          startedExchange.current = "email_status";
          setBinding({ email: data.email, emailSent: data.emailSent === true });
          const bindUrl = new URL(
            buildAuthHref("/login", redirectParam),
            window.location.origin,
          );
          bindUrl.searchParams.set("bind_email", "1");
          window.history.replaceState(
            null,
            "",
            bindUrl.pathname + bindUrl.search,
          );
          return;
        }
        if (redirectParam === XCONNECT_APP_REGISTRATION_COMPLETE) {
          markXConnectReturnNoticePending();
          window.location.assign(USER_CENTER_PATH);
          return;
        }
        window.location.assign(redirectParam ?? USER_CENTER_PATH);
      })
      .catch(() => {
        window.history.replaceState(
          null,
          "",
          buildAuthHref("/login", redirectParam, referralCode),
        );
        setAlert({ type: "error", message: alerts.genericError });
      })
      .finally(() => setIsSubmitting(false));
  }, [
    exchangeCode,
    resumeBinding,
    redirectParam,
    referralCode,
    alerts.genericError,
  ]);

  const loginUrlRef = useRef(loginUrl);

  const deriveSameOriginLoginFallback = useCallback(
    (url: string): string | undefined => {
      if (typeof window === "undefined") {
        return undefined;
      }

      try {
        const currentOrigin = window.location.origin;
        const parsed = new URL(url, currentOrigin);

        if (parsed.origin === currentOrigin) {
          const relative =
            `${parsed.pathname}${parsed.search}${parsed.hash}` ||
            "/api/auth/login";
          return relative;
        }

        const localHostnames = new Set(["localhost", "127.0.0.1", "[::1]"]);
        const parsedHostname = parsed.hostname.toLowerCase();
        const browserHostname = window.location.hostname.toLowerCase();

        const parsedIsLocal = localHostnames.has(parsedHostname);
        const browserIsLocal = localHostnames.has(browserHostname);

        if (!browserIsLocal && parsedIsLocal) {
          const relative =
            `${parsed.pathname}${parsed.search}${parsed.hash}` ||
            "/api/auth/login";
          return relative;
        }

        if (
          window.location.protocol === "https:" &&
          parsed.protocol === "http:" &&
          parsedHostname === browserHostname
        ) {
          parsed.protocol = "https:";
          return parsed.toString();
        }
      } catch (error) {
        console.warn("Failed to derive same-origin login fallback", error);
      }

      return undefined;
    },
    [],
  );

  useEffect(() => {
    loginUrlRef.current = loginUrl;
  }, [loginUrl]);

  const initialAlert = useMemo(() => {
    const successMessages: string[] = [];
    if (registeredParam === "1") {
      successMessages.push(alerts.registered);
    }
    if (setupMfaParam === "1") {
      const setupRequiredMessage =
        alerts.mfa?.setupRequired ?? alerts.genericError;
      if (setupRequiredMessage) {
        successMessages.push(setupRequiredMessage);
      }
    }

    if (successMessages.length > 0) {
      return { type: "success", message: successMessages.join(" ") } as const;
    }

    if (!errorParam) {
      return null;
    }

    const normalizedError = normalize(errorParam);
    const errorMap: Record<string, string> = {
      missing_credentials: alerts.missingCredentials,
      email_and_password_are_required: alerts.missingCredentials,
      invalid_credentials: alerts.invalidCredentials,
      user_not_found: alerts.userNotFound ?? alerts.genericError,
      credentials_in_query: alerts.genericError,
      invalid_request: alerts.genericError,
      oauth_cancelled: alerts.oauthCancelled,
      oauth_unavailable: pageCopy.serviceUnavailable ?? alerts.genericError,
      // Codes a route guard forwards after the session resolved to no user.
      // These arrive with working credentials, so the invalid-credentials
      // copy would send the user to reset a password that is fine.
      account_suspended: pageCopy.accountSuspended,
      session_unavailable: pageCopy.serviceUnavailable ?? alerts.genericError,
      session_user_unidentified:
        pageCopy.serviceUnavailable ?? alerts.genericError,
    };
    const message = errorMap[normalizedError] ?? alerts.genericError;
    return { type: "error", message } as const;
  }, [alerts, errorParam, normalize, pageCopy, registeredParam, setupMfaParam]);

  const [alert, setAlert] = useState(initialAlert);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [reactivationRequired, setReactivationRequired] = useState(false);
  const [reactivationEmail, setReactivationEmail] = useState("");
  const [reactivationCode, setReactivationCode] = useState("");
  const [isReactivating, setIsReactivating] = useState(false);
  const [showPassword, setShowPassword] = useState(false);

  useEffect(() => {
    setAlert(initialAlert);
    setReactivationRequired(false);
  }, [initialAlert]);

  const handleReactivate = useCallback(async () => {
    const email = reactivationEmail.trim().toLowerCase();
    const code = reactivationCode.trim();
    if (!email || code.length !== 6) {
      setAlert({
        type: "error",
        message: t.reactivation.missingFields,
      });
      return;
    }
    setIsReactivating(true);
    try {
      const response = await fetch("/api/auth/account/reactivate", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Accept: "application/json",
        },
        body: JSON.stringify({ email, code }),
      });
      if (!response.ok) {
        setAlert({
          type: "error",
          message: t.reactivation.invalidCode,
        });
        return;
      }
      window.location.assign(
        redirectParam &&
          redirectParam.startsWith("/") &&
          !redirectParam.startsWith("//")
          ? redirectParam
          : "/panel",
      );
    } catch (error) {
      console.error("Failed to reactivate account", error);
      setAlert({ type: "error", message: alerts.genericError });
    } finally {
      setIsReactivating(false);
    }
  }, [
    alerts.genericError,
    reactivationCode,
    reactivationEmail,
    redirectParam,
    t.reactivation.invalidCode,
    t.reactivation.missingFields,
  ]);

  const handleSubmit = useCallback(
    async (event: FormEvent<HTMLFormElement>) => {
      event.preventDefault();
      if (isSubmitting) {
        return;
      }

      const formData = new FormData(event.currentTarget);
      const username = String(formData.get("username") ?? "").trim();
      const password = String(formData.get("password") ?? "");
      const remember = formData.get("remember") === "on";

      if (!username || !password) {
        setAlert({ type: "error", message: alerts.missingCredentials });
        return;
      }

      setIsSubmitting(true);
      setAlert(null);

      try {
        const requestPayload = {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Accept: "application/json",
          },
          body: JSON.stringify({
            username,
            password,
            remember,
          }),
        } as const;

        let response: Response;
        let usedUrl = loginUrlRef.current;

        try {
          response = await fetch(usedUrl, requestPayload);
        } catch (primaryError) {
          const sameOriginFallback = deriveSameOriginLoginFallback(usedUrl);
          if (sameOriginFallback && sameOriginFallback !== usedUrl) {
            try {
              response = await fetch(sameOriginFallback, requestPayload);
              loginUrlRef.current = sameOriginFallback;
              usedUrl = sameOriginFallback;
            } catch (fallbackError) {
              console.error(
                "Primary login request failed, same-origin fallback also failed",
                fallbackError,
              );
              throw fallbackError;
            }
          } else {
            const httpsPattern = /^https:/i;
            if (httpsPattern.test(usedUrl)) {
              const insecureUrl = usedUrl.replace(httpsPattern, "http:");

              try {
                response = await fetch(insecureUrl, requestPayload);
                loginUrlRef.current = insecureUrl;
                usedUrl = insecureUrl;
              } catch (fallbackError) {
                console.error(
                  "Primary login request failed, insecure fallback also failed",
                  fallbackError,
                );
                throw fallbackError;
              }
            } else {
              throw primaryError;
            }
          }
        }

        if (!response.ok) {
          let errorCode = "invalid_credentials";
          try {
            const data = await response.json();
            if (typeof data?.error === "string") {
              errorCode = data.error;
            }
          } catch (error) {
            console.error("Failed to parse login response", error);
          }

          const errorMap: Record<string, string> = {
            account_suspended: pageCopy.accountSuspended,
            invalid_credentials: alerts.invalidCredentials,
            missing_credentials: alerts.missingCredentials,
            user_not_found: alerts.userNotFound ?? alerts.genericError,
            invalid_request: alerts.genericError,
            credentials_in_query: alerts.genericError,
          };

          if (errorCode === "account_archived") {
            setReactivationEmail(username);
            setReactivationRequired(true);
            setAlert({
              type: "error",
              message: t.reactivation.archivedNotice,
            });
            return;
          }

          setAlert({
            type: "error",
            message: errorMap[normalize(errorCode)] ?? alerts.genericError,
          });
          return;
        }

        const data: { redirectTo?: string } = await response
          .json()
          .catch(() => ({}));
        const redirectTarget =
          redirectParam &&
          redirectParam.startsWith("/") &&
          !redirectParam.startsWith("//")
            ? redirectParam
            : undefined;
        const target =
          redirectTarget || safeAuthDestination(data?.redirectTo) || "/panel";
        window.location.assign(target);
      } catch (error) {
        console.error("Failed to submit login request", error);
        setAlert({ type: "error", message: alerts.genericError });
      } finally {
        setIsSubmitting(false);
      }
    },
    [
      alerts,
      deriveSameOriginLoginFallback,
      isSubmitting,
      normalize,
      redirectParam,
      pageCopy.accountSuspended,
      t.reactivation.archivedNotice,
    ],
  );

  const socialButtons = useMemo<AuthLayoutSocialButton[]>(() => {
    return [
      {
        label: t.social.google,
        href: googleAuthUrl,
        icon: <Google className="h-[18px] w-[18px] shrink-0" aria-hidden />,
        disabled: socialButtonsDisabled,
      },
      {
        label: t.social.github,
        href: githubAuthUrl,
        icon: <Github className="h-[18px] w-[18px] shrink-0" aria-hidden />,
        disabled: socialButtonsDisabled,
      },
      {
        label: t.social.apple,
        href: appleAuthUrl,
        icon: <Apple className="h-[18px] w-[18px] shrink-0" aria-hidden />,
        disabled: socialButtonsDisabled,
      },
      {
        label: t.social.microsoft,
        icon: <Microsoft className="h-[17px] w-[17px] shrink-0" aria-hidden />,
        badge: t.social.comingSoon,
        disabled: true,
      },
    ];
  }, [
    appleAuthUrl,
    githubAuthUrl,
    googleAuthUrl,
    socialButtonsDisabled,
    t.social.apple,
    t.social.comingSoon,
    t.social.github,
    t.social.google,
    t.social.microsoft,
  ]);

  const formContent = useMemo(() => {
    if (children) {
      return children;
    }

    return (
      <div className="space-y-4">
        <form
          className="space-y-3"
          method="post"
          onSubmit={handleSubmit}
          noValidate
        >
          <div>
            <label htmlFor="login-username" className="sr-only">
              {t.form.email}
            </label>
            <div className="relative">
              <User
                aria-hidden="true"
                className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-[#98a1b2] dark:text-[#b1bccb]"
              />
              <input
                id="login-username"
                name="username"
                type="email"
                inputMode="email"
                autoComplete="username"
                autoCapitalize="none"
                autoCorrect="off"
                spellCheck={false}
                placeholder={t.form.emailPlaceholder}
                className={`${AUTH_INPUT_CLASS} pl-11`}
                required
              />
            </div>
          </div>
          <div>
            <label htmlFor="login-password" className="sr-only">
              {t.form.password}
            </label>
            <div className="relative">
              <Lock
                aria-hidden="true"
                className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-[#98a1b2] dark:text-[#b1bccb]"
              />
              <input
                id="login-password"
                name="password"
                type={showPassword ? "text" : "password"}
                autoComplete="current-password"
                placeholder={t.form.passwordPlaceholder}
                className={`${AUTH_INPUT_CLASS} pl-11 pr-12`}
                required
              />
              <button
                type="button"
                aria-label={
                  showPassword ? t.form.hidePassword : t.form.showPassword
                }
                title={showPassword ? t.form.hidePassword : t.form.showPassword}
                onClick={() => setShowPassword((visible) => !visible)}
                onMouseDown={(event) => event.preventDefault()}
                className="absolute right-1.5 top-1/2 inline-flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-full text-[#98a1b2] transition hover:text-[#141920] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0058bd]/35 dark:text-[#b1bccb] dark:hover:text-[#e1e6ef] dark:focus-visible:ring-[#abc9ec]"
              >
                {showPassword ? (
                  <EyeOff className="h-4 w-4" aria-hidden="true" />
                ) : (
                  <Eye className="h-4 w-4" aria-hidden="true" />
                )}
              </button>
            </div>
          </div>
          <div className="flex items-center justify-between pt-0.5 text-xs">
            <label className="inline-flex min-h-[36px] cursor-pointer select-none items-center gap-2 text-[#525c6e] dark:text-[#bac4d3]">
              <input
                type="checkbox"
                name="remember"
                className={AUTH_CHECKBOX_CLASS}
              />
              <span>{t.form.remember}</span>
            </label>
            <BoundaryLink
              href="/account-recovery"
              className={`${AUTH_TEXT_LINK_CLASS} inline-flex min-h-[36px] items-center font-medium`}
            >
              {t.forgotPassword}
            </BoundaryLink>
          </div>
          <button
            type="submit"
            disabled={isSubmitting}
            aria-busy={isSubmitting}
            className={`w-full ${AUTH_PRIMARY_BUTTON_CLASS}`}
          >
            {isSubmitting
              ? (t.form.submitting ?? t.form.submit)
              : t.form.submit}
          </button>
        </form>
        {reactivationRequired ? (
          <div className="space-y-3 rounded-2xl border border-amber-300/70 bg-amber-50/90 p-4 dark:border-amber-500/35 dark:bg-amber-950/30">
            <p className="text-xs leading-5 text-amber-950 dark:text-amber-100">
              {t.reactivation.prompt}
            </p>
            <input
              value={reactivationEmail}
              onChange={(event) => setReactivationEmail(event.target.value)}
              type="email"
              inputMode="email"
              autoComplete="email"
              autoCapitalize="none"
              autoCorrect="off"
              spellCheck={false}
              placeholder={t.reactivation.emailPlaceholder}
              className={AUTH_INPUT_CLASS}
            />
            <input
              value={reactivationCode}
              onChange={(event) =>
                setReactivationCode(
                  event.target.value.replace(/\D/g, "").slice(0, 6),
                )
              }
              inputMode="numeric"
              autoComplete="one-time-code"
              placeholder={t.reactivation.codePlaceholder}
              className={AUTH_INPUT_CLASS}
            />
            <button
              type="button"
              disabled={isReactivating}
              onClick={handleReactivate}
              className={`w-full ${AUTH_PRIMARY_BUTTON_CLASS}`}
            >
              {isReactivating
                ? t.reactivation.submitting
                : t.reactivation.submit}
            </button>
          </div>
        ) : null}
      </div>
    );
  }, [
    children,
    handleReactivate,
    handleSubmit,
    isReactivating,
    reactivationCode,
    reactivationEmail,
    reactivationRequired,
    showPassword,
    isSubmitting,
    t,
  ]);
  const authCopy = translations[language].auth;
  if (binding) {
    const registration = authCopy.register;
    return (
      <AuthLayout
        mode="register"
        title={registration.form.title}
        description={registration.form.otpSubtitle}
        backHomeLabel={authCopy.backHome}
        brandName={
          fromXConnectApp ? authCopy.brandXConnect : authCopy.brandConsole
        }
        xconnectAppFlow={fromXConnectApp}
        authDestination={redirectParam}
        referralCode={referralCode}
        socialButtons={[]}
        switchAction={{
          text: registration.loginPrompt.text,
          linkLabel: registration.loginPrompt.link,
          href: buildAuthHref("/login", redirectParam, referralCode),
        }}
      >
        <OAuthEmailBinding info={binding} destination={redirectParam} />
      </AuthLayout>
    );
  }
  return (
    <AuthLayout
      mode="login"
      title={t.form.title}
      description={t.form.subtitle}
      alert={alert}
      backHomeLabel={authCopy.backHome}
      brandName={
        fromXConnectApp ? authCopy.brandXConnect : authCopy.brandConsole
      }
      socialHeading={t.social.title}
      socialToggleLabel={t.social.advancedOptions}
      socialButtons={socialButtons}
      socialNotice={t.social.appleGlobalNotice}
      xconnectAppFlow={fromXConnectApp}
      authDestination={redirectParam}
      referralCode={referralCode}
      switchAction={{
        text: t.registerPrompt.text,
        linkLabel: t.registerPrompt.link,
        href: buildAuthHref("/register", redirectParam, referralCode),
      }}
      bottomNote={fromXConnectApp ? undefined : t.bottomNote}
    >
      {formContent}
    </AuthLayout>
  );
}
