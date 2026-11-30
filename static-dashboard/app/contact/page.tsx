import type { Metadata } from "next"
import { COMPANY_SITE_URL } from "../../../src/lib/company"

const title = "Contact Us"
const description =
  "Contact XWork Technologies LLC for partnership, product, and business inquiries regarding AI software, cloud platforms, and developer tools."

export const metadata: Metadata = {
  title,
  description,
  alternates: {
    canonical: `${COMPANY_SITE_URL}/contact`,
  },
  openGraph: {
    type: "website",
    url: `${COMPANY_SITE_URL}/contact`,
    title: "Contact Us | XWork Technologies LLC",
    description,
  },
}

export { default } from "../../../src/app/contact/page"
