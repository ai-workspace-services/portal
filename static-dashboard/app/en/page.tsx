import type { Metadata } from "next"
import { COMPANY_SITE_URL } from "../../../src/lib/company"

const EN_TITLE =
  "XWorkmate · XConnect · XConnect Zero & Open Platform | XWork Technologies"
const EN_DESCRIPTION =
  "XWork Technologies LLC builds three open-source products and one open platform solution: XWorkmate (DeepSeek Harness AI workspace), XConnect (cross-platform AI connectivity and diagnostics), XConnect Zero (self-hostable zero-trust overlay network), and Open Platform (open infrastructure and multi-cloud governance)."
const DEFAULT_OG_IMAGE = "/marketing/xworkmate-suite-hero.png"
const enUrl = `${COMPANY_SITE_URL}/en`

export const metadata: Metadata = {
  title: {
    absolute: EN_TITLE,
  },
  description: EN_DESCRIPTION,
  alternates: {
    canonical: enUrl,
    languages: {
      "zh-CN": COMPANY_SITE_URL,
      en: enUrl,
      "x-default": COMPANY_SITE_URL,
    },
  },
  openGraph: {
    type: "website",
    locale: "en_US",
    alternateLocale: ["zh_CN"],
    url: enUrl,
    title: EN_TITLE,
    description: EN_DESCRIPTION,
    siteName: "XWork Technologies",
    images: [
      {
        url: DEFAULT_OG_IMAGE,
        width: 1920,
        height: 1080,
        alt: "XWorkmate · XConnect · AI Workspace — XWork Technologies Open Platform",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: EN_TITLE,
    description: EN_DESCRIPTION,
    images: [DEFAULT_OG_IMAGE],
  },
}

export { default } from "../../../src/app/en/page"
