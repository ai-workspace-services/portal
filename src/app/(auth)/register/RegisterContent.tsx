"use client";

import BoundaryLink from "@/components/common/BoundaryLink";
import { Apple, Github, Google, Microsoft } from "@/components/icons/brand";
import { Eye, EyeOff, Lock, Mail, User } from "lucide-react";
import {
  ChangeEvent,
  ClipboardEvent,
  FormEvent,
  KeyboardEvent,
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
import {
  markXConnectReturnNoticePending,
  USER_CENTER_PATH,
} from "@/lib/xconnect-return-notice";
import { useReferralAttribution } from "@/state/referral-attribution";
import { useRouter, useSearchParams } from "next/navigation";

import {
  AUTH_CHECKBOX_CLASS,
  AUTH_CODE_INPUT_CLASS,
  AUTH_HINT_PANEL_CLASS,
  AUTH_INPUT_CLASS,
  AUTH_PRIMARY_BUTTON_CLASS,
  AUTH_TEXT_LINK_CLASS,
  AuthLayout,
  AuthLayoutSocialButton,
} from "@components/auth/AuthLayout";
import { useLanguage } from "@i18n/LanguageProvider";
import { translations } from "@i18n/translations";

type AlertState = { type: "error" | "success" | "info"; message: string };

const VERIFICATION_CODE_LENGTH = 6;
const RESEND_COOLDOWN_SECONDS = 60;
const EMAIL_PATTERN = /^[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}$/;
const PASSWORD_STRENGTH_PATTERN = /^(?=.*[A-Za-z])(?=.*\d).{8,}$/;
const USERNAME_PATTERN = /^[a-zA-Z][a-zA-Z0-9]{3,15}$/;

type RegisterContentProps = {
  accountServiceBaseUrl: string;
};

export default function RegisterContent({
  accountServiceBaseUrl,
}: RegisterContentProps) {
  const { language } = useLanguage();
  const referralCode = useReferralAttribution((s) => s.referralCode);
  const captureReferralLocation = useReferralAttribution(
    (s) => s.captureLocation,
  );
  useEffect(() => {
    captureReferralLocation();
  }, [captureReferralLocation]);
  const t = translations[language].auth.register;
  const alerts = t.alerts;
  const [policy, setPolicy] = useState<{
    mode: "email" | "open";
    emailVerificationRequired: boolean;
  } | null>(null);
  useEffect(() => {
    const controller = new AbortController();
    fetch("/api/auth/registration-policy", {
      cache: "no-store",
      signal: controller.signal,
    })
      .then(async (response) => {
        if (!response.ok) throw new Error("registration unavailable");
        const data = await response.json();
        if (
          !["email", "open"].includes(data.mode) ||
          typeof data.emailVerificationRequired !== "boolean"
        )
          throw new Error("invalid registration policy");
        setPolicy(data);
      })
      .catch(() => {
        if (!controller.signal.aborted)
          setAlert({
            type: "error",
            message: t.form.registrationUnavailable,
          });
      });
    return () => controller.abort();
  }, [t.form.registrationUnavailable]);

  const searchParams = useSearchParams();
  const router = useRouter();
  const returnTo = useMemo(
    () =>
      safeAuthDestination(
        searchParams.get("returnTo") ?? searchParams.get("redirect"),
      ),
    [searchParams],
  );
  const fromXConnectApp = returnTo === XCONNECT_APP_REGISTRATION_COMPLETE;

  // Wizard Step State: 0 = Info, 1 = Verification, 2 = Success (Processing/Redirecting)
  const [currentStep, setCurrentStep] = useState<0 | 1 | 2>(0);
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);

  const isSocialAuthVisible = currentStep === 0;
  const githubAuthUrl = buildOAuthHref("github", returnTo, referralCode);
  const googleAuthUrl = buildOAuthHref("google", returnTo, referralCode);
  const appleAuthUrl = buildOAuthHref("apple", returnTo, referralCode);

  const socialButtons = useMemo<AuthLayoutSocialButton[]>(() => {
    if (!isSocialAuthVisible) {
      return [];
    }

    return [
      {
        label: t.social.google,
        href: googleAuthUrl,
        icon: <Google className="h-[18px] w-[18px] shrink-0" aria-hidden />,
      },
      {
        label: t.social.github,
        href: githubAuthUrl,
        icon: <Github className="h-[18px] w-[18px] shrink-0" aria-hidden />,
      },
      {
        label: t.social.apple,
        href: appleAuthUrl,
        icon: <Apple className="h-[18px] w-[18px] shrink-0" aria-hidden />,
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
    isSocialAuthVisible,
    t.social.apple,
    t.social.comingSoon,
    t.social.github,
    t.social.google,
    t.social.microsoft,
  ]);

  useEffect(() => {
    const sensitiveKeys = ["username", "password", "confirmPassword", "email"];
    const hasSensitiveParams = sensitiveKeys.some((key) =>
      searchParams.has(key),
    );

    if (!hasSensitiveParams) {
      return;
    }

    const sanitized = new URLSearchParams(searchParams.toString());
    sensitiveKeys.forEach((key) => sanitized.delete(key));

    const queryString = sanitized.toString();
    router.replace(queryString ? `/register?${queryString}` : "/register", {
      scroll: false,
    });
  }, [router, searchParams]);

  const normalize = useCallback(
    (value: string) =>
      value
        .trim()
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, "_")
        .replace(/^_+|_+$/g, ""),
    [],
  );

  const initialAlert = useMemo<AlertState | null>(() => {
    const errorParam = searchParams.get("error");
    const successParam = searchParams.get("success");

    if (successParam === "1") {
      return { type: "success", message: alerts.success };
    }

    if (!errorParam) {
      return null;
    }

    const normalizedError = normalize(errorParam);
    const errorMap: Record<string, string> = {
      missing_fields: alerts.missingFields,
      email_and_password_are_required: alerts.missingFields,
      password_mismatch: alerts.passwordMismatch,
      user_already_exists: alerts.userExists,
      email_must_be_a_valid_address: alerts.invalidEmail,
      password_must_be_at_least_8_characters: alerts.weakPassword,
      email_already_exists: t.form.emailAlreadyExists,
      name_already_exists: alerts.usernameExists ?? alerts.userExists,
      invalid_email: alerts.invalidEmail,
      password_too_short: alerts.weakPassword,
      invalid_name: alerts.invalidName ?? alerts.genericError,
      name_required: alerts.invalidName ?? alerts.genericError,
      oauth_cancelled: translations[language].auth.login.alerts.oauthCancelled,
      credentials_in_query: alerts.genericError,
    };
    const message = errorMap[normalizedError] ?? alerts.genericError;
    return { type: "error", message };
  }, [alerts, language, normalize, searchParams, t.form.emailAlreadyExists]);

  const [alert, setAlert] = useState<AlertState | null>(initialAlert);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const [codeDigits, setCodeDigits] = useState<string[]>(() =>
    Array(VERIFICATION_CODE_LENGTH).fill(""),
  );
  const [resendCooldown, setResendCooldown] = useState(0);
  const [isResending, setIsResending] = useState(false);

  const [formValues, setFormValues] = useState({
    username: "",
    email: "",
    password: "",
    confirmPassword: "",
    agreement: false,
  });

  const [isFormReady, setIsFormReady] = useState(false);
  const formRef = useRef<HTMLFormElement | null>(null);
  const codeInputRefs = useRef<(HTMLInputElement | null)[]>([]);

  useEffect(() => {
    setAlert(initialAlert);
  }, [initialAlert]);

  useEffect(() => {
    setIsFormReady(true);
  }, []);

  useEffect(() => {
    if (resendCooldown <= 0) {
      return;
    }

    const timer = window.setInterval(() => {
      setResendCooldown((current) => (current > 0 ? current - 1 : 0));
    }, 1000);

    return () => window.clearInterval(timer);
  }, [resendCooldown]);

  const focusCodeInput = useCallback((index: number) => {
    const input = codeInputRefs.current[index];
    if (input) {
      input.focus();
      input.select();
    }
  }, []);

  const resetCodeDigits = useCallback(() => {
    setCodeDigits(Array(VERIFICATION_CODE_LENGTH).fill(""));
  }, []);

  const handleInputChange = useCallback(
    (field: "username" | "email" | "password" | "confirmPassword") =>
      (event: ChangeEvent<HTMLInputElement>) => {
        const { value } = event.target;
        setFormValues((previous) => ({ ...previous, [field]: value }));
      },
    [],
  );

  const handleAgreementChange = useCallback(
    (event: ChangeEvent<HTMLInputElement>) => {
      setFormValues((previous) => ({
        ...previous,
        agreement: event.target.checked,
      }));
    },
    [],
  );

  const handleCodeChange = useCallback(
    (index: number, value: string) => {
      const sanitized = value.replace(/\D/g, "");
      if (sanitized.length > 1) {
        const digits = sanitized.slice(0, VERIFICATION_CODE_LENGTH).split("");
        const start = digits.length === VERIFICATION_CODE_LENGTH ? 0 : index;
        setCodeDigits((previous) => {
          const next = [...previous];
          digits.forEach((digit, offset) => {
            const targetIndex = start + offset;
            if (targetIndex < VERIFICATION_CODE_LENGTH) {
              next[targetIndex] = digit;
            }
          });
          return next;
        });
        focusCodeInput(
          Math.min(start + digits.length - 1, VERIFICATION_CODE_LENGTH - 1),
        );
        return;
      }

      setCodeDigits((previous) => {
        const next = [...previous];
        next[index] = sanitized;
        return next;
      });

      if (sanitized && index < VERIFICATION_CODE_LENGTH - 1) {
        focusCodeInput(index + 1);
      } else if (sanitized && index === VERIFICATION_CODE_LENGTH - 1) {
        setTimeout(() => {
          const form = formRef.current;
          if (form) form.requestSubmit();
        }, 100);
      }
    },
    [focusCodeInput],
  );

  const handleCodeKeyDown = useCallback(
    (index: number, event: KeyboardEvent<HTMLInputElement>) => {
      if (event.key === "Backspace" && !codeDigits[index] && index > 0) {
        event.preventDefault();
        setCodeDigits((previous) => {
          const next = [...previous];
          next[index - 1] = "";
          return next;
        });
        focusCodeInput(index - 1);
        return;
      }

      if (event.key === "ArrowLeft" && index > 0) {
        event.preventDefault();
        focusCodeInput(index - 1);
        return;
      }

      if (event.key === "ArrowRight" && index < VERIFICATION_CODE_LENGTH - 1) {
        event.preventDefault();
        focusCodeInput(index + 1);
      }
    },
    [codeDigits, focusCodeInput],
  );

  const handleCodePaste = useCallback(
    (index: number, event: ClipboardEvent<HTMLInputElement>) => {
      event.preventDefault();
      const clipboardValue = event.clipboardData
        .getData("text")
        .replace(/\D/g, "");
      if (!clipboardValue) {
        return;
      }

      const digits = clipboardValue
        .slice(0, VERIFICATION_CODE_LENGTH)
        .split("");
      const start = digits.length === VERIFICATION_CODE_LENGTH ? 0 : index;
      setCodeDigits((previous) => {
        const next = [...previous];
        digits.forEach((digit, offset) => {
          const targetIndex = start + offset;
          if (targetIndex < VERIFICATION_CODE_LENGTH) {
            next[targetIndex] = digit;
          }
        });
        return next;
      });

      const lastFilledIndex = Math.min(
        start + digits.length - 1,
        VERIFICATION_CODE_LENGTH - 1,
      );
      focusCodeInput(lastFilledIndex);
    },
    [focusCodeInput],
  );

  const showError = (message: string) => {
    setAlert({ type: "error", message });
  };

  const showStatus = (message: string) => {
    setAlert({ type: "info", message });
  };

  // Step 1: Request Verification Code
  const handleRequestVerification = async () => {
    const { username, email, password, confirmPassword, agreement } =
      formValues;

    if (!username.trim() || !USERNAME_PATTERN.test(username.trim())) {
      showError(alerts.invalidName ?? alerts.missingFields);
      return;
    }

    if (!email || !EMAIL_PATTERN.test(email)) {
      showError(alerts.invalidEmail);
      return;
    }

    if (!password || !confirmPassword) {
      showError(alerts.missingFields);
      return;
    }

    if (!PASSWORD_STRENGTH_PATTERN.test(password)) {
      showError(alerts.weakPassword ?? alerts.genericError);
      return;
    }

    if (password !== confirmPassword) {
      showError(alerts.passwordMismatch);
      return;
    }

    if (!agreement) {
      showError(alerts.agreementRequired ?? alerts.missingFields);
      return;
    }

    if (!policy) return;
    if (!policy.emailVerificationRequired) {
      await handleCompleteRegistration();
      return;
    }

    setIsSubmitting(true);
    showStatus(
      t.form.validation?.submitting ??
        t.form.submitting ??
        "Submitting registration request…",
    );

    try {
      const response = await fetch("/api/auth/register/send", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ email: email.trim() }),
      });

      if (!response.ok) {
        // ... (error handling)
        let errorCode = "generic_error";
        try {
          const data = await response.json();
          if (typeof data?.error === "string") {
            errorCode = data.error;
          }
        } catch (error) {
          console.error("Failed to parse verification send response", error);
        }

        const errorMap: Record<string, string> = {
          invalid_request: alerts.genericError,
          invalid_email: alerts.invalidEmail,
          verification_failed: alerts.verificationFailed ?? alerts.genericError,
          email_already_exists: t.form.emailAlreadyExists,
          account_service_unreachable: alerts.genericError,
        };

        if (errorCode === "invalid_referral_code")
          useReferralAttribution.getState().clear();
        showError(errorMap[normalize(errorCode)] ?? alerts.genericError);
        return;
      }

      // Success: Move to Step 2
      setCurrentStep(1);
      setResendCooldown(RESEND_COOLDOWN_SECONDS);
      resetCodeDigits();

      const successMessage = alerts.verificationSent ?? alerts.genericError;
      setAlert({ type: "success", message: successMessage });

      // Focus code input after a short delay for state transition
      setTimeout(() => focusCodeInput(0), 100);
    } catch (error) {
      console.error("Failed to request verification code", error);
      showError(alerts.genericError);
    } finally {
      setIsSubmitting(false);
    }
  };

  // Step 2: Verify Code & Register
  const handleCompleteRegistration = async () => {
    const verificationCode = codeDigits.join("");
    if (!policy) return;
    if (
      policy.emailVerificationRequired &&
      verificationCode.length !== VERIFICATION_CODE_LENGTH
    ) {
      showError(
        alerts.codeRequired ?? alerts.invalidCode ?? alerts.missingFields,
      );
      return;
    }

    setIsSubmitting(true);
    showStatus(
      t.form.validation?.completing ??
        t.form.completing ??
        t.form.completeSubmit ??
        t.form.submit,
    );

    try {
      const { username, email, password } = formValues;

      const registerResponse = await fetch("/api/auth/register", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          name: username.trim(),
          email: email.trim(),
          password,
          code: verificationCode,
          ...(referralCode ? { referralCode } : {}),
        }),
      });

      let registerData: { success?: boolean; error?: string } | null = null;
      try {
        registerData = await registerResponse.json();
      } catch (error) {
        registerData = null;
      }

      if (!registerResponse.ok || registerData?.success === false) {
        // ... (error handling)
        const errorCode =
          typeof registerData?.error === "string"
            ? registerData.error
            : "registration_failed";
        const errorMap: Record<string, string> = {
          invalid_request: alerts.genericError,
          missing_credentials: alerts.missingFields,
          invalid_email: alerts.invalidEmail,
          password_too_short: alerts.weakPassword,
          email_already_exists: t.form.emailAlreadyExists,
          name_already_exists: alerts.usernameExists ?? alerts.userExists,
          invalid_name: alerts.invalidName ?? alerts.genericError,
          name_required: alerts.invalidName ?? alerts.genericError,
          hash_failure: alerts.genericError,
          user_creation_failed: alerts.genericError,
          credentials_in_query: alerts.genericError,
          verification_required: alerts.codeRequired ?? alerts.genericError,
          invalid_code:
            alerts.verificationFailed ??
            alerts.invalidCode ??
            alerts.genericError,
          account_service_unreachable: alerts.genericError,
        };

        if (errorCode === "invalid_referral_code")
          useReferralAttribution.getState().clear();
        showError(errorMap[normalize(errorCode)] ?? alerts.genericError);
        return;
      }

      useReferralAttribution.getState().clear();

      const postAuthDestination = fromXConnectApp ? USER_CENTER_PATH : returnTo;

      // 2. Login
      const loginResponse = await fetch("/api/auth/login", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          email: email.trim(),
          password,
        }),
      });

      let loginData: {
        success?: boolean;
        needMfa?: boolean;
        token?: string;
        error?: string;
        redirectTo?: string;
      } | null = null;
      try {
        loginData = await loginResponse.json();
      } catch (error) {
        loginData = null;
      }

      if (
        !loginResponse.ok ||
        (loginData?.success !== true && !loginData?.token)
      ) {
        // Login failed but registration succeeded
        const successMessage = alerts.registrationComplete ?? alerts.success;
        setAlert({ type: "success", message: successMessage });
        if (fromXConnectApp) {
          markXConnectReturnNoticePending();
        }
        router.push(buildAuthHref("/login", postAuthDestination));
        return;
      }

      if (loginData?.needMfa) {
        if (fromXConnectApp) {
          markXConnectReturnNoticePending();
        }
        router.push(buildAuthHref("/login", postAuthDestination, null, true));
        router.refresh();
        return;
      }

      // Success
      setCurrentStep(2);
      const successMessage = alerts.registrationComplete ?? alerts.success;
      setAlert({ type: "success", message: successMessage });

      if (fromXConnectApp) {
        markXConnectReturnNoticePending();
        // Cross SSR boundary (auth -> console): must use full-page navigation.
        window.location.assign(USER_CENTER_PATH);
        return;
      }

      router.push(
        postAuthDestination || safeAuthDestination(loginData?.redirectTo) || "/",
      );
      router.refresh();
    } catch (error) {
      console.error("Failed to complete registration", error);
      showError(alerts.genericError);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (isSubmitting) return;

    if (currentStep === 0) {
      handleRequestVerification();
    } else if (currentStep === 1) {
      handleCompleteRegistration();
    }
  };

  const handleResend = useCallback(async () => {
    if (isResending || resendCooldown > 0) return;

    const { email } = formValues;
    if (!email) return;

    setIsResending(true);
    const resendStatusMessage =
      t.form.verificationCodeResending ??
      (t.form.verificationCodeResend
        ? `${t.form.verificationCodeResend}…`
        : "Resending verification code…");
    setAlert({ type: "info", message: resendStatusMessage });

    try {
      const response = await fetch("/api/auth/register/send", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: email.trim() }),
      });

      if (!response.ok) {
        setAlert({ type: "error", message: alerts.genericError });
        return;
      }

      setResendCooldown(RESEND_COOLDOWN_SECONDS);
      const message =
        alerts.verificationResent ??
        alerts.verificationSent ??
        "Verification code resent.";
      setAlert({ type: "success", message });
    } catch (error) {
      setAlert({ type: "error", message: alerts.genericError });
    } finally {
      setIsResending(false);
    }
  }, [alerts, formValues, isResending, resendCooldown, t.form]);

  const submitLabel = useMemo(() => {
    if (isSubmitting) {
      if (currentStep === 0) return t.form.submitting ?? t.form.submit;
      return t.form.completing ?? t.form.submit;
    }
    if (currentStep === 0 && policy?.emailVerificationRequired)
      return t.form.nextStepSendCode;
    return t.form.completeSubmit ?? t.form.submit;
  }, [isSubmitting, currentStep, policy, t.form]);

  const resendLabel = isResending
    ? (t.form.verificationCodeResending ?? t.form.verificationCodeResend)
    : resendCooldown > 0
      ? t.form.resendAfter.replace("{{seconds}}", String(resendCooldown))
      : t.form.verificationCodeResend;

  const authCopy = translations[language].auth;
  const isOtpStep =
    currentStep === 1 && Boolean(policy?.emailVerificationRequired);
  const pageTitle = isOtpStep ? t.form.otpTitle : t.form.title;
  const pageDescription = isOtpStep
    ? t.form.otpSubtitle
    : fromXConnectApp
      ? t.form.appSubtitle
      : t.form.subtitle;

  return (
    <AuthLayout
      mode="register"
      title={pageTitle}
      description={pageDescription}
      alert={alert}
      backHomeLabel={authCopy.backHome}
      brandName={
        fromXConnectApp ? authCopy.brandXConnect : authCopy.brandConsole
      }
      socialHeading={t.social.title}
      socialToggleLabel={t.social.advancedOptions}
      socialButtons={socialButtons}
      socialNotice={isSocialAuthVisible ? t.social.appleGlobalNotice : undefined}
      xconnectAppFlow={fromXConnectApp}
      authDestination={returnTo}
      referralCode={referralCode}
      switchAction={{
        text: t.loginPrompt.text,
        linkLabel: t.loginPrompt.link,
        href: buildAuthHref("/login", returnTo, referralCode),
      }}
      bottomNote={fromXConnectApp ? undefined : t.bottomNote}
    >
      <form
        ref={formRef}
        className="space-y-3"
        method="post"
        onSubmit={handleSubmit}
        noValidate
      >
        {currentStep === 0 && (
          <>
            <div>
              <label htmlFor="email" className="sr-only">
                {t.form.email}
              </label>
              <div className="relative">
                <Mail
                  aria-hidden="true"
                  className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-[#98a1b2] dark:text-[#b1bccb]"
                />
                <input
                  id="email"
                  name="email"
                  type="email"
                  inputMode="email"
                  autoComplete="email"
                  autoCapitalize="none"
                  autoCorrect="off"
                  spellCheck={false}
                  placeholder={t.form.emailPlaceholder}
                  className={`${AUTH_INPUT_CLASS} pl-11`}
                  required
                  value={formValues.email}
                  onChange={handleInputChange("email")}
                />
              </div>
            </div>

            <div>
              <label htmlFor="username" className="sr-only">
                {t.form.name}
              </label>
              <div className="relative">
                <User
                  aria-hidden="true"
                  className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-[#98a1b2] dark:text-[#b1bccb]"
                />
                <input
                  id="username"
                  name="username"
                  type="text"
                  autoComplete="username"
                  autoCapitalize="none"
                  autoCorrect="off"
                  spellCheck={false}
                  placeholder={t.form.namePlaceholder}
                  className={`${AUTH_INPUT_CLASS} pl-11`}
                  required
                  value={formValues.username}
                  onChange={handleInputChange("username")}
                />
              </div>
            </div>

            <div className="grid grid-cols-1 gap-3">
              <div>
                <label htmlFor="password" className="sr-only">
                  {t.form.password}
                </label>
                <div className="relative">
                  <Lock
                    aria-hidden="true"
                    className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-[#98a1b2] dark:text-[#b1bccb]"
                  />
                  <input
                    id="password"
                    name="password"
                    type={showPassword ? "text" : "password"}
                    autoComplete="new-password"
                    placeholder={t.form.passwordPlaceholder}
                    className={`${AUTH_INPUT_CLASS} pl-11 pr-12`}
                    required
                    value={formValues.password}
                    onChange={handleInputChange("password")}
                  />
                  <button
                    type="button"
                    aria-label={
                      showPassword ? t.form.hidePassword : t.form.showPassword
                    }
                    title={
                      showPassword ? t.form.hidePassword : t.form.showPassword
                    }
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
              <div>
                <label htmlFor="confirm-password" className="sr-only">
                  {t.form.confirmPassword}
                </label>
                <div className="relative">
                  <Lock
                    aria-hidden="true"
                    className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-[#98a1b2] dark:text-[#b1bccb]"
                  />
                  <input
                    id="confirm-password"
                    name="confirmPassword"
                    type={showConfirmPassword ? "text" : "password"}
                    autoComplete="new-password"
                    placeholder={t.form.confirmPasswordPlaceholder}
                    className={`${AUTH_INPUT_CLASS} pl-11 pr-12`}
                    required
                    value={formValues.confirmPassword}
                    onChange={handleInputChange("confirmPassword")}
                  />
                  <button
                    type="button"
                    aria-label={
                      showConfirmPassword
                        ? t.form.hidePassword
                        : t.form.showPassword
                    }
                    title={
                      showConfirmPassword
                        ? t.form.hidePassword
                        : t.form.showPassword
                    }
                    onClick={() =>
                      setShowConfirmPassword((visible) => !visible)
                    }
                    onMouseDown={(event) => event.preventDefault()}
                    className="absolute right-1.5 top-1/2 inline-flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-full text-[#98a1b2] transition hover:text-[#141920] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0058bd]/35 dark:text-[#b1bccb] dark:hover:text-[#e1e6ef] dark:focus-visible:ring-[#abc9ec]"
                  >
                    {showConfirmPassword ? (
                      <EyeOff className="h-4 w-4" aria-hidden="true" />
                    ) : (
                      <Eye className="h-4 w-4" aria-hidden="true" />
                    )}
                  </button>
                </div>
              </div>
            </div>

            <label className="flex min-h-[40px] cursor-pointer select-none items-center gap-2.5 pt-0.5 text-xs text-[#525c6e] dark:text-[#bac4d3]">
              <input
                type="checkbox"
                name="agreement"
                required
                className={AUTH_CHECKBOX_CLASS}
                checked={formValues.agreement}
                onChange={handleAgreementChange}
              />
              <span className="leading-snug">
                {t.form.agreement}{" "}
                <BoundaryLink
                  href="/docs"
                  className={`${AUTH_TEXT_LINK_CLASS} underline`}
                >
                  {t.form.terms}
                </BoundaryLink>
              </span>
            </label>
          </>
        )}

        {isOtpStep && (
          <div className="space-y-4">
            <div className={AUTH_HINT_PANEL_CLASS}>
              {t.form.otpSentPrefix}{" "}
              <strong className="font-semibold text-[#141920] dark:text-[#e1e6ef]">
                {formValues.email}
              </strong>{" "}
              {t.form.otpSentSuffix}
            </div>

            <div className="space-y-2">
              <label className="sr-only">
                {t.form.verificationCodeLabel}
              </label>
              <div className="flex items-center justify-between gap-2">
                {codeDigits.map((digit, index) => (
                  <input
                    key={index}
                    ref={(el) => {
                      codeInputRefs.current[index] = el;
                    }}
                    type="text"
                    inputMode="numeric"
                    autoComplete="one-time-code"
                    maxLength={1}
                    aria-label={t.form.otpDigitLabel.replace(
                      "{{index}}",
                      String(index + 1),
                    )}
                    className={AUTH_CODE_INPUT_CLASS}
                    value={digit}
                    onChange={(e) => handleCodeChange(index, e.target.value)}
                    onKeyDown={(e) => handleCodeKeyDown(index, e)}
                    onPaste={(e) => handleCodePaste(index, e)}
                  />
                ))}
              </div>
            </div>

            <div className="flex min-h-[36px] items-center justify-between text-xs">
              <button
                type="button"
                onClick={() => setCurrentStep(0)}
                className="font-medium text-[#525c6e] transition hover:text-[#141920] hover:underline dark:text-[#bac4d3] dark:hover:text-[#e1e6ef]"
              >
                {t.form.backToEdit}
              </button>

              <button
                type="button"
                onClick={handleResend}
                disabled={isResending || resendCooldown > 0}
                className={`${AUTH_TEXT_LINK_CLASS} font-medium disabled:cursor-not-allowed disabled:text-[#98a1b2] disabled:no-underline dark:disabled:text-[#b1bccb]`}
              >
                {resendLabel}
              </button>
            </div>
          </div>
        )}

        <button
          type="submit"
          disabled={
            isSubmitting ||
            !policy ||
            (isOtpStep && codeDigits.some((d) => !d))
          }
          className={`w-full ${AUTH_PRIMARY_BUTTON_CLASS}`}
        >
          {submitLabel}
        </button>
      </form>
    </AuthLayout>
  );
}
