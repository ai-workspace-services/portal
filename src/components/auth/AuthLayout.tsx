"use client";

import clsx from "clsx";
import Link from "next/link";
import BoundaryLink from "@/components/common/BoundaryLink";
import {
  buildAuthHref,
  XCONNECT_APP_REGISTRATION_COMPLETE,
} from "@/lib/auth-navigation";
import type { MouseEvent, ReactNode } from "react";

type SwitchAction = {
  text: string;
  linkLabel: string;
  href: string;
};

export type AuthLayoutSocialButton = {
  label: string;
  href: string;
  icon: ReactNode;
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
  socialHeading?: string;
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
  "tactile-control w-full rounded-[12px] px-4 py-3 text-slate-900 transition focus:border-slate-900/15 focus:outline-none focus:ring-2 focus:ring-primary/15 disabled:cursor-not-allowed disabled:bg-slate-100 disabled:text-slate-400 dark:focus:border-ring dark:focus:ring-ring";

export const AUTH_HINT_PANEL_CLASS =
  "rounded-[14px] border border-slate-900/8 bg-white/82 px-4 py-3 text-sm leading-6 text-slate-600 shadow-[var(--shadow-soft)]";

export const AUTH_PRIMARY_BUTTON_CLASS =
  "tactile-button tactile-button-primary inline-flex px-4 py-3 text-sm font-semibold text-white disabled:cursor-not-allowed disabled:opacity-70";

export const AUTH_SECONDARY_BUTTON_CLASS =
  "tactile-button tactile-button-soft inline-flex px-4 py-3 text-sm font-semibold text-slate-800 disabled:cursor-not-allowed disabled:opacity-60";

export const AUTH_TEXT_LINK_CLASS =
  "font-semibold text-primary transition hover:text-primary-hover";

export const AUTH_CHECKBOX_CLASS =
  "h-4 w-4 rounded border-slate-300 text-primary focus:ring-primary/30 dark:accent-primary dark:focus:ring-ring";

export const AUTH_CODE_INPUT_CLASS =
  "tactile-control h-12 w-full rounded-[12px] text-center text-lg font-semibold text-slate-900 transition focus:border-slate-900/15 focus:outline-none focus:ring-2 focus:ring-primary/15 dark:focus:border-ring dark:focus:ring-ring";

function AuthLayoutTab({
  href,
  active,
  link: AuthLink,
  children,
}: {
  href: string;
  active: boolean;
  link: typeof Link | typeof BoundaryLink;
  children: ReactNode;
}) {
  return (
    <AuthLink
      href={href}
      className={clsx(
        "flex min-h-10 items-center justify-center rounded-[12px] px-4 py-2 text-sm font-semibold transition",
        active
          ? "bg-white text-slate-900 shadow-[var(--shadow-soft)]"
          : "text-slate-500 hover:bg-white/70 hover:text-slate-800",
      )}
      aria-current={active ? "page" : undefined}
    >
      {children}
    </AuthLink>
  );
}

function AuthSocialButton({
  label,
  href,
  icon,
  disabled,
  fullWidth,
  onClick,
}: AuthLayoutSocialButton) {
  const handleClick = (event: MouseEvent<HTMLAnchorElement>) => {
    if (disabled) {
      event.preventDefault();
      event.stopPropagation();
    }
    onClick?.(event);
  };

  return (
    <a
      href={href}
      onClick={handleClick}
      className={clsx(
        "inline-flex min-h-10 items-center justify-center gap-3 rounded-[12px] px-4 py-3 text-sm font-semibold transition focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2",
        fullWidth && "col-span-2",
        disabled
          ? "cursor-not-allowed border border-slate-200 bg-slate-100 text-slate-400 focus-visible:outline-slate-200"
          : "border border-slate-900/8 bg-white text-slate-800 shadow-[var(--shadow-soft)] hover:bg-[#fcfbf8] focus-visible:outline-slate-300 dark:hover:bg-surface",
      )}
      aria-disabled={disabled}
      tabIndex={disabled ? -1 : undefined}
    >
      {icon}
      {label}
    </a>
  );
}

export function AuthLayout({
  mode,
  badge,
  title,
  description,
  alert,
  socialHeading,
  socialButtons = [],
  socialNotice,
  aboveForm,
  children,
  footnote,
  bottomNote,
  xconnectAppFlow,
  switchAction,
  authDestination,
  referralCode,
}: AuthLayoutProps) {
  const modeLabel = mode === "login" ? "Account access" : "Create account";
  const AuthLink = xconnectAppFlow ? Link : BoundaryLink;
  const appDestination = xconnectAppFlow
    ? XCONNECT_APP_REGISTRATION_COMPLETE
    : authDestination;

  return (
    <div className="relative flex min-h-screen flex-col overflow-hidden bg-background text-text transition-colors duration-150">
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0 bg-[linear-gradient(180deg,rgba(255,255,255,0.5),rgba(255,255,255,0))] dark:bg-[linear-gradient(180deg,var(--gradient-app-via),transparent)]"
      />
      <div
        aria-hidden
        className="pointer-events-none absolute inset-x-0 top-0 h-[26rem] bg-[radial-gradient(circle_at_top_left,rgba(37,78,219,0.08),transparent_36%),radial-gradient(circle_at_top_right,rgba(245,211,170,0.32),transparent_38%)] dark:bg-[radial-gradient(circle_at_top_left,rgba(37,78,219,0.08),transparent_36%),radial-gradient(circle_at_top_right,color-mix(in_srgb,var(--color-primary-muted)_55%,transparent),transparent_38%)]"
      />

      <main
        className="relative flex flex-1 items-center justify-center px-4 py-8 sm:px-6 lg:px-8"
        data-testid="auth-layout"
      >
        <div className="w-full max-w-[32rem]">
          <div className="mb-6 flex items-center justify-between gap-4">
            {xconnectAppFlow ? (
              <div className="space-y-1">
                <p className="text-eyebrow font-semibold uppercase tracking-[0.24em] text-text-subtle">
                  XWork Tech Toolkit
                </p>
                <p className="text-2xl font-semibold tracking-[-0.04em] text-slate-900">
                  Svc.Plus
                </p>
              </div>
            ) : (
              <BoundaryLink href="/" className="space-y-1">
                <p className="text-eyebrow font-semibold uppercase tracking-[0.24em] text-text-subtle">
                  XWork Tech Toolkit
                </p>
                <p className="text-2xl font-semibold tracking-[-0.04em] text-slate-900">
                  Svc.Plus
                </p>
              </BoundaryLink>
            )}
            <span className="rounded-[12px] border border-slate-900/8 bg-white/88 px-3 py-1.5 text-xs font-semibold text-slate-600">
              {modeLabel}
            </span>
          </div>

          <div className="overflow-hidden rounded-[1rem] border border-slate-900/8 bg-white/92 p-5 shadow-[var(--shadow-soft)] backdrop-blur sm:p-6">
            <div className="grid grid-cols-2 gap-2 rounded-[14px] bg-surface-muted/70 p-1">
              <AuthLayoutTab
                link={AuthLink}
                href={buildAuthHref("/login", appDestination, referralCode)}
                active={mode === "login"}
              >
                Sign In
              </AuthLayoutTab>
              <AuthLayoutTab
                link={AuthLink}
                href={buildAuthHref("/register", appDestination, referralCode)}
                active={mode === "register"}
              >
                Sign Up
              </AuthLayoutTab>
            </div>

            <div className="mt-6 space-y-6">
              {badge ? (
                <span className="inline-flex items-center rounded-[12px] border border-slate-900/8 bg-white/84 px-3 py-1.5 text-xs font-semibold uppercase tracking-[0.18em] text-slate-600">
                  {badge}
                </span>
              ) : null}

              <div className="space-y-2">
                <h1 className="text-3xl font-semibold leading-[0.95] tracking-[-0.05em] text-slate-900 sm:text-4xl">
                  {title}
                </h1>
                {description ? (
                  <p className="text-sm leading-7 text-slate-600">
                    {description}
                  </p>
                ) : null}
              </div>

              {alert ? (
                <div
                  className={clsx(
                    "rounded-[14px] border px-4 py-3 text-sm leading-6 shadow-[var(--shadow-soft)]",
                    alert.type === "error"
                      ? "border-danger/20 bg-danger-muted text-danger-foreground"
                      : alert.type === "success"
                        ? "border-success/20 bg-success-muted text-success-foreground"
                        : "border-primary/15 bg-primary-muted text-accent-foreground",
                  )}
                  role="status"
                  aria-live="polite"
                >
                  {alert.message}
                </div>
              ) : null}

              {aboveForm}

              <div className="space-y-5">{children}</div>

              {socialButtons.length > 0 ? (
                <div className="space-y-4">
                  <div className="flex items-center gap-4 text-xs uppercase tracking-[0.2em] text-slate-400">
                    <span className="h-px flex-1 bg-slate-200" aria-hidden />
                    {socialHeading ?? "Or continue with"}
                    <span className="h-px flex-1 bg-slate-200" aria-hidden />
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    {socialButtons.map((button) => (
                      <AuthSocialButton key={button.label} {...button} />
                    ))}
                  </div>
                  {socialNotice ? (
                    <p
                      role="note"
                      className="rounded-[12px] border border-amber-300/70 bg-amber-50/80 px-3.5 py-2.5 text-xs leading-5 text-amber-950 dark:border-amber-500/35 dark:bg-amber-950/30 dark:text-amber-100"
                    >
                      {socialNotice}
                    </p>
                  ) : null}
                </div>
              ) : null}

              <p className="text-sm text-slate-600">
                {switchAction.text}{" "}
                <AuthLink
                  href={switchAction.href}
                  className={AUTH_TEXT_LINK_CLASS}
                >
                  {switchAction.linkLabel}
                </AuthLink>
              </p>

              {footnote ? (
                <div className="text-xs leading-6 text-text-subtle">
                  {footnote}
                </div>
              ) : null}
            </div>
          </div>

          {!xconnectAppFlow && bottomNote ? (
            <p className="mt-6 text-center text-xs text-text-subtle">
              {bottomNote}
            </p>
          ) : null}
        </div>
      </main>
    </div>
  );
}
