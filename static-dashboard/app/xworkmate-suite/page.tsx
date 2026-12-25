import type { Metadata } from "next"
import { COMPANY_SITE_URL } from "../../../src/lib/company"

const title = "XWorkmate 产品矩阵"
const description =
  "面向个人 AI 工作流的 XWorkmate App、Bridge、OpenClaw multi-session plugins 与 workspace core skills 产品矩阵。"
const url = `${COMPANY_SITE_URL}/xworkmate-suite`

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

export { default } from "../../../src/app/xworkmate-suite/page"
