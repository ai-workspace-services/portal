import type { Metadata } from "next";
import { headers } from "next/headers";

import {
  buildLanguageAlternates,
  resolvePublicOrigin,
} from "@/lib/seoHostPolicy";

const TITLE = "Terms of Service | XWork Technologies LLC";
const DESCRIPTION =
  "Terms of Service for XWork Technologies LLC covering use of services, accounts, subscription, intellectual property, and liability for our developer tools and cloud platforms.";

export async function generateMetadata(): Promise<Metadata> {
  const requestHeaders = await headers();
  const origin = resolvePublicOrigin(
    requestHeaders.get("x-forwarded-host") || requestHeaders.get("host"),
  );
  const url = `${origin}/terms`;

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
