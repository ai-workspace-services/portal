export const AI_WORKSPACE_TRIAL_COOKIE = "xworkmate_trial";

/**
 * Guest trial issuance is retired. This helper only expires leftover
 * `xworkmate_trial` cookies so they cannot be reused as an execution grant.
 */
export function expiredTrialCookieHeader(): string {
  const secure = process.env.NODE_ENV === "production" ? "; Secure" : "";
  return `${AI_WORKSPACE_TRIAL_COOKIE}=; Path=/; Max-Age=0; HttpOnly; SameSite=Lax${secure}`;
}
