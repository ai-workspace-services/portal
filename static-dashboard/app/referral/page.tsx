import type { Metadata } from "next"
import content from "../../../src/data/content/referral.json"
import { COMPANY_SITE_URL } from "../../../src/lib/company"
import type { ReferralContent } from "../../../src/lib/referral-content"

const copy = content as ReferralContent
const url = `${COMPANY_SITE_URL}/products/xconnect/referral`
const imageUrl = `${COMPANY_SITE_URL}${copy.zh.seo.ogImage}`

export const metadata: Metadata = {
  title: copy.zh.seo.title,
  description: copy.zh.seo.description,
  alternates: { canonical: url },
  openGraph: {
    type: "website",
    url,
    title: copy.zh.seo.ogTitle,
    description: copy.zh.seo.ogDescription,
    images: [imageUrl],
  },
  twitter: {
    card: "summary_large_image",
    title: copy.zh.seo.ogTitle,
    description: copy.zh.seo.ogDescription,
    images: [imageUrl],
  },
}

export { default } from "../../../src/app/referral/page"
