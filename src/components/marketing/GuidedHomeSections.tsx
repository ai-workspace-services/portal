"use client";

import { Suspense, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";

import BoundaryLink from "@/components/common/BoundaryLink";
import { useLanguage, type Language } from "@/i18n/LanguageProvider";
import {
  COMPANY_LEGAL_NAME,
  PRODUCT_SERVICE_DOMAINS,
} from "@/lib/company";

type OfferingId = "xworkmate" | "xconnect" | "xconnect-zero" | "open-platform";

type GuidedOffering = {
  id: OfferingId;
  tabLabel: string;
  name: string;
  role: string;
  headline: string;
  audience: string;
  platforms: string;
  repo: string;
  license: string;
  primaryCta: { label: string; href: string };
  secondaryCta: { label: string; href: string };
  steps: ReadonlyArray<{ title: string; desc: string }>;
};

type GuidedLocaleContent = {
  hero: {
    eyebrow: string;
    title: string;
    subtitle: string;
    promptLabel: string;
    stepsHeading: string;
    platformsKey: string;
    sourceKey: string;
    domainKey: string;
    comingSoon: string;
  };
  items: ReadonlyArray<GuidedOffering>;
  directory: {
    title: string;
    subtitle: string;
    actionLabel: string;
  };
  arch: {
    leftTitle: string;
    leftDesc: string;
    layers: ReadonlyArray<{ num: string; name: string; desc: string }>;
    rightTitle: string;
    rightDesc: string;
    facts: ReadonlyArray<{ label: string; value: string; href: string }>;
  };
  faq: {
    title: string;
    items: ReadonlyArray<{ q: string; a: string }>;
  };
};

const GUIDED_CONTENT: Record<Language, GuidedLocaleContent> = {
  zh: {
    hero: {
      eyebrow: COMPANY_LEGAL_NAME,
      title: "面向真实交付的开放 AI 工作与互联栈",
      subtitle:
        "从多模型智能体协同、跨端 AI 连接诊断，到私有零信任组网与多云自主部署。按你的目标选择起点，三步即可投入使用。",
      promptLabel: "按当前目标选择起点",
      stepsHeading: "三步快速开始",
      platformsKey: "支持环境",
      sourceKey: "开源仓库",
      domainKey: "在线服务域",
      comingSoon: "即将开放",
    },
    items: [
      {
        id: "xworkmate",
        tabLabel: "AI 协同工作台",
        name: "XWorkmate",
        role: "DeepSeek Harness (DSH) 发行版",
        headline: "在一个工作空间内连接大模型、智能体、本地工具与项目上下文。",
        audience:
          "适合个人开发者与工程团队推进日常研发、文档写作与可追溯任务交付，内置 XConnect-One 零信任远程连接插件。",
        platforms: "macOS · Windows · Linux · iOS · Android · Web",
        repo: "ai-workspace-lab/xworkmate-app",
        license: "Apache-2.0",
        primaryCta: { label: "查看 XWorkmate 指南", href: "/products/xworkmate" },
        secondaryCta: { label: "下载客户端", href: "/download?product=xworkmate" },
        steps: [
          {
            title: "获取桌面或移动客户端",
            desc: "从下载中心安装对应系统版本，或先浏览产品说明与架构。",
          },
          {
            title: "连接模型与 MCP 工具",
            desc: "接入常用大模型 API、本地代码仓库与团队扩展技能。",
          },
          {
            title: "持续推进并沉淀产物",
            desc: "在同一会话上下文中完成规划、执行与代码文档交付。",
          },
        ],
      },
      {
        id: "xconnect",
        tabLabel: "全球 AI 连接",
        name: "XConnect",
        role: "跨平台 AI 连接与链路诊断",
        headline: "面向五大主流终端的开源 AI 服务端点连接与实时链路诊断客户端。",
        audience:
          "适合需要稳定访问全球 AI 模型端点，并直观排查握手延迟、丢包率与路由健康状态的多设备用户。",
        platforms: "iOS · Android (Google Play) · Windows (Store) · macOS · Linux",
        repo: "ai-workspace-xstream/xconnect-app",
        license: "Apache-2.0",
        primaryCta: { label: "查看 XConnect 指南", href: "/products/xconnect" },
        secondaryCta: { label: "前往下载页", href: "/download?product=xconnect" },
        steps: [
          {
            title: "安装对应平台客户端",
            desc: "支持 Google Play、Microsoft Store、TestFlight 与 GitHub 直装包。",
          },
          {
            title: "运行实时链路诊断",
            desc: "一键测量 TLS 握手延迟、网络抖动与当前路由丢包状态。",
          },
          {
            title: "启用稳定 AI 访问",
            desc: "跟随客户端引导完成连接设置，保障长对话与流式响应稳定。",
          },
        ],
      },
      {
        id: "xconnect-zero",
        tabLabel: "私有零信任组网",
        name: "XConnect Zero",
        role: "可自建零信任内网互联",
        headline: "基于单二进制终端与 Linux 中继的私有零信任内网隧道。",
        audience:
          "适合将开发工作站、无 systemd 容器与私有 K3s / GPU 算力节点安全组网的工程团队，支持全链路私有化部署。",
        platforms: "Linux · macOS · Docker (无 systemd) · Windows",
        repo: "ai-workspace-xstream/xconnect-one",
        license: "Apache-2.0",
        primaryCta: { label: "查看 XConnect Zero 指南", href: "/products/xconnect-zero" },
        secondaryCta: { label: "阅读架构文档", href: "/docs/reference/xconnect-zero-control-data-plane-readme" },
        steps: [
          {
            title: "部署或接入中继控制面",
            desc: "在自有 Linux 节点启动 XConnect-Gateway 或连接受控网关。",
          },
          {
            title: "单二进制签名准入",
            desc: "在主机或容器中运行 XConnect-One 完成设备身份注册。",
          },
          {
            title: "拉起 TLS 443 加密隧道",
            desc: "建立最小权限 WireGuard 内网通道，可直接联动 XWorkmate。",
          },
        ],
      },
      {
        id: "open-platform",
        tabLabel: "全栈开源自建",
        name: "Open Platform",
        role: "自主部署与多云治理方案",
        headline: "把开放 AI 工作台与零信任底座完整部署到你自己的基础设施。",
        audience:
          "适合对代码、密钥与数据主权有严格要求的团队，整合 IaC、GitOps 金丝雀发布、Vault 身份与统一可观测性。",
        platforms: "Kubernetes / K3s · Terraform / OpenTofu · Flux + Flagger · Vault",
        repo: "ai-workspace-infra/platform-ops-toolkit",
        license: "Open Source",
        primaryCta: { label: "了解 Open Platform 方案", href: "/products/open-platform" },
        secondaryCta: { label: "浏览实践方案集", href: "/ebooks" },
        steps: [
          {
            title: "声明多云或本地拓扑",
            desc: "使用公开 IaC 模块与 GitOps 目录定义环境与访问边界。",
          },
          {
            title: "接入身份与可观测底座",
            desc: "配置 Vault OIDC 动态凭据与 VictoriaStack 遥测告警。",
          },
          {
            title: "渐进式金丝雀交付",
            desc: "通过 Flagger 自动指标门禁完成生产平滑升级与回滚。",
          },
        ],
      },
    ],
    directory: {
      title: "三个核心产品与一套开源方案",
      subtitle: "既可单独选用任一工具解决眼前问题，也可随团队成长组合成完整技术栈。",
      actionLabel: "了解详情",
    },
    arch: {
      leftTitle: "分层解耦，按需组合",
      leftDesc:
        "每一层均采用公开协议与清晰边界设计，不绑定单一云厂商，从个人桌面平滑扩展至企业私有集群。",
      layers: [
        {
          num: "01",
          name: "工作层 · XWorkmate",
          desc: "统一模型、Agent 与工具上下文，内置 XConnect-One 远程插件",
        },
        {
          num: "02",
          name: "连接层 · XConnect",
          desc: "五端 AI 服务端点连接稳定性保障，提供延迟、丢包与路由实时诊断",
        },
        {
          num: "03",
          name: "组网层 · XConnect Zero",
          desc: "One 终端 + Gateway 中继，TLS 443 承载零信任 WireGuard 隧道",
        },
        {
          num: "04",
          name: "治理层 · Open Platform",
          desc: "IaC、GitOps 渐进发布、Vault 凭据治理与统一可观测性底座",
        },
      ],
      rightTitle: "开源仓库与工程实践",
      rightDesc:
        "所有核心客户端与基础设施组件均在 GitHub 公开源码与签名 Release 制品，并附有经过生产验证的实施分册。",
      facts: [
        { label: "开发与运营主体", value: COMPANY_LEGAL_NAME, href: "/about" },
        {
          label: "工作台与技能开源组",
          value: "github.com/ai-workspace-lab",
          href: "https://github.com/ai-workspace-lab",
        },
        {
          label: "连接与零信任开源组",
          value: "github.com/ai-workspace-xstream",
          href: "https://github.com/ai-workspace-xstream",
        },
        {
          label: "多云底座与实践方案集",
          value: "电子书与解决方案合集",
          href: "/ebooks",
        },
        {
          label: "官方支持与商务联系",
          value: "support@xworktech.com",
          href: "/contact",
        },
      ],
    },
    faq: {
      title: "常见问题",
      items: [
        {
          q: "我应该从哪一个产品开始体验？",
          a: "日常使用多模型与 Agent 写代码、处理工作任务，直接查看或下载 XWorkmate；只需提升跨设备 AI 连接稳定性与排查网络质量，选择 XConnect；需要连接公司内网或私有算力主机，选择 XConnect Zero；需要在自有集群部署整套平台，查看 Open Platform。",
        },
        {
          q: "xworktech.com 与各产品服务域名是什么关系？",
          a: "xworktech.com 是 XWork Technologies LLC 的官方网站，提供全部公开产品说明、技术文档、定价与客户端下载；各产品对应的在线工作台与运行域按独立角色划分并提供服务。",
        },
        {
          q: "软件采用什么开源协议？可以完全私有化部署吗？",
          a: "核心客户端与组件（xworkmate-app、xconnect-app、xconnect-one）均采用 Apache-2.0 许可证在 GitHub 公开，提供可校验的 Release 安装包，支持结合 Open Platform 在自有服务器或多云环境独立运行。",
        },
        {
          q: "如何查看价格方案、隐私说明或申请删除账号？",
          a: "客户端下载与基础体验免费开放，订阅及按量配额详见 /prices；隐私政策见 /privacy，服务条款见 /terms，网页端账号删除入口位于 /account-deletion。",
        },
      ],
    },
  },
  en: {
    hero: {
      eyebrow: COMPANY_LEGAL_NAME,
      title: "Open AI Workspace and Zero-Trust Connectivity",
      subtitle:
        "From multi-model agent execution and cross-platform AI link diagnostics to private zero-trust networking and self-hosted cloud governance. Pick your starting point in three steps.",
      promptLabel: "Choose where to start",
      stepsHeading: "Three steps to start",
      platformsKey: "Platforms",
      sourceKey: "Open Source",
      domainKey: "Service Domain",
      comingSoon: "Coming soon",
    },
    items: [
      {
        id: "xworkmate",
        tabLabel: "AI Workspace",
        name: "XWorkmate",
        role: "DeepSeek Harness (DSH) Distribution",
        headline:
          "Unify models, autonomous agents, MCP tools, and project context in one workspace.",
        audience:
          "Built for developers and teams shipping verified code and deliverables across desktop, mobile, and web—with a built-in XConnect-One zero-trust remote plugin.",
        platforms: "macOS · Windows · Linux · iOS · Android · Web",
        repo: "ai-workspace-lab/xworkmate-app",
        license: "Apache-2.0",
        primaryCta: { label: "Read XWorkmate Guide", href: "/products/xworkmate" },
        secondaryCta: { label: "Download App", href: "/download?product=xworkmate" },
        steps: [
          {
            title: "Install the native client",
            desc: "Download for desktop or mobile from the Download Center, or review the guide.",
          },
          {
            title: "Connect models & MCP tools",
            desc: "Bind LLM providers, local repositories, and reusable workspace skills.",
          },
          {
            title: "Execute & ship deliverables",
            desc: "Move from prompt to traceable code, docs, and verified outputs.",
          },
        ],
      },
      {
        id: "xconnect",
        tabLabel: "Global AI Connectivity",
        name: "XConnect",
        role: "AI Connectivity & Link Diagnostics",
        headline:
          "Open-source cross-platform AI connectivity client with real-time link diagnostics.",
        audience:
          "Built for users who need reliable AI service access across five operating systems with transparent latency, jitter, and packet-loss visibility.",
        platforms: "iOS · Android (Google Play) · Windows (Store) · macOS · Linux",
        repo: "ai-workspace-xstream/xconnect-app",
        license: "Apache-2.0",
        primaryCta: { label: "Read XConnect Guide", href: "/products/xconnect" },
        secondaryCta: { label: "Open Downloads", href: "/download?product=xconnect" },
        steps: [
          {
            title: "Install on your device",
            desc: "Available via Google Play, Microsoft Store, TestFlight, and GitHub Releases.",
          },
          {
            title: "Run live link diagnostics",
            desc: "Inspect TLS handshake latency, packet loss, and edge route health.",
          },
          {
            title: "Connect reliably",
            desc: "Follow guided repair prompts to keep streaming AI responses smooth.",
          },
        ],
      },
      {
        id: "xconnect-zero",
        tabLabel: "Zero-Trust Overlay",
        name: "XConnect Zero",
        role: "Self-Hostable Zero-Trust Network",
        headline:
          "Private WireGuard overlay tunnels over TLS 443 for hosts and containers.",
        audience:
          "Built for engineering teams interconnecting developer machines, systemd-free Docker containers, and private K3s or GPU clusters.",
        platforms: "Linux · macOS · Docker (no-systemd) · Windows",
        repo: "ai-workspace-xstream/xconnect-one",
        license: "Apache-2.0",
        primaryCta: {
          label: "Read XConnect Zero Guide",
          href: "/products/xconnect-zero",
        },
        secondaryCta: {
          label: "Architecture Docs",
          href: "/docs/reference/xconnect-zero-control-data-plane-readme",
        },
        steps: [
          {
            title: "Deploy or pick a gateway",
            desc: "Run XConnect-Gateway on Linux or connect to your control plane.",
          },
          {
            title: "Enroll with a single binary",
            desc: "Register hosts or containers via signed XConnect-One enrollment.",
          },
          {
            title: "Bridge private compute",
            desc: "Reach internal endpoints over TLS 443 with least-privilege policies.",
          },
        ],
      },
      {
        id: "open-platform",
        tabLabel: "Self-Hosted Platform",
        name: "Open Platform",
        role: "Open Infrastructure & Governance",
        headline:
          "Deploy and govern the entire open AI stack in your own cloud or bare-metal cluster.",
        audience:
          "Built for organizations requiring sovereign control over code, secrets, and multi-cloud operations with IaC, GitOps canary delivery, and observability.",
        platforms: "Kubernetes / K3s · Terraform / OpenTofu · Flux + Flagger · Vault",
        repo: "ai-workspace-infra/platform-ops-toolkit",
        license: "Open Source",
        primaryCta: {
          label: "Explore Open Platform",
          href: "/products/open-platform",
        },
        secondaryCta: { label: "Solution Playbooks", href: "/ebooks" },
        steps: [
          {
            title: "Declare topology in GitOps",
            desc: "Bootstrap clusters and access boundaries with modular IaC.",
          },
          {
            title: "Wire Vault & observability",
            desc: "Enable OIDC workload identity and VictoriaStack telemetry.",
          },
          {
            title: "Automate canary releases",
            desc: "Promote updates safely with Flagger automated metric checks.",
          },
        ],
      },
    ],
    directory: {
      title: "Three Core Products and One Open Solution",
      subtitle:
        "Adopt any tool standalone today, or compose the full stack as your infrastructure grows.",
      actionLabel: "Learn more",
    },
    arch: {
      leftTitle: "Modular by Design",
      leftDesc:
        "Clean boundaries across every layer—no cloud lock-in, scaling smoothly from a single laptop to self-managed production clusters.",
      layers: [
        {
          num: "01",
          name: "Workspace · XWorkmate",
          desc: "Multi-model & agent execution with built-in XConnect-One remote plugin",
        },
        {
          num: "02",
          name: "Connectivity · XConnect",
          desc: "5-platform AI connectivity with live latency and packet-loss diagnostics",
        },
        {
          num: "03",
          name: "Overlay · XConnect Zero",
          desc: "Single-binary One client + Gateway relay over TLS 443 WireGuard",
        },
        {
          num: "04",
          name: "Governance · Open Platform",
          desc: "IaC, Flux + Flagger canary delivery, Vault OIDC & unified observability",
        },
      ],
      rightTitle: "Verifiable Open Source & Playbooks",
      rightDesc:
        "Public repositories, signed release checksums, and battle-tested DevOps & AI AgentTeams playbooks.",
      facts: [
        { label: "Operated By", value: COMPANY_LEGAL_NAME, href: "/about" },
        {
          label: "Workspace GitHub Org",
          value: "github.com/ai-workspace-lab",
          href: "https://github.com/ai-workspace-lab",
        },
        {
          label: "Connectivity GitHub Org",
          value: "github.com/ai-workspace-xstream",
          href: "https://github.com/ai-workspace-xstream",
        },
        {
          label: "Engineering Playbooks",
          value: "Ebooks & Solution Guides",
          href: "/ebooks",
        },
        {
          label: "Support & Inquiries",
          value: "support@xworktech.com",
          href: "/contact",
        },
      ],
    },
    faq: {
      title: "Frequently Asked Questions",
      items: [
        {
          q: "Which product should I start with?",
          a: "Start with XWorkmate for daily multi-model and agent workflows; XConnect for cross-device AI connectivity and link diagnostics; XConnect Zero for private internal networking; or Open Platform to self-host and govern the stack on your own servers.",
        },
        {
          q: "How does xworktech.com relate to each product's runtime domain?",
          a: "xworktech.com is XWork Technologies LLC's official company site for product documentation, pricing, and downloads. Dedicated runtime domains provide isolated online entry points for each product.",
        },
        {
          q: "Are the products open source, and can we self-host them?",
          a: "Yes. Core repositories (xworkmate-app, xconnect-app, xconnect-one) are licensed under Apache-2.0 on GitHub with verifiable release artifacts, and support full self-hosting via Open Platform.",
        },
        {
          q: "Where can I find pricing, privacy disclosures, or account deletion?",
          a: "Client downloads and starter access are free via /download, with subscription tiers at /prices. Privacy disclosures live at /privacy, terms at /terms, and web account deletion at /account-deletion.",
        },
      ],
    },
  },
};

function OfferingMark({ id }: { id: OfferingId }) {
  switch (id) {
    case "xworkmate":
      return (
        <img
          src="/marketing/xworkmate/brand-mark.svg"
          alt="XWorkmate"
          width={36}
          height={36}
          className="h-9 w-9 shrink-0 rounded-xl"
        />
      );
    case "xconnect":
      return (
        <img
          src="/marketing/xconnect/brand-mark.svg"
          alt="XConnect"
          width={36}
          height={36}
          className="h-9 w-9 shrink-0 rounded-xl"
        />
      );
    case "xconnect-zero":
      return (
        <svg
          className="h-9 w-9 shrink-0 rounded-xl"
          viewBox="0 0 512 512"
          fill="none"
          aria-hidden="true"
        >
          <rect width="512" height="512" rx="136" fill="#0F172A" />
          <circle cx="176" cy="256" r="56" stroke="#38BDF8" strokeWidth="32" />
          <circle cx="336" cy="256" r="56" stroke="#FFFFFF" strokeWidth="32" />
          <path
            d="M228 256H284"
            stroke="#38BDF8"
            strokeWidth="32"
            strokeLinecap="round"
          />
        </svg>
      );
    case "open-platform":
      return (
        <svg
          className="h-9 w-9 shrink-0 rounded-xl"
          viewBox="0 0 512 512"
          fill="none"
          aria-hidden="true"
        >
          <rect width="512" height="512" rx="136" fill="#EFF6FF" />
          <rect x="112" y="128" width="288" height="68" rx="22" fill="#0058BD" />
          <rect x="112" y="222" width="288" height="68" rx="22" fill="#38BDF8" />
          <rect x="112" y="316" width="288" height="68" rx="22" fill="#0F172A" />
        </svg>
      );
  }
}

function IntentQuerySync({
  onSelect,
}: {
  onSelect: (id: OfferingId) => void;
}) {
  const searchParams = useSearchParams();
  const intent = searchParams.get("intent") || searchParams.get("focus");

  useEffect(() => {
    if (
      intent === "xworkmate" ||
      intent === "xconnect" ||
      intent === "xconnect-zero" ||
      intent === "open-platform"
    ) {
      onSelect(intent);
    }
  }, [intent, onSelect]);

  return null;
}

function isExternalUrl(href: string): boolean {
  return /^https?:\/\//i.test(href);
}

export default function GuidedHomeSections() {
  const { language } = useLanguage();
  const locale: Language = language === "en" ? "en" : "zh";
  const t = GUIDED_CONTENT[locale];
  const [selectedId, setSelectedId] = useState<OfferingId>("xworkmate");

  const active =
    t.items.find((item) => item.id === selectedId) ?? t.items[0];
  const activeDomain = PRODUCT_SERVICE_DOMAINS[active.id];

  const faqJsonLd = {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: t.faq.items.map((item) => ({
      "@type": "Question",
      name: item.q,
      acceptedAnswer: {
        "@type": "Answer",
        text: item.a,
      },
    })),
  };

  return (
    <div className="bg-[var(--color-background)] text-[var(--color-text)]">
      <Suspense fallback={null}>
        <IntentQuerySync onSelect={setSelectedId} />
      </Suspense>

      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify(faqJsonLd).replace(/</g, "\\u003c"),
        }}
      />

      {/* Section 1: Hero & Guided Solution Finder */}
      <section
        id="finder"
        className="border-b border-[var(--color-divider)] bg-[var(--color-surface)]"
      >
        <div className="mx-auto max-w-5xl px-5 pb-14 pt-12 sm:px-8">
          <div className="max-w-2xl space-y-3.5">
            <p
              data-testid="hero-company-attribution"
              className="text-xs font-semibold uppercase tracking-wider text-primary"
            >
              <BoundaryLink href="/about" className="hover:underline">
                {t.hero.eyebrow}
              </BoundaryLink>
            </p>
            <h1 className="text-3xl font-bold tracking-tight text-heading sm:text-4xl">
              {t.hero.title}
            </h1>
            <p className="max-w-xl text-base leading-relaxed text-text-muted">
              {t.hero.subtitle}
            </p>
          </div>

          {/* Single-row underline tablist */}
          <div className="mt-10">
            <div className="mb-2 text-xs font-medium text-text-muted">
              {t.hero.promptLabel}
            </div>
            <div
              role="tablist"
              aria-label={t.hero.promptLabel}
              className="flex gap-1 overflow-x-auto border-b border-[var(--color-divider)]"
            >
              {t.items.map((item, idx) => {
                const selected = item.id === active.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    role="tab"
                    id={`tab-${item.id}`}
                    aria-selected={selected}
                    onClick={() => setSelectedId(item.id)}
                    className={`relative shrink-0 whitespace-nowrap px-4 py-3 text-sm transition-colors ${
                      selected
                        ? "font-semibold text-heading"
                        : "font-medium text-text-muted hover:text-heading"
                    }`}
                  >
                    <span className="mr-1.5 font-mono text-xs opacity-60">
                      0{idx + 1}
                    </span>
                    {item.tabLabel}
                    {selected ? (
                      <span
                        aria-hidden="true"
                        className="absolute inset-x-2 bottom-0 h-0.5 rounded-full bg-primary"
                      />
                    ) : null}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Unified Guided Stage */}
          <div
            role="tabpanel"
            aria-labelledby={`tab-${active.id}`}
            className="mt-6 rounded-2xl border border-[var(--color-surface-border-strong)] bg-[var(--color-background)] p-6 sm:p-8"
          >
            <div className="grid gap-8 lg:grid-cols-12 lg:items-start lg:gap-10">
              {/* Left: Product overview & CTAs */}
              <div className="min-w-0 space-y-5 lg:col-span-6">
                <div className="flex items-center gap-3.5">
                  <OfferingMark id={active.id} />
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <h2 className="text-xl font-bold tracking-tight text-heading">
                        {active.name}
                      </h2>
                      <span className="font-mono text-xs text-text-muted">
                        {active.license}
                      </span>
                    </div>
                    <p className="mt-0.5 text-xs text-text-muted">
                      {active.role}
                    </p>
                  </div>
                </div>

                <div className="space-y-2">
                  <p className="text-base font-medium leading-snug text-heading">
                    {active.headline}
                  </p>
                  <p className="text-sm leading-relaxed text-text-muted">
                    {active.audience}
                  </p>
                </div>

                <dl className="divide-y divide-[var(--color-divider)] border-y border-[var(--color-divider)] text-xs">
                  <div className="flex flex-wrap items-center justify-between gap-2 py-2.5">
                    <dt className="text-text-muted">{t.hero.platformsKey}</dt>
                    <dd className="text-right font-medium text-heading">
                      {active.platforms}
                    </dd>
                  </div>
                  <div className="flex flex-wrap items-center justify-between gap-2 py-2.5">
                    <dt className="text-text-muted">{t.hero.sourceKey}</dt>
                    <dd>
                      <a
                        href={`https://github.com/${active.repo}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="font-mono text-heading transition-colors hover:text-primary"
                      >
                        github.com/{active.repo} ↗
                      </a>
                    </dd>
                  </div>
                  <div className="flex flex-wrap items-center justify-between gap-2 py-2.5">
                    <dt className="text-text-muted">{t.hero.domainKey}</dt>
                    <dd className="flex items-center gap-2">
                      {activeDomain.live ? (
                        <a
                          href={`https://${activeDomain.domain}`}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="font-mono font-medium text-primary underline"
                        >
                          {activeDomain.domain} ↗
                        </a>
                      ) : (
                        <>
                          <span className="font-mono text-heading">
                            {activeDomain.domain}
                          </span>
                          <span className="text-text-muted">
                            · {t.hero.comingSoon}
                          </span>
                        </>
                      )}
                    </dd>
                  </div>
                </dl>

                <div className="flex flex-wrap items-center gap-3 pt-1">
                  <BoundaryLink
                    href={active.primaryCta.href}
                    className="inline-flex h-11 items-center justify-center rounded-lg bg-primary px-5 text-sm font-semibold text-primary-foreground transition-colors hover:bg-[var(--color-primary-hover)] whitespace-nowrap"
                  >
                    {active.primaryCta.label} →
                  </BoundaryLink>
                  <BoundaryLink
                    href={active.secondaryCta.href}
                    className="inline-flex h-11 items-center justify-center rounded-lg border border-[var(--color-surface-border-strong)] bg-[var(--color-surface)] px-4 text-sm font-medium text-heading transition-colors hover:border-primary whitespace-nowrap"
                  >
                    {active.secondaryCta.label}
                  </BoundaryLink>
                </div>
              </div>

              {/* Right: Clean 3-step onboarding timeline */}
              <div className="min-w-0 border-t border-[var(--color-divider)] pt-6 lg:col-span-6 lg:border-l lg:border-t-0 lg:pl-9 lg:pt-0">
                <div className="mb-4 text-xs font-semibold uppercase tracking-wider text-text-muted">
                  {t.hero.stepsHeading}
                </div>
                <ol className="divide-y divide-[var(--color-divider)]">
                  {active.steps.map((step, index) => (
                    <li
                      key={step.title}
                      className={`flex items-start gap-3.5 ${
                        index === 0
                          ? "pb-4"
                          : index === active.steps.length - 1
                            ? "pt-4"
                            : "py-4"
                      }`}
                    >
                      <span className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full border border-primary font-mono text-xs font-semibold text-primary">
                        {index + 1}
                      </span>
                      <div className="min-w-0">
                        <div className="text-sm font-semibold text-heading">
                          {step.title}
                        </div>
                        <p className="mt-1 text-xs leading-relaxed text-text-muted">
                          {step.desc}
                        </p>
                      </div>
                    </li>
                  ))}
                </ol>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Section 2: 3+1 Product & Open Solution Directory (Always SSR visible) */}
      <section
        id="directory"
        className="border-b border-[var(--color-divider)] bg-[var(--color-surface)]"
      >
        <div className="mx-auto max-w-5xl px-5 py-14 sm:px-8">
          <div className="max-w-2xl space-y-2">
            <h2 className="text-2xl font-bold tracking-tight text-heading">
              {t.directory.title}
            </h2>
            <p className="text-sm leading-relaxed text-text-muted">
              {t.directory.subtitle}
            </p>
          </div>

          <div className="mt-8 divide-y divide-[var(--color-divider)] border-t border-[var(--color-divider)]">
            {t.items.map((item) => {
              const serviceDomain = PRODUCT_SERVICE_DOMAINS[item.id];
              return (
                <article
                  key={item.id}
                  className="grid gap-3 py-5 lg:grid-cols-12 lg:items-center lg:gap-6"
                >
                  <div className="flex items-center gap-3 min-w-0 lg:col-span-3">
                    <OfferingMark id={item.id} />
                    <div className="min-w-0">
                      <h3 className="whitespace-nowrap text-base font-semibold tracking-tight text-heading">
                        {item.name}
                      </h3>
                      <div className="truncate text-xs text-text-muted">
                        {item.role}
                      </div>
                    </div>
                  </div>

                  <p className="min-w-0 text-sm leading-relaxed text-text-muted lg:col-span-5">
                    {item.headline}
                  </p>

                  <div className="space-y-0.5 text-xs lg:col-span-2">
                    <div>
                      {serviceDomain.live ? (
                        <a
                          href={`https://${serviceDomain.domain}`}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="whitespace-nowrap font-mono text-primary underline"
                        >
                          {serviceDomain.domain} ↗
                        </a>
                      ) : (
                        <span className="whitespace-nowrap font-mono text-heading">
                          {serviceDomain.domain}
                        </span>
                      )}
                    </div>
                    <div className="font-mono text-text-muted">
                      {item.license}
                    </div>
                  </div>

                  <div className="lg:col-span-2 lg:text-right">
                    <BoundaryLink
                      href={item.primaryCta.href}
                      className="inline-flex items-center whitespace-nowrap text-sm font-semibold text-primary hover:underline"
                    >
                      {t.directory.actionLabel} →
                    </BoundaryLink>
                  </div>
                </article>
              );
            })}
          </div>
        </div>
      </section>

      {/* Section 3: Modular Architecture & Verified Company / Open-Source Proof */}
      <section
        id="architecture"
        className="border-b border-[var(--color-divider)] bg-[var(--color-background)]"
      >
        <div className="mx-auto grid max-w-5xl gap-10 px-5 py-14 sm:px-8 lg:grid-cols-12 lg:gap-14">
          <div className="min-w-0 lg:col-span-7">
            <h2 className="text-2xl font-bold tracking-tight text-heading">
              {t.arch.leftTitle}
            </h2>
            <p className="mt-2 max-w-xl text-sm leading-relaxed text-text-muted">
              {t.arch.leftDesc}
            </p>

            <div className="mt-6 divide-y divide-[var(--color-divider)] border-t border-[var(--color-divider)]">
              {t.arch.layers.map((layer) => (
                <div
                  key={layer.num}
                  className="flex items-baseline gap-3.5 py-3.5"
                >
                  <span className="shrink-0 font-mono text-xs font-semibold text-primary">
                    {layer.num}
                  </span>
                  <div className="min-w-0">
                    <div className="text-sm font-semibold text-heading">
                      {layer.name}
                    </div>
                    <div className="mt-0.5 text-xs leading-relaxed text-text-muted">
                      {layer.desc}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="min-w-0 lg:col-span-5">
            <h2 className="text-2xl font-bold tracking-tight text-heading">
              {t.arch.rightTitle}
            </h2>
            <p className="mt-2 text-sm leading-relaxed text-text-muted">
              {t.arch.rightDesc}
            </p>

            <dl className="mt-6 divide-y divide-[var(--color-divider)] border-t border-[var(--color-divider)] text-xs">
              {t.arch.facts.map((fact) => (
                <div
                  key={fact.label}
                  className="flex flex-wrap items-center justify-between gap-2 py-3.5"
                >
                  <dt className="text-text-muted">{fact.label}</dt>
                  <dd className="text-right">
                    {isExternalUrl(fact.href) ? (
                      <a
                        href={fact.href}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="font-medium text-heading transition-colors hover:text-primary"
                      >
                        {fact.value} →
                      </a>
                    ) : (
                      <BoundaryLink
                        href={fact.href}
                        className="font-medium text-heading transition-colors hover:text-primary"
                      >
                        {fact.value} →
                      </BoundaryLink>
                    )}
                  </dd>
                </div>
              ))}
            </dl>
          </div>
        </div>
      </section>

      {/* Section 4: Borderless Hairline FAQ */}
      <section
        aria-labelledby="home-faq-title"
        className="bg-[var(--color-surface)]"
      >
        <div className="mx-auto max-w-5xl px-5 py-14 sm:px-8">
          <h2
            id="home-faq-title"
            className="text-2xl font-bold tracking-tight text-heading"
          >
            {t.faq.title}
          </h2>
          <div className="mt-6 max-w-3xl divide-y divide-[var(--color-divider)] border-t border-[var(--color-divider)]">
            {t.faq.items.map((item, idx) => (
              <details
                key={item.q}
                className="group py-4"
                open={idx === 0}
              >
                <summary className="flex cursor-pointer list-none items-center gap-2.5 text-sm font-semibold text-heading select-none">
                  <span
                    aria-hidden="true"
                    className="inline-block shrink-0 font-mono text-xs text-primary transition-transform group-open:rotate-90"
                  >
                    ▸
                  </span>
                  <span>{item.q}</span>
                </summary>
                <p className="mt-2.5 pl-5 text-sm leading-relaxed text-text-muted">
                  {item.a}
                </p>
              </details>
            ))}
          </div>
        </div>
      </section>
    </div>
  );
}
