import type { Metadata } from "next"
import { COMPANY_SITE_URL } from "../../../../src/lib/company"

const title = "社区讨论 · Community Discussions"
const description =
  "XWork Tech Toolkit 社区讨论区：分享实践经验、提交产品建议与技术交流。"
const url = `${COMPANY_SITE_URL}/support/discussions`

export const metadata: Metadata = {
  title,
  description,
  alternates: {
    canonical: url,
  },
  openGraph: {
    type: "website",
    url,
    title,
    description,
  },
}

export { default } from "../../../../src/app/support/discussions/page"
