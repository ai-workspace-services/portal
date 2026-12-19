"use client";

import { Suspense, useEffect, useState } from "react";
import type { ReactNode } from "react";
import { useSearchParams } from "next/navigation";

import BoundaryLink from "@/components/common/BoundaryLink";
import { useLanguage, type Language } from "@/i18n/LanguageProvider";
import { COMPANY_LEGAL_NAME } from "@/lib/company";

type OfferingId = "xworkmate" | "xconnect" | "xconnect-zero" | "open-platform";

type GuidedOffering = {
  id: OfferingId;
  goal: string;
  name: string;
  role: string;
  /** Two-line description used in the expanded row and product cards. */
  summary: string;
  /** One-line description used in collapsed rows. */
  short: string;
  platforms: string;
  repo: string;
  license: string;
  guideLabel: string;
  downloadLabel: string;
  steps: ReadonlyArray<{ title: string; caption: string }>;
};

type ArchLayer = {
  id: "model" | "agent" | "tool" | "platform";
  name: string;
  desc: string;
};

type GuidedLocaleContent = {
  hero: {
    title: ReactNode;
    subtitle: string;
  };
  finder: { title: string; stepsLabel: string };
  items: ReadonlyArray<GuidedOffering>;
  arch: {
    title: string;
    desc: string;
    layers: ReadonlyArray<ArchLayer>;
  };
  products: {
    title: string;
    subtitle: string;
    platformsKey: string;
    sourceKey: string;
  };
  verify: {
    label: string;
    company: string;
    prices: string;
    download: string;
    ebooks: string;
    contact: string;
  };
  faq: {
    title: string;
    items: ReadonlyArray<{ q: string; a: string }>;
  };
};

const AI_GRADIENT_CLASS =
  "bg-gradient-to-r from-[#2F45E6] to-[#4F46E5] bg-clip-text text-transparent";

const GUIDED_CONTENT: Record<Language, GuidedLocaleContent> = {
  zh: {
    hero: {
      title: (
        <>
          开放的 <span className={AI_GRADIENT_CLASS}>AI</span> 工作空间与互联工具
        </>
      ),
      subtitle: "从 AI 协同、连接诊断到私有部署，按目标找到合适的产品。",
    },
    finder: { title: "你想完成什么？", stepsLabel: "三步快速开始" },
    items: [
      {
        id: "xworkmate",
        goal: "用 AI 协同工作",
        name: "XWorkmate",
        role: "AI 协同工作台",
        summary: "在一个工作空间内连接大模型、智能体、工具与项目上下文。",
        short: "在一个工作空间内连接大模型、智能体、工具与项目上下文。",
        platforms: "macOS · Windows · Linux · iOS · Android · Web",
        repo: "ai-workspace-lab/xworkmate-app",
        license: "Apache-2.0",
        guideLabel: "查看 XWorkmate 指南",
        downloadLabel: "下载客户端",
        steps: [
          { title: "下载客户端", caption: "获取桌面或移动客户端" },
          { title: "接入模型与工具", caption: "连接常用模型 API 与本地工具" },
          { title: "开始第一个任务", caption: "在工作空间中执行并获得结果" },
        ],
      },
      {
        id: "xconnect",
        goal: "诊断 AI 连接",
        name: "XConnect",
        role: "AI 连接与链路诊断",
        summary:
          "面向五大主流终端的开源 AI 服务端点连接与实时链路诊断客户端，排查延迟、丢包与路由状态。",
        short: "检查并排查模型访问、网络与服务连通性问题。",
        platforms: "iOS · Android (Google Play) · Windows (Store) · macOS · Linux",
        repo: "ai-workspace-xstream/xconnect-app",
        license: "Apache-2.0",
        guideLabel: "查看 XConnect 指南",
        downloadLabel: "前往下载页",
        steps: [
          { title: "安装客户端", caption: "选择对应平台的应用商店或安装包" },
          { title: "运行链路诊断", caption: "测量握手延迟、抖动与丢包" },
          { title: "按提示修复", caption: "跟随引导保持 AI 响应稳定" },
        ],
      },
      {
        id: "xconnect-zero",
        goal: "连接私有内网",
        name: "XConnect Zero",
        role: "可自建零信任内网互联",
        summary:
          "基于单二进制终端与 Linux 中继的私有零信任内网隧道，支持全链路私有化部署。",
        short: "在企业内网安全接入模型与工具，满足合规与数据边界要求。",
        platforms: "Linux · macOS · Docker (无 systemd) · Windows",
        repo: "ai-workspace-xstream/xconnect-one",
        license: "Apache-2.0",
        guideLabel: "查看 XConnect Zero 指南",
        downloadLabel: "下载终端",
        steps: [
          { title: "部署网关", caption: "在自有 Linux 节点启动中继" },
          { title: "终端准入", caption: "运行 One 完成设备身份注册" },
          { title: "建立内网通道", caption: "最小权限接入私有资源" },
        ],
      },
      {
        id: "open-platform",
        goal: "自建整套平台",
        name: "Open Platform",
        role: "自主部署与多云治理方案",
        summary:
          "把开放 AI 工作台与零信任底座完整部署到自己的基础设施，整合 IaC、GitOps、Vault 与可观测性。",
        short: "基于开放架构构建企业级 AI 工作平台，灵活扩展与集成。",
        platforms: "Kubernetes / K3s · Terraform / OpenTofu · Flux + Flagger · Vault",
        repo: "ai-workspace-infra/platform-ops-toolkit",
        license: "Open Source",
        guideLabel: "查看 Open Platform 指南",
        downloadLabel: "获取部署资源",
        steps: [
          { title: "声明拓扑", caption: "用 IaC 与 GitOps 定义环境" },
          { title: "接入身份与观测", caption: "配置 Vault 凭据与遥测告警" },
          { title: "渐进式发布", caption: "金丝雀交付，指标门禁与回滚" },
        ],
      },
    ],
    arch: {
      title: "开放架构",
      desc: "模块化、可组合的四层架构，灵活连接模型、智能体、工具，并向上构建完整的平台。",
      layers: [
        { id: "model", name: "模型层", desc: "接入多种大模型" },
        { id: "agent", name: "智能体层", desc: "编排与执行任务" },
        { id: "tool", name: "工具层", desc: "集成企业常用工具" },
        { id: "platform", name: "平台层", desc: "开放、可扩展的 AI 工作平台" },
      ],
    },
    products: {
      title: "开源产品与快速入口",
      subtitle: "每个产品均可单独使用，也可随团队成长组合成完整技术栈。",
      platformsKey: "支持环境",
      sourceKey: "开源仓库",
    },
    verify: {
      label: "公司与合规信息",
      company: COMPANY_LEGAL_NAME,
      prices: "定价",
      download: "下载中心",
      ebooks: "电子书",
      contact: "support@xworktech.com",
    },
    faq: {
      title: "常见问题",
      items: [
        {
          q: "我应该从哪一个产品开始体验？",
          a: "日常使用多模型与智能体处理工作任务，选择 XWorkmate；需要提升 AI 服务连接稳定性并排查网络质量，选择 XConnect；需要安全接入公司内网或私有算力，选择 XConnect Zero；需要在自有集群部署整套平台，查看 Open Platform。",
        },
        {
          q: "xworktech.com 是谁运营的？",
          a: "xworktech.com 是 XWork Technologies LLC 的官方网站，提供全部公开产品说明、技术文档、定价与客户端下载。",
        },
        {
          q: "软件采用什么开源协议？可以完全私有化部署吗？",
          a: "核心客户端与组件（xworkmate-app、xconnect-app、xconnect-one）均采用 Apache-2.0 许可证在 GitHub 公开，提供可校验的 Release 安装包，并可结合 Open Platform 在自有服务器或多云环境独立运行。",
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
      title: (
        <>
          Open <span className={AI_GRADIENT_CLASS}>AI</span> Workspace &
          Connectivity Tools
        </>
      ),
      subtitle:
        "From AI collaboration and connection diagnostics to private deployment—find the right product by goal.",
    },
    finder: {
      title: "What do you want to accomplish?",
      stepsLabel: "Three steps to start",
    },
    items: [
      {
        id: "xworkmate",
        goal: "Collaborate with AI",
        name: "XWorkmate",
        role: "AI Collaboration Workspace",
        summary:
          "Connect models, agents, tools, and project context in a single workspace.",
        short:
          "Connect models, agents, tools, and project context in a single workspace.",
        platforms: "macOS · Windows · Linux · iOS · Android · Web",
        repo: "ai-workspace-lab/xworkmate-app",
        license: "Apache-2.0",
        guideLabel: "Read XWorkmate Guide",
        downloadLabel: "Download App",
        steps: [
          { title: "Download the client", caption: "Get the desktop or mobile app" },
          {
            title: "Connect models & tools",
            caption: "Link common model APIs and local tools",
          },
          {
            title: "Start your first task",
            caption: "Run it in the workspace and get results",
          },
        ],
      },
      {
        id: "xconnect",
        goal: "Diagnose AI Connectivity",
        name: "XConnect",
        role: "AI Connectivity & Link Diagnostics",
        summary:
          "Open-source cross-platform client for AI service connectivity with real-time diagnostics for latency, packet loss, and route health.",
        short: "Check and troubleshoot model access, network, and service reachability.",
        platforms: "iOS · Android (Google Play) · Windows (Store) · macOS · Linux",
        repo: "ai-workspace-xstream/xconnect-app",
        license: "Apache-2.0",
        guideLabel: "Read XConnect Guide",
        downloadLabel: "Open Downloads",
        steps: [
          { title: "Install the client", caption: "Pick your store or installer" },
          {
            title: "Run link diagnostics",
            caption: "Measure handshake latency, jitter, loss",
          },
          { title: "Follow the fixes", caption: "Guided steps keep AI responses smooth" },
        ],
      },
      {
        id: "xconnect-zero",
        goal: "Connect Private Networks",
        name: "XConnect Zero",
        role: "Self-Hostable Zero-Trust Network",
        summary:
          "Private zero-trust overlay tunnels built on a single-binary endpoint and a Linux relay, fully self-hostable.",
        short:
          "Reach models and tools inside your network securely, within compliance and data boundaries.",
        platforms: "Linux · macOS · Docker (no-systemd) · Windows",
        repo: "ai-workspace-xstream/xconnect-one",
        license: "Apache-2.0",
        guideLabel: "Read XConnect Zero Guide",
        downloadLabel: "Download Endpoint",
        steps: [
          { title: "Deploy a gateway", caption: "Start the relay on your Linux node" },
          { title: "Enroll devices", caption: "Register identity with One" },
          { title: "Open the tunnel", caption: "Least-privilege access to private resources" },
        ],
      },
      {
        id: "open-platform",
        goal: "Self-Host the Full Platform",
        name: "Open Platform",
        role: "Open Infrastructure & Governance",
        summary:
          "Deploy the open AI workspace and zero-trust foundation on your own infrastructure with IaC, GitOps, Vault, and observability.",
        short:
          "Build an enterprise AI workspace platform on an open architecture, extensible and integrable.",
        platforms: "Kubernetes / K3s · Terraform / OpenTofu · Flux + Flagger · Vault",
        repo: "ai-workspace-infra/platform-ops-toolkit",
        license: "Open Source",
        guideLabel: "Read Open Platform Guide",
        downloadLabel: "Get Deployment Resources",
        steps: [
          { title: "Declare topology", caption: "Define environments with IaC and GitOps" },
          { title: "Wire identity & telemetry", caption: "Set up Vault and alerting" },
          { title: "Release progressively", caption: "Canary delivery with metric gates" },
        ],
      },
    ],
    arch: {
      title: "Open Architecture",
      desc: "A modular, composable four-layer architecture that connects models, agents, and tools, and builds up to a complete platform.",
      layers: [
        { id: "model", name: "Model Layer", desc: "Connect diverse LLMs" },
        { id: "agent", name: "Agent Layer", desc: "Orchestrate & run tasks" },
        { id: "tool", name: "Tool Layer", desc: "Integrate enterprise tools" },
        { id: "platform", name: "Platform Layer", desc: "Open, extensible AI platform" },
      ],
    },
    products: {
      title: "Open-Source Products & Quick Access",
      subtitle:
        "Adopt any product on its own, or compose the full stack as your team grows.",
      platformsKey: "Platforms",
      sourceKey: "Source",
    },
    verify: {
      label: "Company & compliance",
      company: COMPANY_LEGAL_NAME,
      prices: "Pricing",
      download: "Downloads",
      ebooks: "Ebooks",
      contact: "support@xworktech.com",
    },
    faq: {
      title: "Frequently Asked Questions",
      items: [
        {
          q: "Which product should I start with?",
          a: "Start with XWorkmate for daily multi-model and agent workflows; XConnect for AI connectivity and link diagnostics; XConnect Zero for secure access to private networks; or Open Platform to self-host and govern the stack on your own infrastructure.",
        },
        {
          q: "Who operates xworktech.com?",
          a: "xworktech.com is the official website of XWork Technologies LLC, with all public product documentation, technical docs, pricing, and client downloads.",
        },
        {
          q: "Are the products open source, and can we self-host them?",
          a: "Yes. Core repositories (xworkmate-app, xconnect-app, xconnect-one) are licensed under Apache-2.0 on GitHub with verifiable release artifacts, and can run fully self-hosted with Open Platform.",
        },
        {
          q: "Where can I find pricing, privacy disclosures, or account deletion?",
          a: "Client downloads and starter access are free via /download, with subscription tiers at /prices. Privacy disclosures live at /privacy, terms at /terms, and web account deletion at /account-deletion.",
        },
      ],
    },
  },
};

const ICON_COLOR = "#3B49DF";

type IconProps = { size?: number; className?: string };

function iconProps({ size = 28, className }: IconProps) {
  return {
    width: size,
    height: size,
    viewBox: "0 0 28 28",
    fill: "none",
    stroke: ICON_COLOR,
    strokeWidth: 1.75,
    strokeLinecap: "round" as const,
    strokeLinejoin: "round" as const,
    "aria-hidden": true as const,
    focusable: false as const,
    className,
  };
}

function RobotIcon(props: IconProps) {
  return (
    <svg {...iconProps(props)}>
      <path d="M14 3.5v3" />
      <circle cx="14" cy="3" r="1.1" />
      <rect x="5" y="7" width="18" height="14" rx="5" />
      <circle cx="10.5" cy="14" r="1.3" />
      <circle cx="17.5" cy="14" r="1.3" />
      <path d="M2.5 13v3M25.5 13v3" />
      <path d="M11.5 24.5h5" />
    </svg>
  );
}

function TreeIcon(props: IconProps) {
  return (
    <svg {...iconProps(props)}>
      <rect x="10.5" y="3" width="7" height="6" rx="1.5" />
      <path d="M14 9v4M7 17v-2.5a1.5 1.5 0 0 1 1.5-1.5h11a1.5 1.5 0 0 1 1.5 1.5V17" />
      <rect x="3.5" y="17" width="7" height="6" rx="1.5" />
      <rect x="17.5" y="17" width="7" height="6" rx="1.5" />
    </svg>
  );
}

function ShieldIcon(props: IconProps) {
  return (
    <svg {...iconProps(props)}>
      <path d="M14 3l8 3v6.5c0 5-3.4 8.7-8 10.5-4.6-1.8-8-5.5-8-10.5V6l8-3z" />
      <rect x="10.5" y="12.5" width="7" height="5.5" rx="1.2" />
      <path d="M12 12.5V11a2 2 0 0 1 4 0v1.5" />
    </svg>
  );
}

function cubePath(cx: number, cy: number, s: number): string {
  const w = s * 0.866;
  const h = s / 2;
  return [
    `M${cx} ${cy - s}L${cx + w} ${cy - h}V${cy + h}L${cx} ${cy + s}L${cx - w} ${cy + h}V${cy - h}Z`,
    `M${cx - w} ${cy - h}L${cx} ${cy}L${cx + w} ${cy - h}`,
    `M${cx} ${cy}V${cy + s}`,
  ].join("");
}

function CubesIcon(props: IconProps) {
  return (
    <svg {...iconProps(props)}>
      <path d={cubePath(14, 8, 5)} />
      <path d={cubePath(8.5, 18, 5)} />
      <path d={cubePath(19.5, 18, 5)} />
    </svg>
  );
}

function RingsIcon(props: IconProps) {
  return (
    <svg {...iconProps(props)}>
      <circle cx="14" cy="9.5" r="5" />
      <circle cx="9" cy="18" r="5" />
      <circle cx="19" cy="18" r="5" />
    </svg>
  );
}

function WrenchIcon({ size = 28, className }: IconProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke={ICON_COLOR}
      strokeWidth={1.75}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
      className={className}
    >
      <path d="M14.7 6.3a1 1 0 0 0 0 1.4l1.6 1.6a1 1 0 0 0 1.4 0l3.77-3.77a6 6 0 0 1-7.94 7.94l-6.91 6.91a2.12 2.12 0 0 1-3-3l6.91-6.91a6 6 0 0 1 7.94-7.94l-3.76 3.76z" />
    </svg>
  );
}

function GoalIcon({ id, size }: { id: OfferingId; size?: number }) {
  switch (id) {
    case "xworkmate":
      return <RobotIcon size={size} />;
    case "xconnect":
      return <TreeIcon size={size} />;
    case "xconnect-zero":
      return <ShieldIcon size={size} />;
    case "open-platform":
      return <CubesIcon size={size} />;
  }
}

function LayerIcon({ id }: { id: ArchLayer["id"] }) {
  switch (id) {
    case "model":
      return <RingsIcon size={26} />;
    case "agent":
      return <RobotIcon size={26} />;
    case "tool":
      return <WrenchIcon size={26} />;
    case "platform":
      return <CubesIcon size={26} />;
  }
}

function Hexagon({ highlighted }: { highlighted: boolean }) {
  return (
    <svg
      viewBox="0 0 200 176"
      fill="none"
      aria-hidden="true"
      focusable="false"
      className="absolute inset-0 h-full w-full"
    >
      <polygon
        points="52,6 148,6 194,88 148,170 52,170 6,88"
        fill={highlighted ? "#EEF2FF" : "#FFFFFF"}
        stroke={highlighted ? "#C7D2FE" : "#E2E8F0"}
        strokeWidth={2}
        strokeLinejoin="round"
      />
    </svg>
  );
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

function GoalTitle({ goal, name }: { goal: string; name: string }) {
  return (
    <>
      {goal} — <span className="text-[#3B49DF]">{name}</span>
    </>
  );
}

function ExpandedGoal({
  item,
  guideHref,
  stepsLabel,
}: {
  item: GuidedOffering;
  guideHref: string;
  stepsLabel: string;
}) {
  return (
    <div
      id={`goal-panel-${item.id}`}
      className="relative overflow-hidden rounded-2xl border border-[#DCE3FF] bg-[#F3F5FF] px-5 py-5 shadow-[0_2px_12px_rgba(59,73,223,0.05)] sm:px-7 sm:py-6"
    >
      <span
        aria-hidden="true"
        className="absolute inset-y-0 left-0 w-1.5 bg-[#3B49DF]"
      />
      <div className="grid gap-6 lg:grid-cols-[minmax(250px,1.2fr)_minmax(0,2fr)_auto] lg:items-center">
        <div className="flex items-start gap-4">
          <span className="mt-0.5 shrink-0">
            <GoalIcon id={item.id} />
          </span>
          <div className="min-w-0">
            <h3 className="text-lg font-bold tracking-tight text-[#0F172A]">
              <button
                type="button"
                aria-expanded="true"
                aria-controls={`goal-panel-${item.id}`}
                className="text-left font-bold focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#3B49DF]"
              >
                <GoalTitle goal={item.goal} name={item.name} />
              </button>
            </h3>
            <p className="mt-1 text-sm leading-relaxed text-slate-600">
              {item.summary}
            </p>
          </div>
        </div>

        <div className="min-w-0 lg:border-l lg:border-indigo-200/80 lg:pl-6">
          <p className="sr-only">{stepsLabel}</p>
          <ol className="flex flex-col gap-4 sm:flex-row sm:items-start sm:gap-2">
            {item.steps.map((step, index) => (
              <li key={step.title} className="contents">
                <div className="flex min-w-0 flex-1 items-start gap-2.5">
                  <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full border border-[#3B49DF] text-xs font-semibold text-[#3B49DF]">
                    {index + 1}
                  </span>
                  <div className="min-w-0">
                    <div className="text-sm font-semibold text-[#0F172A]">
                      {step.title}
                    </div>
                    <p className="mt-0.5 text-xs leading-relaxed text-slate-500">
                      {step.caption}
                    </p>
                  </div>
                </div>
                {index < item.steps.length - 1 ? (
                  <span
                    aria-hidden="true"
                    className="hidden shrink-0 self-center text-base text-[#3B49DF]/70 sm:block"
                  >
                    ›
                  </span>
                ) : null}
              </li>
            ))}
          </ol>
        </div>

        <div className="lg:pl-2">
          <BoundaryLink
            href={guideHref}
            className="inline-flex items-center whitespace-nowrap text-sm font-semibold text-[#3B49DF] transition-colors hover:text-[#2835C3]"
          >
            {item.guideLabel} →
          </BoundaryLink>
        </div>
      </div>
    </div>
  );
}

export default function GuidedHomeSections() {
  const { language } = useLanguage();
  const locale: Language = language === "en" ? "en" : "zh";
  const t = GUIDED_CONTENT[locale];
  const [selectedId, setSelectedId] = useState<OfferingId>("xworkmate");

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

  const verifyLinkClass =
    "font-medium text-slate-700 transition-colors hover:text-[#3B49DF]";

  return (
    <div className="bg-white text-[#0F172A]">
      <Suspense fallback={null}>
        <IntentQuerySync onSelect={setSelectedId} />
      </Suspense>

      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify(faqJsonLd).replace(/</g, "\\u003c"),
        }}
      />

      {/* Hero + goal accordion */}
      <section id="finder">
        <div className="mx-auto max-w-6xl px-6 pb-8 pt-12 sm:pb-10 sm:pt-16 lg:px-8">
          <BoundaryLink
            href="/about"
            data-testid="hero-company-attribution"
            className="inline-flex items-center text-xs font-semibold uppercase tracking-[0.15em] text-[#3B49DF] transition-colors hover:text-[#2835C3]"
          >
            {COMPANY_LEGAL_NAME}
          </BoundaryLink>
          <h1 className="mt-3 text-3xl font-extrabold tracking-tight text-[#0F172A] sm:text-4xl lg:text-5xl">
            {t.hero.title}
          </h1>
          <p className="mt-4 max-w-3xl text-base text-slate-600 sm:text-lg">
            {t.hero.subtitle}
          </p>

          <h2 className="mt-10 text-2xl font-bold tracking-tight text-[#0F172A] sm:mt-12">
            {t.finder.title}
          </h2>
          <div className="mt-5 border-t border-slate-200/80">
            {t.items.map((item) => {
              const expanded = item.id === selectedId;
              const guideHref = `/products/${item.id}`;
              if (expanded) {
                return (
                  <div key={item.id} className="py-3">
                    <ExpandedGoal
                      item={item}
                      guideHref={guideHref}
                      stepsLabel={t.finder.stepsLabel}
                    />
                  </div>
                );
              }
              return (
                <div key={item.id} id={`goal-panel-${item.id}`}>
                  <button
                    type="button"
                    aria-expanded="false"
                    aria-controls={`goal-panel-${item.id}`}
                    onClick={() => setSelectedId(item.id)}
                    className="flex w-full items-center gap-4 border-b border-slate-200/80 px-5 py-4 text-left transition-colors hover:bg-[#F8FAFF] focus-visible:outline focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-[#3B49DF] sm:gap-5 sm:px-7 sm:py-5"
                  >
                    <span className="shrink-0">
                      <GoalIcon id={item.id} />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block text-base font-bold text-[#0F172A]">
                        <GoalTitle goal={item.goal} name={item.name} />
                      </span>
                      <span className="mt-0.5 block text-sm text-slate-600">
                        {item.short}
                      </span>
                    </span>
                    <span
                      aria-hidden="true"
                      className="shrink-0 text-xl text-[#3B49DF]"
                    >
                      →
                    </span>
                  </button>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* Open architecture */}
      <section id="architecture">
        <div className="mx-auto max-w-6xl px-6 py-12 sm:py-16 lg:px-8">
          <div className="grid gap-8 lg:grid-cols-12 lg:items-center">
            <div className="min-w-0 lg:col-span-4">
              <h2 className="text-3xl font-extrabold tracking-tight text-[#0F172A]">
                {t.arch.title}
              </h2>
              <p className="mt-3 max-w-sm text-sm leading-relaxed text-slate-600">
                {t.arch.desc}
              </p>
            </div>
            <ol className="grid min-w-0 grid-cols-2 gap-4 md:flex md:items-center md:gap-0 lg:col-span-8">
              {t.arch.layers.map((layer, index) => {
                const highlighted = layer.id === "platform";
                return (
                  <li key={layer.id} className="contents">
                    <div className="relative mx-auto aspect-[200/176] w-full max-w-[180px] md:w-40 md:max-w-none md:shrink-0">
                      <Hexagon highlighted={highlighted} />
                      <div className="absolute inset-0 flex flex-col items-center justify-center gap-1 px-8 text-center">
                        <LayerIcon id={layer.id} />
                        <div className="text-base font-bold text-[#0F172A]">
                          {layer.name}
                        </div>
                        <div className="text-xs leading-snug text-slate-600">
                          {layer.desc}
                        </div>
                      </div>
                    </div>
                    {index < t.arch.layers.length - 1 ? (
                      <span
                        aria-hidden="true"
                        className="hidden min-w-4 flex-1 border-t-2 border-dashed border-[#818CF8]/70 md:block"
                      />
                    ) : null}
                  </li>
                );
              })}
            </ol>
          </div>
        </div>
      </section>

      {/* Open-source products (always in SSR HTML) */}
      <section id="products" className="border-t border-slate-200/80">
        <div className="mx-auto max-w-6xl px-6 py-12 sm:py-16 lg:px-8">
          <h2 className="text-2xl font-bold tracking-tight text-[#0F172A]">
            {t.products.title}
          </h2>
          <p className="mt-2 max-w-2xl text-sm text-slate-600">
            {t.products.subtitle}
          </p>
          <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {t.items.map((item) => (
              <article
                key={item.id}
                className="flex flex-col rounded-2xl border border-slate-200/80 bg-white p-5 transition-colors hover:border-[#C7D2FE] hover:bg-[#FAFBFF]"
              >
                <div className="flex items-start justify-between gap-2">
                  <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#EEF2FF]">
                    <GoalIcon id={item.id} size={24} />
                  </span>
                  <span className="rounded-full border border-[#DCE3FF] bg-[#F3F5FF] px-2 py-0.5 text-xs font-medium text-[#3B49DF]">
                    {item.license}
                  </span>
                </div>
                <h3 className="mt-4 text-base font-bold tracking-tight text-[#0F172A]">
                  <BoundaryLink
                    href={`/products/${item.id}`}
                    className="transition-colors hover:text-[#3B49DF]"
                  >
                    {item.name}
                  </BoundaryLink>
                </h3>
                <p className="mt-0.5 text-xs text-slate-500">{item.role}</p>
                <p className="mt-3 text-sm leading-relaxed text-slate-600">
                  {item.summary}
                </p>
                <dl className="mt-4 space-y-2 text-xs">
                  <div>
                    <dt className="text-slate-500">{t.products.platformsKey}</dt>
                    <dd className="mt-0.5 font-medium text-slate-700">
                      {item.platforms}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-slate-500">{t.products.sourceKey}</dt>
                    <dd className="mt-0.5 break-all">
                      <a
                        href={`https://github.com/${item.repo}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="font-mono font-medium text-slate-700 transition-colors hover:text-[#3B49DF]"
                      >
                        github.com/{item.repo} ↗
                      </a>
                    </dd>
                  </div>
                </dl>
                <div className="mt-auto flex flex-wrap items-center gap-x-4 gap-y-2 pt-5 text-sm">
                  <BoundaryLink
                    href={`/products/${item.id}`}
                    className="font-semibold text-[#3B49DF] transition-colors hover:text-[#2835C3]"
                  >
                    {item.guideLabel} →
                  </BoundaryLink>
                  <BoundaryLink
                    href={`/download?product=${item.id}`}
                    className="font-medium text-slate-600 transition-colors hover:text-[#3B49DF]"
                  >
                    {item.downloadLabel}
                  </BoundaryLink>
                </div>
              </article>
            ))}
          </div>
        </div>
      </section>

      {/* Company & compliance verification strip */}
      <section aria-label={t.verify.label}>
        <div className="mx-auto max-w-6xl px-6 pb-12 lg:px-8">
          <div className="flex flex-wrap items-center gap-x-5 gap-y-2 rounded-xl border border-slate-200/80 bg-[#F8FAFF] px-5 py-3.5 text-sm">
            <BoundaryLink href="/about" className={verifyLinkClass}>
              {t.verify.company}
            </BoundaryLink>
            <a
              href="https://github.com/ai-workspace-lab"
              target="_blank"
              rel="noopener noreferrer"
              className={verifyLinkClass}
            >
              github.com/ai-workspace-lab
            </a>
            <a
              href="https://github.com/ai-workspace-xstream"
              target="_blank"
              rel="noopener noreferrer"
              className={verifyLinkClass}
            >
              github.com/ai-workspace-xstream
            </a>
            <BoundaryLink href="/prices" className={verifyLinkClass}>
              {t.verify.prices}
            </BoundaryLink>
            <BoundaryLink href="/download" className={verifyLinkClass}>
              {t.verify.download}
            </BoundaryLink>
            <BoundaryLink href="/ebooks" className={verifyLinkClass}>
              {t.verify.ebooks}
            </BoundaryLink>
            <BoundaryLink href="/contact" className={verifyLinkClass}>
              {t.verify.contact}
            </BoundaryLink>
          </div>
        </div>
      </section>

      {/* Hairline FAQ */}
      <section
        aria-labelledby="home-faq-title"
        className="border-t border-slate-200/80"
      >
        <div className="mx-auto max-w-6xl px-6 py-12 sm:py-16 lg:px-8">
          <h2
            id="home-faq-title"
            className="text-2xl font-bold tracking-tight text-[#0F172A]"
          >
            {t.faq.title}
          </h2>
          <div className="mt-6 max-w-3xl divide-y divide-slate-200/80 border-y border-slate-200/80">
            {t.faq.items.map((item, idx) => (
              <details key={item.q} className="group py-4" open={idx === 0}>
                <summary className="flex cursor-pointer list-none select-none items-center gap-2.5 text-sm font-semibold text-[#0F172A] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#3B49DF]">
                  <span
                    aria-hidden="true"
                    className="inline-block shrink-0 text-xs text-[#3B49DF] transition-transform group-open:rotate-90"
                  >
                    ▸
                  </span>
                  <span>{item.q}</span>
                </summary>
                <p className="mt-2.5 pl-5 text-sm leading-relaxed text-slate-600">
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
