import type { Metadata } from "next";
import { headers } from "next/headers";

import {
  buildLanguageAlternates,
  resolvePublicOrigin,
} from "@/lib/seoHostPolicy";

const TITLE = "Privacy Policy | XWork Technologies LLC";
const DESCRIPTION =
  "Privacy Policy for XWork Technologies LLC covering information we collect, usage data, data security, and user rights for our software products and services.";

export async function generateMetadata(): Promise<Metadata> {
  const requestHeaders = await headers();
  const origin = resolvePublicOrigin(
    requestHeaders.get("x-forwarded-host") || requestHeaders.get("host"),
  );
  const url = `${origin}/privacy`;

  return {
    title: TITLE,
    description: DESCRIPTION,
    alternates: buildLanguageAlternates(url),
    openGraph: {
      type: "website",
      url,
      title: TITLE,
      description: DESCRIPTION,
    },
  };
}

export default function Layout({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}
