import content from "@/data/content/email-preferences.json";

export type EmailPreferences = {
  productUpdates: boolean;
  tutorials: boolean;
  offers: boolean;
  frequency: "monthly" | "important";
  version: number;
};
export type EmailManagementSettings = {
  version: number;
  companyName: string;
  postalAddress: string;
  contactEmail: string;
  consoleUrl: string;
  slackInviteUrl?: string;
  slackInviteExpiresAt?: string | null;
};

export type BilingualStepContent = {
  subject: string;
  body: string;
  actionLabel: string;
  subjectEn?: string;
  bodyEn?: string;
  actionLabelEn?: string;
};

const utf8Encoder = new TextEncoder();

export function mergeBilingual(step: BilingualStepContent): {
  subject: string;
  body: string;
  actionLabel: string;
} {
  const mergedSubject = step.subjectEn?.trim()
    ? `${step.subject} | ${step.subjectEn}`
    : step.subject;
  const subject =
    utf8Encoder.encode(mergedSubject).length > 200
      ? step.subject
      : mergedSubject;
  const body = step.bodyEn?.trim()
    ? `${step.body}\n\n----------------------------------------\nEnglish\n\n${step.bodyEn}`
    : step.body;
  const actionLabel = step.actionLabelEn?.trim()
    ? `${step.actionLabel} / ${step.actionLabelEn}`
    : step.actionLabel;
  return { subject, body, actionLabel };
}
export function emailCopy(language: string) {
  return language === "zh" ? content.zh : content.en;
}
export async function emailRequest<T>(
  path: string,
  init?: RequestInit,
): Promise<T> {
  const response = await fetch(path, {
    ...init,
    credentials: "include",
    cache: "no-store",
    headers: { "Content-Type": "application/json", ...init?.headers },
  });
  if (!response.ok) {
    const payload = await response.json().catch(() => ({}));
    throw new Error(payload.error || `Request failed (${response.status})`);
  }
  return response.status === 204 ? (undefined as T) : response.json();
}
