"use client";

import clsx from "clsx";
import { ChevronDown } from "lucide-react";
import Link from "next/link";
import { useId, useState, type MouseEvent, type ReactNode } from "react";
import BoundaryLink from "@/components/common/BoundaryLink";
import { AuthLinkMark } from "@/components/icons/brand";
import { useLanguageStore } from "@i18n/LanguageProvider";
import { translations } from "@i18n/translations";

type SwitchAction = {
  text: string;
  linkLabel: string;
  href: string;
};

export type AuthLayoutSocialButton = {
  label: string;
  href?: string;
  icon: ReactNode;
  badge?: string;
  disabled?: boolean;
  fullWidth?: boolean;
  onClick?: (event: MouseEvent<HTMLAnchorElement>) => void;
};

type AlertType = "error" | "success" | "info";

type AuthLayoutProps = {
  authDestination?: string | null;
  referralCode?: string | null;
  mode: "login" | "register";
  badge?: string;
  title: string;
  description?: string;
  alert?: { type: AlertType; message: string } | null;
  backHomeLabel?: string;
  brandName?: string;
  socialHeading?: string;
  socialToggleLabel?: string;
  socialButtons?: AuthLayoutSocialButton[];
  socialNotice?: ReactNode;
  aboveForm?: ReactNode;
  children: ReactNode;
  footnote?: ReactNode;
  bottomNote?: string;
  xconnectAppFlow?: boolean;
  switchAction: SwitchAction;
};

export const AUTH_INPUT_CLASS =
  "h-12 w-full rounded-2xl border border-[#d0d6e0] bg-white px-4 text-base text-[#141920] placeholder:text-[#98a1b2] outline-none transition focus:border-[#0058bd] focus:ring-[3px] focus:ring-[rgba(0,88,189,0.18)] disabled:cursor-not-allowed disabled:bg-[#f2f5f8] disabled:text-[#8290a5] sm:text-body dark:border-[#414e62] dark:bg-[#2c3544] dark:text-[#e1e6ef] dark:placeholder:text-[#b1bccb] dark:focus:border-[#abc9ec] dark:focus:ring-[rgba(171,201,236,0.22)] dark:disabled:bg-[#232a36] dark:disabled:text-[#8a98ad]";

export const AUTH_HINT_PANEL_CLASS =
  "rounded-2xl border border-[#d7e4f7] bg-[#e8f0fb] px-3.5 py-3 text-xs leading-5 text-[#525c6e] dark:border-[#4a6381] dark:bg-[#2a3c53] dark:text-[#bac4d3]";

export const AUTH_PRIMARY_BUTTON_CLASS =
  "inline-flex h-12 items-center justify-center rounded-full bg-[#0058bd] px-5 text-sm font-semibold text-white transition hover:bg-[#004a9e] active:scale-[0.99] focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-[rgba(0,88,189,0.28)] disabled:cursor-not-allowed disabled:opacity-60 dark:bg-[#3e658e] dark:text-white dark:hover:bg-[#496f98] dark:focus-visible:ring-[rgba(171,201,236,0.3)]";

export const AUTH_SECONDARY_BUTTON_CLASS =
  "inline-flex h-12 items-center justify-center gap-2.5 rounded-full border border-[#e3e7ee] bg-white px-5 text-sm font-semibold text-[#141920] transition hover:bg-[#f8f9fa] focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-[rgba(0,88,189,0.18)] disabled:cursor-not-allowed disabled:opacity-60 dark:border-[#414e62] dark:bg-[#2c3544] dark:text-[#e1e6ef] dark:hover:bg-[#354051] dark:focus-visible:ring-[rgba(171,201,236,0.22)]";

export const AUTH_TEXT_LINK_CLASS =
  "font-semibold text-[#0058bd] transition hover:text-[#004a9e] hover:underline dark:text-[#a1c0e8] dark:hover:text-[#bed3ef]";

export const AUTH_CHECKBOX_CLASS =
  "h-4 w-4 shrink-0 rounded border-[#d0d6e0] accent-[#0058bd] focus:ring-[#0058bd]/30 dark:border-[#414e62] dark:accent-[#3e658e] dark:focus:ring-[#abc9ec]";

export const AUTH_CODE_INPUT_CLASS =
  "h-12 flex-1 min-w-0 max-w-[3.1rem] rounded-2xl border border-[#d0d6e0] bg-white text-center text-lg font-semibold text-[#141920] outline-none transition focus:border-[#0058bd] focus:ring-[3px] focus:ring-[rgba(0,88,189,0.18)] dark:border-[#414e62] dark:bg-[#2c3544] dark:text-[#e1e6ef] dark:focus:border-[#abc9ec] dark:focus:ring-[rgba(171,201,236,0.22)]";

function AuthSocialButton({
  label,
  href,
  icon,
  badge,
  disabled,
  expanded,
  onClick,
}: AuthLayoutSocialButton & { expanded: boolean }) {
  const isDisabled = Boolean(disabled || !href);

  if (isDisabled) {
    return (
      <button
        type="button"
        disabled
        aria-disabled="true"
        tabIndex={-1}
        className="flex h-12 w-full cursor-not-allowed items-center justify-center gap-2 rounded-full border border-[#e3e7ee] bg-[#f2f5f8] px-4 text-sm font-medium text-[#8290a5] dark:border-[#414e62] dark:bg-[#232a36] dark:text-[#8a98ad]"
      >
        <span className="inline-flex shrink-0 opacity-60">{icon}</span>
        <span>{label}</span>
        {badge ? (
          <span className="rounded-full bg-[#e3e7ee] px-2 py-0.5 text-xs text-[#525c6e] dark:bg-[#414e62] dark:text-[#bac4d3]">
            {badge}
          </span>
        ) : null}
      </button>
    );
  }

  const handleClick = (event: MouseEvent<HTMLAnchorElement>) => {
    onClick?.(event);
  };

  return (
    <a
      href={href}
      onClick={handleClick}
      tabIndex={expanded ? undefined : -1}
      className="flex h-12 w-full items-center justify-center gap-2.5 rounded-full border border-[#e3e7ee] bg-white px-4 text-sm font-semibold text-[#141920] transition hover:bg-[#f8f9fa] focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-[rgba(0,88,189,0.18)] dark:border-[#414e62] dark:bg-[#2c3544] dark:text-[#e1e6ef] dark:hover:bg-[#354051] dark:focus-visible:ring-[rgba(171,201,236,0.22)]"
    >
      {icon}
      <span>{label}</span>
    </a>
  );
}

export function AuthLayout({
  mode,
  title,
  description,
  alert,
  backHomeLabel,
  brandName,
  socialHeading,
  socialToggleLabel,
  socialButtons = [],
  socialNotice,
  aboveForm,
  children,
  footnote,
  bottomNote,
  xconnectAppFlow,
  switchAction,
}: AuthLayoutProps) {
  const language = useLanguageStore((state) => state.language);
  const authCopy = translations[language].auth;
  const modeSocialCopy =
    mode === "login" ? authCopy.login.social : authCopy.register.social;
  const [socialExpanded, setSocialExpanded] = useState(false);
  const socialPanelId = useId();
  const AuthLink = xconnectAppFlow ? Link : BoundaryLink;
  const resolvedBrandName =
    brandName ??
    (xconnectAppFlow ? authCopy.brandXConnect : authCopy.brandConsole);
  const resolvedBackHomeLabel = backHomeLabel ?? authCopy.backHome;
  const resolvedSocialHeading = socialHeading ?? modeSocialCopy.title;
  const resolvedSocialToggleLabel =
    socialToggleLabel ?? modeSocialCopy.advancedOptions;

  return (
    <div
      className={clsx(
        "relative flex min-h-[100dvh] flex-col overflow-x-clip bg-[#f8f9fa] text-[#141920] transition-colors duration-150",
        "bg-[radial-gradient(circle_at_top_left,rgba(91,141,239,0.08),transparent_28%),linear-gradient(180deg,var(--gradient-app-from,#f8f9fa)_0%,var(--gradient-app-via,#f3f6f9)_52%,var(--gradient-app-to,#eef2f6)_100%)]",
        "dark:bg-[#1b202a] dark:text-[#e1e6ef]",
        "dark:bg-[radial-gradient(circle_at_top_left,rgba(62,101,142,0.16),transparent_34%),linear-gradient(180deg,var(--gradient-app-from,#1b202a)_0%,var(--gradient-app-via,#232a36)_55%,var(--gradient-app-to,#2c3544)_100%)]",
      )}
    >
      <main
        className="relative flex flex-1 flex-col items-center justify-center px-5 pt-6 pb-[max(2rem,env(safe-area-inset-bottom))] sm:px-6 sm:py-8"
        data-testid="auth-layout"
      >
        <div className="w-full max-w-[420px]">
          <div
            className={clsx(
              "w-full transition-colors",
              "bg-transparent p-0 border-0 shadow-none",
              "sm:rounded-[28px] sm:border sm:border-[#e3e7ee] sm:bg-white/95 sm:p-7 sm:backdrop-blur-md",
              "sm:shadow-[0_1px_2px_rgba(90,108,132,0.06),0_10px_26px_rgba(90,108,132,0.05)]",
              "dark:sm:border-[#414e62] dark:sm:bg-[#232a36]/95",
              "dark:sm:shadow-[0_1px_2px_rgba(0,0,0,0.24),0_18px_40px_rgba(2,6,23,0.34)]",
            )}
          >
            {xconnectAppFlow ? (
              <div className="h-1" aria-hidden="true" />
            ) : (
              <div className="mb-2 flex items-center justify-between text-xs">
                <BoundaryLink
                  href="/"
                  className="inline-flex min-h-[32px] items-center text-[#525c6e] transition hover:text-[#141920] hover:underline dark:text-[#bac4d3] dark:hover:text-[#e1e6ef]"
                >
                  {resolvedBackHomeLabel}
                </BoundaryLink>
                <span className="font-medium tracking-tight text-[#525c6e] dark:text-[#bac4d3]">
                  {resolvedBrandName}
                </span>
              </div>
            )}

            <div className="mb-5 space-y-1.5 pt-1 text-center">
              <div className="mb-2 flex justify-center text-[#0058bd] dark:text-[#a1c0e8]">
                <AuthLinkMark className="h-7 w-10" />
              </div>
              <h1 className="text-2xl font-bold tracking-tight text-[#141920] dark:text-[#e1e6ef]">
                {title}
              </h1>
              {description ? (
                <p className="mx-auto max-w-[300px] text-xs leading-5 text-[#525c6e] dark:text-[#bac4d3]">
                  {description}
                </p>
              ) : null}
            </div>

            <div className="space-y-4">
              {alert ? (
                <div
                  className={clsx(
                    "rounded-2xl border px-3.5 py-3 text-xs leading-5",
                    alert.type === "error"
                      ? "border-danger/20 bg-danger-muted text-danger-foreground dark:border-danger/35 dark:bg-danger-muted dark:text-danger-foreground"
                      : alert.type === "success"
                        ? "border-success/20 bg-success-muted text-success-foreground dark:border-success/35 dark:bg-success-muted dark:text-success-foreground"
                        : "border-[#d7e4f7] bg-[#e8f0fb] text-[#23446c] dark:border-[#4a6381] dark:bg-[#2a3c53] dark:text-[#e1e6ef]",
                  )}
                  role="status"
                  aria-live="polite"
                >
                  {alert.message}
                </div>
              ) : null}

              {aboveForm}

              <div>{children}</div>

              <p className="pt-1 text-center text-xs text-[#525c6e] dark:text-[#bac4d3]">
                {switchAction.text}{" "}
                <AuthLink
                  href={switchAction.href}
                  className={clsx(
                    AUTH_TEXT_LINK_CLASS,
                    "ml-1 inline-flex min-h-[36px] items-center px-1",
                  )}
                >
                  {switchAction.linkLabel}
                </AuthLink>
              </p>

              {socialButtons.length > 0 ? (
                <div className="pt-0.5">
                  <div className="flex justify-center">
                    <button
                      type="button"
                      onClick={() => setSocialExpanded((prev) => !prev)}
                      aria-expanded={socialExpanded}
                      aria-controls={socialPanelId}
                      className="inline-flex min-h-[44px] cursor-pointer items-center justify-center gap-1 rounded-full px-4 text-sm font-semibold text-[#0058bd] transition hover:text-[#004a9e] hover:opacity-85 focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-[rgba(0,88,189,0.22)] dark:text-[#a1c0e8] dark:hover:text-[#bed3ef] dark:focus-visible:ring-[rgba(171,201,236,0.28)]"
                    >
                      <span>{resolvedSocialToggleLabel}</span>
                      <ChevronDown
                        aria-hidden="true"
                        className={clsx(
                          "h-4 w-4 transition-transform duration-200 ease-out",
                          socialExpanded && "rotate-180",
                        )}
                      />
                    </button>
                  </div>

                  <div
                    id={socialPanelId}
                    aria-hidden={!socialExpanded}
                    className={clsx(
                      "grid transition-[grid-template-rows,opacity] duration-200 ease-out",
                      socialExpanded
                        ? "grid-rows-[1fr] opacity-100"
                        : "pointer-events-none invisible grid-rows-[0fr] opacity-0",
                    )}
                  >
                    <div className="overflow-hidden">
                      <div className="space-y-3 pt-2">
                        <div className="flex items-center gap-3 text-xs text-[#616c80] dark:text-[#b1bccb]">
                          <span
                            className="h-px flex-1 bg-[#e3e7ee] dark:bg-[#414e62]"
                            aria-hidden="true"
                          />
                          <span>{resolvedSocialHeading}</span>
                          <span
                            className="h-px flex-1 bg-[#e3e7ee] dark:bg-[#414e62]"
                            aria-hidden="true"
                          />
                        </div>

                        <div className="flex flex-col gap-2.5">
                          {socialButtons.map((button) => (
                            <AuthSocialButton
                              key={button.label}
                              {...button}
                              expanded={socialExpanded}
                            />
                          ))}
                        </div>

                        {socialNotice ? (
                          <p
                            role="note"
                            className="px-2 pt-1 text-center text-xs leading-5 text-[#525c6e] dark:text-[#bac4d3]"
                          >
                            {socialNotice}
                          </p>
                        ) : null}
                      </div>
                    </div>
                  </div>
                </div>
              ) : null}

              {footnote ? (
                <div className="text-center text-xs leading-5 text-[#616c80] dark:text-[#b1bccb]">
                  {footnote}
                </div>
              ) : null}
            </div>
          </div>

          {!xconnectAppFlow && bottomNote ? (
            <p className="mt-4 text-center text-xs text-[#616c80] dark:text-[#b1bccb]">
              {bottomNote}
            </p>
          ) : null}
        </div>
      </main>
    </div>
  );
}
