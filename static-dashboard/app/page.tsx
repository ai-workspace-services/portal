import type { Metadata } from "next"
import { COMPANY_SITE_URL } from "../../src/lib/company"

const title =
  "XWorkmate · XConnect · XConnect Zero & Open Platform | XWork Technologies"
const description =
  "XWork Technologies LLC 提供三个开源产品与一套平台解决方案：XWorkmate（DSH / AI Workspace）、XConnect（跨端 AI 连接与诊断）、XConnect Zero（可自建零信任内网互联）及 Open Platform（开源基础设施与多云治理）。"

export const metadata: Metadata = {
  title: {
    absolute: title,
  },
  description,
  alternates: {
    canonical: COMPANY_SITE_URL,
    languages: {
      "zh-CN": COMPANY_SITE_URL,
      en: `${COMPANY_SITE_URL}/en`,
      "x-default": COMPANY_SITE_URL,
    },
  },
  openGraph: {
    type: "website",
    url: COMPANY_SITE_URL,
    title,
    description,
  },
}

export { default } from "../../src/app/page"
