import type { Metadata } from "next"
import { COMPANY_SITE_URL } from "../../../src/lib/company"

const title = "帮助与支持 · Help & Support"
const description =
  "XWork Technologies 帮助与支持中心：涵盖首次连通向导、客户端配置、订阅与账单指南、排查参考及技术支持联系入口。"

export const metadata: Metadata = {
  title,
  description,
  alternates: {
    canonical: `${COMPANY_SITE_URL}/support`,
  },
  openGraph: {
    type: "website",
    url: `${COMPANY_SITE_URL}/support`,
    title,
    description,
  },
}

// The support center used to be forked here because the app route was
// force-dynamic and read the request's language. It is prerenderable now, so
// this is the real page rather than a second copy that can drift.
export { default } from "../../../src/app/support/page"
