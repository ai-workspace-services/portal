import type { Metadata } from "next"
import { COMPANY_SITE_URL } from "../../../src/lib/company"

const title = "About XWork Technologies LLC"
const description =
  "XWork Technologies LLC is a software development company building AI-powered productivity tools, cloud-neutral infrastructure, and developer platforms."

export const metadata: Metadata = {
  title,
  description,
  alternates: {
    canonical: `${COMPANY_SITE_URL}/about`,
  },
  openGraph: {
    type: "website",
    url: `${COMPANY_SITE_URL}/about`,
    title,
    description,
  },
}

export { default } from "../../../src/app/about/page"
