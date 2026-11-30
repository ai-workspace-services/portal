import type { Metadata } from "next"
import { COMPANY_SITE_URL } from "../../../src/lib/company"

const title = "Privacy Policy"
const description =
  "Privacy Policy for XWork Technologies LLC covering information we collect, usage data, data security, and user rights for our software products and services."

export const metadata: Metadata = {
  title,
  description,
  alternates: {
    canonical: `${COMPANY_SITE_URL}/privacy`,
  },
  openGraph: {
    type: "website",
    url: `${COMPANY_SITE_URL}/privacy`,
    title: "Privacy Policy | XWork Technologies LLC",
    description,
  },
}

export { default } from "../../../src/app/privacy/page"
