"use client";

import { useState } from "react";
import useSWR from "swr";
import { useLanguage } from "@i18n/LanguageProvider";
import {
  emailCopy,
  emailRequest,
  mergeBilingual,
} from "@/lib/email-preferences";

export type OnboardingStep = {
  id: string;
  version: number;
  enabled: boolean;
  subject: string;
  body: string;
  actionLabel: string;
  actionUrl: string;
  subjectEn: string;
  bodyEn: string;
  actionLabelEn: string;
  delayHours: number;
  maxAgeHours: number;
  skipPaidSubscribers: boolean;
  activatedAt?: string | null;
  updatedBy?: string;
  updatedAt?: string;
};

type BatchStepStat = {
  stepId: string;
  enabled: boolean;
  windowConfigured: boolean;
  windowMatched: number;
  skippedPaid: number;
  skippedAlreadyQueued: number;
  skippedIneligible: number;
  eligible: number;
  enrolled?: number;
  recipients?: Array<{
    userId: string;
    name: string;
    email: string;
    createdAt: string;
  }>;
  renderedPreview?: {
    subject: string;
    body: string;
    actionLabel: string;
    actionUrl: string;
  };
};

type BatchPreviewResponse = {
  generatedAt: string;
  totalEligible: number;
  steps: BatchStepStat[];
};

type BatchSendResponse = {
  enrolled: number;
  dispatched: number;
  steps: BatchStepStat[];
};

const base = "/api/auth/admin/email-onboarding";
const batchBase = "/api/auth/admin/email-onboarding-batch";
const input =
  "w-full rounded-md border border-[color:var(--color-surface-border)] bg-[var(--color-surface)] px-3 py-2 text-sm";
const button =
  "min-h-11 rounded-md bg-[var(--color-primary)] px-4 py-2 text-sm font-medium text-white disabled:opacity-50 dark:bg-[var(--color-action)]";

function BatchCard({
  labels,
  onSent,
}: {
  labels: Record<string, string>;
  onSent: () => Promise<unknown>;
}) {
  const { language } = useLanguage();
  const t = emailCopy(language);
  const [skipPaidSubscribers, setSkipPaidSubscribers] = useState(true);
  const [busy, setBusy] = useState(false);
  const [preview, setPreview] = useState<BatchPreviewResponse | null>(null);
  const [confirming, setConfirming] = useState(false);
  const [result, setResult] = useState<BatchSendResponse | null>(null);
  const [failure, setFailure] = useState("");

  async function loadPreview() {
    setBusy(true);
    setFailure("");
    setConfirming(false);
    setResult(null);
    try {
      const response = await emailRequest<BatchPreviewResponse>(
        `${batchBase}/preview`,
        {
          method: "POST",
          body: JSON.stringify({ skipPaidSubscribers }),
        },
      );
      setPreview(response);
    } catch (err) {
      setFailure(err instanceof Error ? err.message : t.error);
    } finally {
      setBusy(false);
    }
  }

  async function sendTestEmail() {
    const trimmed = testEmail.trim();
    if (!trimmed) return;
    setTestBusy(true);
    setTestStatus("");
    setTestFailure("");
    try {
      await emailRequest(`${base}/${step.id}/test-send`, {
        method: "POST",
        body: JSON.stringify({ email: trimmed }),
      });
      setTestStatus(`${t.testSendSuccess}: ${trimmed}`);
    } catch (err) {
      setTestFailure(err instanceof Error ? err.message : t.error);
    } finally {
      setTestBusy(false);
    }
  }

  async function sendBatch() {
    if (!preview) return;
    setBusy(true);
    setFailure("");
    try {
      const response = await emailRequest<BatchSendResponse>(
        `${batchBase}/send`,
        {
          method: "POST",
          body: JSON.stringify({
            skipPaidSubscribers,
            confirm: true,
            dispatchNow: true,
          }),
        },
      );
      setResult(response);
      setPreview(null);
      setConfirming(false);
      await onSent();
    } catch (err) {
      setFailure(err instanceof Error ? err.message : t.error);
      setConfirming(false);
    } finally {
      setBusy(false);
    }
  }

  async function sendTestEmail() {
    const trimmed = testEmail.trim();
    if (!trimmed) return;
    setTestBusy(true);
    setTestStatus("");
    setTestFailure("");
    try {
      await emailRequest(`${base}/${step.id}/test-send`, {
        method: "POST",
        body: JSON.stringify({ email: trimmed }),
      });
      setTestStatus(`${t.testSendSuccess}: ${trimmed}`);
    } catch (err) {
      setTestFailure(err instanceof Error ? err.message : t.error);
    } finally {
      setTestBusy(false);
    }
  }

  return (
    <section className="space-y-3 rounded-md border border-[color:var(--color-surface-border)] p-4">
      <div>
        <h3 className="font-semibold">{t.batchTitle}</h3>
        <p className="mt-1 text-sm text-[var(--color-text-muted)]">
          {t.batchDescription}
        </p>
      </div>
      <label className="flex min-h-11 items-center gap-2 text-sm">
        <input
          type="checkbox"
          checked={skipPaidSubscribers}
          disabled={busy}
          onChange={(e) => {
            setSkipPaidSubscribers(e.target.checked);
            setPreview(null);
            setConfirming(false);
            setResult(null);
          }}
        />
        {t.batchSkipPaid}
      </label>
      <div className="flex flex-wrap gap-3">
        <button
          type="button"
          className={input + " min-h-11 w-auto font-medium"}
          disabled={busy}
          onClick={() => void loadPreview()}
        >
          {t.batchPreview}
        </button>
        {preview && !confirming && (
          <button
            type="button"
            className={button}
            disabled={busy || preview.totalEligible === 0}
            onClick={() => setConfirming(true)}
          >
            {t.batchSend}
          </button>
        )}
      </div>
      {preview && (
        <div className="space-y-3 rounded-md border border-[color:var(--color-surface-border)] p-3 text-sm">
          <p className="font-semibold">
            {t.recipients}: {preview.totalEligible}
          </p>
          <div className="space-y-2">
            {preview.steps.map((item) => (
              <div
                key={item.stepId}
                className="space-y-2 border-t border-[color:var(--color-surface-border)] pt-2 first:border-t-0 first:pt-0"
              >
                <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
                  <span className="font-medium">
                    {labels[item.stepId] ?? item.stepId}
                  </span>
                  {!item.windowConfigured && (
                    <span className="text-[var(--color-text-muted)]">
                      {t.batchWindowMissing}
                    </span>
                  )}
                  <span>
                    {t.batchWindowMatched}: {item.windowMatched}
                  </span>
                  <span>
                    {t.batchSkippedPaid}: {item.skippedPaid}
                  </span>
                  <span>
                    {t.batchSkippedQueued}: {item.skippedAlreadyQueued}
                  </span>
                  <span>
                    {t.batchSkippedIneligible}: {item.skippedIneligible}
                  </span>
                  <strong>
                    {t.batchEligible}: {item.eligible}
                  </strong>
                </div>
                {item.recipients && item.recipients.length > 0 && (
                  <div className="space-y-1">
                    <p className="text-xs font-medium text-[var(--color-text-muted)]">
                      {t.batchRecipientsTitle}
                    </p>
                    <ul className="max-h-48 space-y-1 overflow-y-auto rounded border border-[color:var(--color-surface-border)] p-2 text-xs">
                      {item.recipients.map((recipient) => (
                        <li
                          key={recipient.userId}
                          className="flex flex-wrap items-center justify-between gap-2"
                        >
                          <span>
                            {recipient.name} ({recipient.email})
                          </span>
                          <span className="text-[var(--color-text-muted)]">
                            {new Date(recipient.createdAt).toLocaleString()}
                          </span>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
                {item.renderedPreview && (
                  <details className="rounded border border-[color:var(--color-surface-border)] p-2 text-xs">
                    <summary className="cursor-pointer font-medium">
                      {t.batchRenderedPreviewTitle}
                    </summary>
                    <div className="mt-2 space-y-1.5">
                      <p className="font-semibold">
                        {item.renderedPreview.subject}
                      </p>
                      <p className="whitespace-pre-wrap text-[var(--color-text-muted)]">
                        {item.renderedPreview.body}
                      </p>
                      {item.renderedPreview.actionLabel && (
                        <p>
                          <span className="font-medium">
                            {item.renderedPreview.actionLabel}
                          </span>
                          {item.renderedPreview.actionUrl
                            ? ` (${item.renderedPreview.actionUrl})`
                            : ""}
                        </p>
                      )}
                    </div>
                  </details>
                )}
              </div>
            ))}
          </div>
        </div>
      )}
      {preview && confirming && (
        <div
          role="group"
          aria-label={t.batchSend}
          className="space-y-3 rounded-md border border-[color:var(--color-primary)] p-3"
        >
          <p className="text-sm">{t.batchConfirm}</p>
          <p className="text-sm font-semibold">
            {t.recipients}: {preview.totalEligible}
          </p>
          <div className="flex flex-wrap gap-3">
            <button
              type="button"
              className={button}
              disabled={busy}
              onClick={() => void sendBatch()}
            >
              {t.batchSend}
            </button>
            <button
              type="button"
              className={input + " min-h-11 w-auto"}
              disabled={busy}
              onClick={() => setConfirming(false)}
            >
              {t.cancelConfirm}
            </button>
          </div>
        </div>
      )}
      {result && (
        <div
          role="status"
          className="space-y-1 rounded-md border border-[color:var(--color-surface-border)] p-3 text-sm"
        >
          <p className="font-semibold">
            {t.batchEnrolled}: {result.enrolled} · {t.batchDispatched}:{" "}
            {result.dispatched}
          </p>
        </div>
      )}
      {failure && (
        <p role="alert" className="text-sm text-[var(--color-danger)]">
          {failure}
        </p>
      )}
    </section>
  );
}

function StepEditor({
  initial,
  preset,
  label,
  onSaved,
}: {
  initial: OnboardingStep;
  preset?: OnboardingStep;
  label: string;
  onSaved: () => Promise<unknown>;
}) {
  const { language } = useLanguage();
  const t = emailCopy(language);
  const isOfferStep = initial.id === "discover_more";
  const [step, setStep] = useState<OnboardingStep>({
    ...initial,
    skipPaidSubscribers: isOfferStep ? true : initial.skipPaidSubscribers,
  });
  const [langTab, setLangTab] = useState<"zh" | "en">("zh");
  const [busy, setBusy] = useState(false);
  const [failure, setFailure] = useState("");
  const [saved, setSaved] = useState(false);
  const [confirmLoadPreset, setConfirmLoadPreset] = useState(false);
  const [testEmail, setTestEmail] = useState("");
  const [testBusy, setTestBusy] = useState(false);
  const [testStatus, setTestStatus] = useState("");
  const [testFailure, setTestFailure] = useState("");

  function updateStep(patch: Partial<OnboardingStep>) {
    setStep((prev) => ({ ...prev, ...patch }));
    setSaved(false);
    setConfirmLoadPreset(false);
  }

  function applyPreset() {
    if (!preset) return;
    updateStep({
      subject: preset.subject,
      body: preset.body,
      actionLabel: preset.actionLabel ?? "",
      actionUrl: preset.actionUrl ?? "",
      subjectEn: preset.subjectEn ?? "",
      bodyEn: preset.bodyEn ?? "",
      actionLabelEn: preset.actionLabelEn ?? "",
      delayHours: preset.delayHours,
      maxAgeHours: preset.maxAgeHours,
      skipPaidSubscribers: isOfferStep ? true : Boolean(preset.skipPaidSubscribers),
    });
  }

  function handleLoadPresetClick() {
    if (!preset) return;
    const hasContent = Boolean(
      step.subject.trim() ||
        step.body.trim() ||
        step.actionLabel.trim() ||
        step.subjectEn.trim() ||
        step.bodyEn.trim() ||
        step.actionLabelEn.trim() ||
        step.actionUrl.trim(),
    );
    if (hasContent) {
      setConfirmLoadPreset(true);
      return;
    }
    applyPreset();
  }

  async function save(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setFailure("");
    setSaved(false);
    const payload: OnboardingStep = {
      ...step,
      skipPaidSubscribers: isOfferStep ? true : step.skipPaidSubscribers,
    };
    try {
      await emailRequest(`${base}/${step.id}`, {
        method: "PUT",
        body: JSON.stringify(payload),
      });
      setStep((prev) => ({
        ...prev,
        ...payload,
        version: prev.version + 1,
      }));
      await onSaved();
      setSaved(true);
    } catch (err) {
      setFailure(err instanceof Error ? err.message : t.saveFailed);
    } finally {
      setBusy(false);
    }
  }

  async function sendTestEmail() {
    const trimmed = testEmail.trim();
    if (!trimmed) return;
    setTestBusy(true);
    setTestStatus("");
    setTestFailure("");
    try {
      await emailRequest(`${base}/${step.id}/test-send`, {
        method: "POST",
        body: JSON.stringify({ email: trimmed }),
      });
      setTestStatus(`${t.testSendSuccess}: ${trimmed}`);
    } catch (err) {
      setTestFailure(err instanceof Error ? err.message : t.error);
    } finally {
      setTestBusy(false);
    }
  }

  const notice =
    step.id === "hello"
      ? t.helloNotice
      : step.id === "discover_more"
        ? t.offerNotice
        : t.tutorialNotice;
  const merged = mergeBilingual(step);
  const tabPanelId = `step-${step.id}-panel-${langTab}`;

  return (
    <form
      onSubmit={save}
      className="space-y-3 rounded-md border border-[color:var(--color-surface-border)] p-4"
    >
      <h3 className="font-semibold">{label}</h3>
      <p className="text-sm text-[var(--color-text-muted)]">{notice}</p>
      <fieldset disabled={busy} className="space-y-3">
        <label className="flex min-h-11 items-center gap-2 text-sm">
          <input
            type="checkbox"
            checked={step.enabled}
            onChange={(e) => updateStep({ enabled: e.target.checked })}
          />
          {t.enabled}
        </label>
        <div className="grid gap-3 sm:grid-cols-2">
          <label className="block space-y-1 text-sm">
            <span>{t.delayHours}</span>
            <input
              className={input}
              type="number"
              min={step.id === "hello" ? 0 : 24}
              max={720}
              disabled={step.id === "hello"}
              required
              value={step.delayHours}
              onChange={(e) =>
                updateStep({ delayHours: Number(e.target.value) })
              }
            />
          </label>
          <label className="block space-y-1 text-sm">
            <span>{t.maxAgeHours}</span>
            <input
              className={input}
              type="number"
              min={0}
              max={720}
              required
              value={step.maxAgeHours}
              onChange={(e) =>
                updateStep({ maxAgeHours: Number(e.target.value) })
              }
            />
          </label>
        </div>
        <div className="space-y-1">
          <label className="flex min-h-11 items-center gap-2 text-sm">
            <input
              type="checkbox"
              checked={isOfferStep ? true : step.skipPaidSubscribers}
              disabled={isOfferStep}
              onChange={(e) =>
                updateStep({ skipPaidSubscribers: e.target.checked })
              }
            />
            {t.skipPaid}
          </label>
          {isOfferStep && (
            <p className="text-sm text-[var(--color-text-muted)]">
              {t.skipPaidForced}
            </p>
          )}
        </div>
        <div className="space-y-3">
          <div
            role="tablist"
            aria-label={t.languageTabs}
            className="flex flex-wrap gap-2"
          >
            <button
              type="button"
              role="tab"
              id={`step-${step.id}-tab-zh`}
              aria-selected={langTab === "zh"}
              aria-controls={`step-${step.id}-panel-zh`}
              onClick={() => setLangTab("zh")}
              className={`min-h-11 rounded-md border px-3 py-2 text-sm ${langTab === "zh" ? "border-[var(--color-primary)] text-[var(--color-primary)]" : "border-[color:var(--color-surface-border)] text-[var(--color-text-muted)]"}`}
            >
              {t.tabZh}
            </button>
            <button
              type="button"
              role="tab"
              id={`step-${step.id}-tab-en`}
              aria-selected={langTab === "en"}
              aria-controls={`step-${step.id}-panel-en`}
              onClick={() => setLangTab("en")}
              className={`min-h-11 rounded-md border px-3 py-2 text-sm ${langTab === "en" ? "border-[var(--color-primary)] text-[var(--color-primary)]" : "border-[color:var(--color-surface-border)] text-[var(--color-text-muted)]"}`}
            >
              {t.tabEn}
            </button>
          </div>
          <div
            role="tabpanel"
            id={tabPanelId}
            aria-labelledby={`step-${step.id}-tab-${langTab}`}
            className="space-y-3"
          >
            <label className="block space-y-1 text-sm">
              <span>{t.subject}</span>
              <input
                className={input}
                required={langTab === "zh"}
                maxLength={200}
                value={langTab === "zh" ? step.subject : step.subjectEn}
                onChange={(e) =>
                  updateStep(
                    langTab === "zh"
                      ? { subject: e.target.value }
                      : { subjectEn: e.target.value },
                  )
                }
              />
            </label>
            <label className="block space-y-1 text-sm">
              <span>{t.body}</span>
              <textarea
                className={input}
                rows={8}
                required={langTab === "zh"}
                maxLength={12000}
                value={langTab === "zh" ? step.body : step.bodyEn}
                onChange={(e) =>
                  updateStep(
                    langTab === "zh"
                      ? { body: e.target.value }
                      : { bodyEn: e.target.value },
                  )
                }
              />
            </label>
            <label className="block space-y-1 text-sm">
              <span>{t.actionLabel}</span>
              <input
                className={input}
                maxLength={120}
                value={langTab === "zh" ? step.actionLabel : step.actionLabelEn}
                onChange={(e) =>
                  updateStep(
                    langTab === "zh"
                      ? { actionLabel: e.target.value }
                      : { actionLabelEn: e.target.value },
                  )
                }
              />
            </label>
          </div>
        </div>
        <label className="block space-y-1 text-sm">
          <span>{t.actionUrl}</span>
          <input
            type="url"
            className={input}
            value={step.actionUrl}
            onChange={(e) => updateStep({ actionUrl: e.target.value })}
          />
        </label>
      </fieldset>
      <details className="rounded-md border border-[color:var(--color-surface-border)] p-3">
        <summary className="cursor-pointer text-sm font-medium">
          {t.bilingualPreview}
        </summary>
        <pre className="mt-2 whitespace-pre-wrap break-words text-sm">
          {`${merged.subject}\n\n${merged.body}${merged.actionLabel ? `\n\n[${merged.actionLabel}]` : ""}`}
        </pre>
      </details>
      <div className="flex flex-wrap items-center gap-3">
        <button disabled={busy} type="submit" className={button}>
          {t.saveStep}
        </button>
        {preset && !confirmLoadPreset && (
          <button
            disabled={busy}
            type="button"
            className={input + " min-h-11 w-auto font-medium"}
            onClick={handleLoadPresetClick}
          >
            {t.loadPreset}
          </button>
        )}
      </div>
      {preset && confirmLoadPreset && (
        <div
          role="group"
          aria-label={t.loadPreset}
          className="space-y-3 rounded-md border border-[color:var(--color-primary)] p-3"
        >
          <p className="text-sm">{t.loadPresetConfirm}</p>
          <div className="flex flex-wrap gap-3">
            <button
              type="button"
              className={button}
              disabled={busy}
              onClick={applyPreset}
            >
              {t.loadPreset}
            </button>
            <button
              type="button"
              className={input + " min-h-11 w-auto"}
              disabled={busy}
              onClick={() => setConfirmLoadPreset(false)}
            >
              {t.cancelConfirm}
            </button>
          </div>
        </div>
      )}
      {saved && (
        <p role="status" className="text-sm">
          {t.stepSaved}
        </p>
      )}
      {failure && (
        <p role="alert" className="text-sm text-[var(--color-danger)]">
          {failure}
        </p>
      )}
      <div className="space-y-2 border-t border-[color:var(--color-surface-border)] pt-3">
        <p className="text-xs text-[var(--color-text-muted)]">
          {t.testSendHint}
        </p>
        <div className="flex flex-wrap items-center gap-2">
          <input
            type="email"
            aria-label={t.testSendEmail}
            placeholder={t.testSendEmail}
            className={input + " max-w-xs"}
            disabled={testBusy}
            value={testEmail}
            onChange={(e) => {
              setTestEmail(e.target.value);
              setTestStatus("");
              setTestFailure("");
            }}
          />
          <button
            type="button"
            disabled={testBusy || !testEmail.trim()}
            className={input + " min-h-11 w-auto font-medium"}
            onClick={() => void sendTestEmail()}
          >
            {t.testSendButton}
          </button>
        </div>
        {testStatus && (
          <p role="status" className="text-sm">
            {testStatus}
          </p>
        )}
        {testFailure && (
          <p role="alert" className="text-sm text-[var(--color-danger)]">
            {testFailure}
          </p>
        )}
      </div>
    </form>
  );
}

export default function EmailOnboardingPanel() {
  const { language } = useLanguage();
  const t = emailCopy(language);
  const { data, error, mutate } = useSWR<{
    steps: OnboardingStep[];
    presets?: OnboardingStep[];
  }>(
    base,
    emailRequest,
    { revalidateOnFocus: false },
  );
  const labels: Record<string, string> = {
    hello: t.helloLabel,
    first_steps: t.first_stepsLabel,
    discover_more: t.discover_moreLabel,
  };
  return (
    <section className="space-y-5">
      <h2 className="text-lg font-semibold">{t.onboardingTitle}</h2>
      <p className="text-sm text-[var(--color-text-muted)]">
        {t.onboardingDescription}
      </p>
      <p className="text-sm text-[var(--color-text-muted)]">
        {t.templateVariables}
      </p>
      <p className="text-sm text-[var(--color-text-muted)]">
        {t.variablesHint}
      </p>
      <BatchCard labels={labels} onSent={() => mutate()} />
      {error && <p role="alert">{error.message}</p>}
      {data &&
        t.templates.map((template) => {
          const persisted = data.steps.find((step) => step.id === template.id);
          const initial: OnboardingStep = persisted
            ? {
                ...persisted,
                subjectEn: persisted.subjectEn ?? "",
                bodyEn: persisted.bodyEn ?? "",
                actionLabelEn: persisted.actionLabelEn ?? "",
                maxAgeHours: persisted.maxAgeHours ?? template.maxAgeHours,
                skipPaidSubscribers:
                  template.id === "discover_more"
                    ? true
                    : Boolean(persisted.skipPaidSubscribers),
              }
            : {
                id: template.id,
                version: 0,
                enabled: template.enabled,
                subject: template.subject,
                body: template.body,
                actionLabel: template.actionLabel,
                actionUrl: template.actionUrl,
                subjectEn: template.subjectEn,
                bodyEn: template.bodyEn,
                actionLabelEn: template.actionLabelEn,
                delayHours: template.delayHours,
                maxAgeHours: template.maxAgeHours,
                skipPaidSubscribers:
                  template.id === "discover_more"
                    ? true
                    : template.skipPaidSubscribers,
              };
          const preset = data.presets?.find((item) => item.id === template.id);
          return (
            <StepEditor
              key={`${initial.id}:${language}`}
              initial={initial}
              preset={preset}
              label={labels[template.id]}
              onSaved={() => mutate()}
            />
          );
        })}
    </section>
  );
}
