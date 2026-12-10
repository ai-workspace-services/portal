"use client";

import BoundaryLink from "@/components/common/BoundaryLink";
import Footer from "@/components/Footer";
import MarketingNav from "@/components/marketing/MarketingNav";
import { useLanguage } from "@/i18n/LanguageProvider";
import { COMPANY_LEGAL_NAME, COMPANY_SUPPORT_EMAIL } from "@/lib/company";
import { ACCOUNT_DELETION_COPY } from "./accountDeletionContent";

export default function AccountDeletionView() {
  const { language } = useLanguage();
  const lang = language === "zh" ? "zh" : "en";
  const copy = ACCOUNT_DELETION_COPY[lang];

  return (
    <div className="min-h-screen bg-background text-text transition-colors duration-150 flex flex-col">
      <MarketingNav />

      <main className="flex-1 relative overflow-hidden pt-24 pb-20">
        <div
          className="absolute inset-0 bg-gradient-app-from opacity-20 pointer-events-none"
          aria-hidden="true"
        />

        <div className="relative z-10 max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 space-y-8">
          <div className="space-y-4">
            <p className="text-xs font-semibold uppercase tracking-widest text-text-muted">
              {copy.eyebrow}
            </p>
            <h1 className="text-3xl font-bold tracking-tight text-heading sm:text-4xl">
              {copy.title}
            </h1>
            <p className="text-base leading-7 text-text-muted">{copy.subtitle}</p>
            <div className="flex flex-wrap items-center gap-3 pt-1">
              <BoundaryLink
                href={copy.primaryCta.href}
                className="inline-flex items-center rounded-lg bg-primary px-4 py-2 text-sm font-semibold text-white shadow-sm transition hover:opacity-90"
              >
                {copy.primaryCta.label}
              </BoundaryLink>
              <BoundaryLink
                href={copy.secondaryCta.href}
                className="inline-flex items-center rounded-lg border border-surface-border bg-surface px-4 py-2 text-sm font-medium text-heading transition hover:border-primary/50"
              >
                {copy.secondaryCta.label}
              </BoundaryLink>
              <span className="text-xs text-text-muted">{copy.updated}</span>
            </div>
          </div>

          <div className="space-y-6">
            {copy.sections.map((section) => (
              <section
                key={section.title}
                className="rounded-2xl border border-surface-border bg-surface p-6"
              >
                <h2 className="mb-4 text-xl font-semibold text-heading">
                  {section.title}
                </h2>
                {section.body?.map((paragraph) => (
                  <p key={paragraph} className="mb-3 leading-7 text-text-muted">
                    {paragraph}
                  </p>
                ))}
                {section.bullets ? (
                  <ul className="list-disc space-y-3 pl-5 text-text-muted">
                    {section.bullets.map((bullet) => (
                      <li key={bullet} className="leading-7">
                        {bullet}
                      </li>
                    ))}
                  </ul>
                ) : null}
              </section>
            ))}

            <section className="rounded-2xl border border-surface-border bg-surface p-6 space-y-3">
              <h2 className="text-xl font-semibold text-heading">
                {copy.contactTitle}
              </h2>
              <p className="leading-7 text-text-muted">{copy.contactBody}</p>
              <p className="text-sm font-medium text-heading">
                {COMPANY_LEGAL_NAME} ·{" "}
                <a
                  href={`mailto:${COMPANY_SUPPORT_EMAIL}`}
                  className="underline hover:text-primary"
                >
                  {COMPANY_SUPPORT_EMAIL}
                </a>
              </p>
            </section>
          </div>
        </div>
      </main>

      <Footer />
    </div>
  );
}
