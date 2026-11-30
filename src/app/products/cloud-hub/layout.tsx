import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Global Mesh & Cloud Hub — 全球云中立多活架构",
  description:
    "Global Mesh & Cloud Hub 聚合五大核心 VPS 运营商与全球 48+ 活跃 PoP 节点，提供 0 端口公网入站暴露、WireGuard / mTLS 零信任服务网格与多云交叉容灾能力。",
  alternates: { canonical: "https://xworktech.com/products/cloud-hub" },
};

export default function CloudHubLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return children;
}
