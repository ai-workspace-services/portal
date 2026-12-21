import type { OfferingId } from "@/components/marketing/GuidedHomeSections";

export function parseHomeQuery(
  query: Record<string, string | string[] | undefined>,
): { initialIntent?: OfferingId; campaign: string } {
  const intent = query.intent || query.focus;
  const initialIntent =
    intent === "xworkmate" ||
    intent === "xconnect" ||
    intent === "xconnect-zero" ||
    intent === "open-platform"
      ? intent
      : undefined;
  const campaign = new URLSearchParams();
  for (const [key, value] of Object.entries(query)) {
    if (
      /^(utm_(source|medium|campaign|term|content|id)|gclid|gbraid|wbraid|msclkid|twclid|rdt_cid|fbclid)$/.test(
        key,
      ) &&
      typeof value === "string" &&
      value.length <= 256
    ) {
      campaign.set(key, value);
    }
  }
  return { initialIntent, campaign: campaign.toString() };
}
