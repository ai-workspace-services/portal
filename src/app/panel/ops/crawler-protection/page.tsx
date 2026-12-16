import { redirect } from "next/navigation";

export default function LegacyCrawlerProtectionRedirectPage() {
  redirect("/panel/ops/ai-bot-policy");
}
