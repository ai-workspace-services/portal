import type { Metadata } from "next"
import { COMPANY_SITE_URL } from "../../src/lib/company"

const title = "XWorkmate · XConnect · AI Workspace | XWork Technologies"
const description =
  "XWork Technologies 打造开放的 AI 工作空间平台：XWorkmate 让 AI 真正参与你的工作，XConnect 提供稳定安全的连接能力，Open Platform 提供开源、可控、可扩展的基础设施支撑。"

export const metadata: Metadata = {
  title: {
    absolute: title,
  },
  description,
  alternates: {
    canonical: COMPANY_SITE_URL,
  },
  openGraph: {
    type: "website",
    url: COMPANY_SITE_URL,
    title,
    description,
  },
}

export { default } from "../../src/app/page"
