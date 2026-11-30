import type { Metadata } from "next"
import { COMPANY_SITE_URL } from "../../../src/lib/company"

const title = "Terms of Service"
const description =
  "Terms of Service for XWork Technologies LLC covering use of services, accounts, subscription, intellectual property, and liability for our developer tools and cloud platforms."

export const metadata: Metadata = {
  title,
  description,
  alternates: {
    canonical: `${COMPANY_SITE_URL}/terms`,
  },
  openGraph: {
    type: "website",
    url: `${COMPANY_SITE_URL}/terms`,
    title: "Terms of Service | XWork Technologies LLC",
    description,
  },
}

export { default } from "../../../src/app/terms/page"
