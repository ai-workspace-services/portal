import type { Metadata } from "next"
import { COMPANY_SITE_URL } from "../../../src/lib/company"

const title = "Company Information - XWork Technologies LLC"
const description =
  "Official company information for XWork Technologies LLC, a software development company specializing in AI-powered productivity tools, developer platforms, and cloud-neutral infrastructure."

export const metadata: Metadata = {
  title,
  description,
  alternates: {
    canonical: `${COMPANY_SITE_URL}/company`,
  },
  openGraph: {
    type: "website",
    url: `${COMPANY_SITE_URL}/company`,
    title,
    description,
  },
}

export { default } from "../../../src/app/company/page"
