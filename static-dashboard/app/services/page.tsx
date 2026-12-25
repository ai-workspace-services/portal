import type { Metadata } from "next"
import { COMPANY_SITE_URL } from "../../../src/lib/company"

const title = "扩展服务与工具箱 · Services"
const description =
  "XWork Technologies 扩展服务与开发者工具箱目录：覆盖文档、制品下载、AI 网关、可观测性与多云编排入口。"
const url = `${COMPANY_SITE_URL}/services`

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

export { default } from "../../../src/app/services/page"
