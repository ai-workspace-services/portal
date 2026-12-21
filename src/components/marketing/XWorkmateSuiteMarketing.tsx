import Image from "next/image";
import BoundaryLink from "@/components/common/BoundaryLink";
import {
  AppWindow,
  ArrowRight,
  Bot,
  Boxes,
  CheckCircle2,
  Cloud,
  Code2,
  FolderArchive,
  GitBranch,
  Layers3,
  Plug,
  PlayCircle,
  ServerCog,
  ShieldCheck,
  Sparkles,
  TerminalSquare,
} from "lucide-react";

type SuiteProduct = {
  name: string;
  repo: string;
  href: string;
  role: string;
  description: string;
  icon: typeof AppWindow;
};

const suiteProducts: SuiteProduct[] = [
  {
    name: "xworkmate-app",
    repo: "shipyard-products/xworkmate-app",
    href: "https://github.com/shipyard-products/xworkmate-app",
    role: "桌面工作台",
    description:
      "承载任务线程、执行模式、工作区文件和产物预览，让用户在 macOS 客户端内完成 AI Agent 工作流。",
    icon: AppWindow,
  },
  {
    name: "xworkmate-bridge",
    repo: "shipyard-products/xworkmate-bridge",
    href: "https://github.com/shipyard-products/xworkmate-bridge",
    role: "网关与运行时连接",
    description:
      "连接你的桌面工作区与远程 OpenClaw 运行环境，让长任务可以继续跑、可恢复、可回到同一条线程。",
    icon: ServerCog,
  },
  {
    name: "openclaw-multi-session-plugins",
    repo: "shipyard-products/openclaw-multi-session-plugins",
    href: "https://github.com/shipyard-products/openclaw-multi-session-plugins",
    role: "多会话执行插件",
    description:
      "把 OpenClaw 扩展成可并行处理任务的执行环境，支撑多线程、归档任务和产物落盘。",
    icon: Plug,
  },
  {
    name: "xworkspace-core-skills",
    repo: "shipyard-products/xworkspace-core-skills",
    href: "https://github.com/shipyard-products/xworkspace-core-skills",
    role: "核心技能包",
    description:
      "沉淀常用写作、编程、图片、视频和工作区处理方式，让个人任务从聊天走向稳定产物。",
    icon: Boxes,
  },
];

const outcomes = [
  "把 App Store 产品页里的能力描述落到可感知的网站入口",
  "把桌面端、网关、插件、技能包讲成一个人的 AI 工作台",
  "突出任务不断线、文件有归档、产物能预览的日常使用价值",
];

const deliverySteps = [
  {
    title: "1. Desktop workspace",
    body: "用户从 XWorkmate App 发起任务，保留上下文、线程、归档和产物目录。",
    icon: TerminalSquare,
  },
  {
    title: "2. Bridge contract",
    body: "Bridge 负责身份、端点、版本和工作区转发，不把运行时状态散落到本地配置。",
    icon: Cloud,
  },
  {
    title: "3. OpenClaw sessions",
    body: "多会话插件把任务拆到可恢复的执行线程，支持代码、文档、图片和视频产物。",
    icon: GitBranch,
  },
  {
    title: "4. Workspace skills",
    body: "核心技能包把常见任务变成可复用工作方式，让写作、代码、图片和视频制作更稳定。",
    icon: ShieldCheck,
  },
];

export default function XWorkmateSuiteMarketing() {
  return (
    <main className="relative overflow-hidden bg-background text-text">
      <section className="mx-auto grid w-full max-w-7xl gap-8 px-4 pb-10 pt-6 sm:px-6 lg:grid-cols-[0.94fr_1.06fr] lg:px-8 lg:pb-14 lg:pt-10">
        <div className="flex flex-col justify-center">
          <div className="inline-flex w-fit items-center gap-2 rounded-[8px] border border-surface-border bg-white/88 px-3 py-1.5 text-xs font-semibold text-text-muted shadow-sm">
            <Sparkles className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
            XWorkmate Suite
          </div>
          <h1 className="mt-5 max-w-3xl text-5xl font-semibold leading-[0.98] tracking-normal text-slate-950 sm:text-6xl">
            XWorkmate 产品矩阵
          </h1>
          <p className="mt-5 max-w-2xl text-base leading-7 text-text-muted sm:text-lg">
            从桌面工作台到网关、插件与核心技能，把个人 AI
            助手变成能持续处理任务的工作区。
          </p>
          <div className="mt-7 flex flex-col gap-3 sm:flex-row">
            <BoundaryLink
              href="/download"
              className="tactile-button tactile-button-primary h-11 px-5"
            >
              下载客户端
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </BoundaryLink>
            <BoundaryLink
              href="https://github.com/shipyard-products/xworkmate-app"
              className="tactile-button tactile-button-soft h-11 px-5"
            >
              查看开源仓库
            </BoundaryLink>
          </div>
          <div className="mt-8 grid gap-3 sm:grid-cols-3">
            {outcomes.map((item) => (
              <div
                key={item}
                className="rounded-[8px] border border-surface-border bg-white/86 p-3 text-sm leading-5 text-text-muted shadow-sm"
              >
                <CheckCircle2
                  className="mb-2 h-4 w-4 text-primary"
                  aria-hidden="true"
                />
                {item}
              </div>
            ))}
          </div>
        </div>

        <div className="relative">
          <div className="overflow-hidden rounded-[16px] border border-surface-border bg-white shadow-[var(--shadow-lg)]">
            <Image
              src="/marketing/xworkmate-suite-hero.png"
              alt="XWorkmate 产品矩阵营销页面视觉稿"
              width={1536}
              height={864}
              priority
              className="h-full w-full object-cover"
            />
          </div>
        </div>
      </section>

      <section className="mx-auto w-full max-w-7xl px-4 pb-8 pt-16 sm:px-6 sm:pt-20 lg:px-8 lg:pt-24">
        <div className="mb-5 flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="text-xs font-semibold uppercase text-text-subtle">
              Product matrix
            </p>
            <h2 className="mt-2 text-2xl font-semibold tracking-normal text-slate-950">
              四个仓库，一个人的 AI 工作台
            </h2>
          </div>
          <p className="max-w-xl text-sm leading-6 text-text-muted">
            围绕持续任务线程、远程运行、多会话处理和文件产物管理，形成面向个人创作与开发的完整
            AI 工作流。
          </p>
        </div>

        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
          {suiteProducts.map(
            ({ name, repo, href, role, description, icon: Icon }) => (
              <article
                key={name}
                className="flex min-h-[270px] flex-col rounded-[8px] border border-surface-border bg-white/92 p-5 shadow-[var(--shadow-soft)]"
              >
                <div className="flex items-center justify-between gap-3">
                  <span className="rounded-[8px] border border-primary-border bg-primary-muted p-2 text-primary">
                    <Icon className="h-5 w-5" aria-hidden="true" />
                  </span>
                  <span className="rounded-[8px] bg-background-muted px-2.5 py-1 text-xs font-semibold text-text-muted">
                    {role}
                  </span>
                </div>
                <h3 className="mt-5 text-lg font-semibold tracking-normal text-slate-950">
                  {name}
                </h3>
                <p className="mt-3 flex-1 text-sm leading-6 text-text-muted">
                  {description}
                </p>
                <BoundaryLink
                  href={href}
                  className="mt-5 inline-flex items-center gap-2 text-sm font-semibold text-primary hover:text-primary-hover"
                >
                  {repo}
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </BoundaryLink>
              </article>
            ),
          )}
        </div>
      </section>

      <section className="mx-auto w-full max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
        <div className="grid gap-5 rounded-[16px] border border-surface-border bg-white/92 p-5 shadow-[var(--shadow-md)] lg:grid-cols-[1.05fr_0.95fr] lg:p-7">
          <div className="flex min-h-[320px] flex-col justify-between rounded-[12px] border border-surface-border bg-slate-950 p-5 text-white">
            <div className="flex items-center justify-between gap-3">
              <span className="inline-flex items-center gap-2 rounded-[8px] bg-white/10 px-3 py-1.5 text-xs font-semibold text-white/78">
                <PlayCircle className="h-4 w-4" aria-hidden="true" />
                Demo video
              </span>
              <span className="rounded-[8px] border border-white/10 px-2.5 py-1 text-xs text-white/56">
                Coming soon
              </span>
            </div>
            <div className="mx-auto flex h-20 w-20 items-center justify-center rounded-full border border-white/15 bg-white/10">
              <PlayCircle className="h-9 w-9" aria-hidden="true" />
            </div>
            <div>
              <h2 className="text-2xl font-semibold tracking-normal text-white">
                预留 Demo 视频展示空间
              </h2>
              <p className="mt-3 max-w-xl text-sm leading-6 text-white/68">
                后续可放置 XWorkmate 从发起任务、连接 Bridge、执行 OpenClaw
                多会话到产物归档的完整录屏，也可拆成短视频片段用于社媒传播。
              </p>
            </div>
          </div>

          <div className="flex flex-col justify-center">
            <p className="text-xs font-semibold uppercase text-text-subtle">
              What to show
            </p>
            <h2 className="mt-2 text-2xl font-semibold tracking-normal text-slate-950">
              视频内容围绕个人工作流，不做企业宣讲
            </h2>
            <div className="mt-5 grid gap-3">
              {[
                "一个任务线程持续推进：补充上下文、恢复执行、继续产出。",
                "产物面板展示文件、图片、视频和文档，而不是只停留在聊天气泡。",
                "本地桌面体验和远程运行环境自然衔接，长任务不用守在窗口前。",
              ].map((item) => (
                <div
                  key={item}
                  className="flex gap-3 rounded-[8px] border border-surface-border bg-background/80 p-3 text-sm leading-6 text-text-muted"
                >
                  <CheckCircle2
                    className="mt-0.5 h-4 w-4 shrink-0 text-primary"
                    aria-hidden="true"
                  />
                  {item}
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      <section className="mx-auto w-full max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
        <div className="rounded-[16px] border border-surface-border bg-white/92 p-5 shadow-[var(--shadow-md)] lg:p-7">
          <div className="grid gap-6 lg:grid-cols-[0.85fr_1.15fr]">
            <div>
              <div className="inline-flex items-center gap-2 rounded-[8px] border border-surface-border bg-background-muted px-3 py-1.5 text-xs font-semibold text-text-muted">
                <Layers3 className="h-4 w-4" aria-hidden="true" />
                Delivery architecture
              </div>
              <h2 className="mt-4 text-2xl font-semibold tracking-normal text-slate-950">
                从聊天窗口到个人工作区
              </h2>
              <p className="mt-3 text-sm leading-6 text-text-muted">
                产品矩阵形成清晰的个人使用闭环：客户端承载任务线程，Bridge
                连接运行环境，OpenClaw 插件处理多会话任务，Core Skills
                支持文件、图片、视频和代码产出。
              </p>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              {deliverySteps.map(({ title, body, icon: Icon }) => (
                <article
                  key={title}
                  className="rounded-[8px] border border-surface-border bg-background/80 p-4"
                >
                  <Icon className="h-5 w-5 text-primary" aria-hidden="true" />
                  <h3 className="mt-3 text-base font-semibold tracking-normal text-slate-950">
                    {title}
                  </h3>
                  <p className="mt-2 text-sm leading-6 text-text-muted">
                    {body}
                  </p>
                </article>
              ))}
            </div>
          </div>
        </div>
      </section>

      <section className="mx-auto w-full max-w-7xl px-4 pb-14 pt-8 sm:px-6 lg:px-8">
        <div className="grid gap-4 lg:grid-cols-[1fr_1fr_1fr]">
          <div className="rounded-[8px] border border-surface-border bg-white/92 p-5 shadow-sm">
            <Bot className="h-5 w-5 text-primary" aria-hidden="true" />
            <h2 className="mt-3 text-lg font-semibold tracking-normal text-slate-950">
              面向用户
            </h2>
            <p className="mt-2 text-sm leading-6 text-text-muted">
              持续任务线程、多执行模式、可恢复上下文和文件产物，让个人把 AI
              助手当成日常工作台使用。
            </p>
          </div>
          <div className="rounded-[8px] border border-surface-border bg-white/92 p-5 shadow-sm">
            <Code2 className="h-5 w-5 text-primary" aria-hidden="true" />
            <h2 className="mt-3 text-lg font-semibold tracking-normal text-slate-950">
              面向创作者与开发者
            </h2>
            <p className="mt-2 text-sm leading-6 text-text-muted">
              可以写代码、整理资料、制作图片视频，也可以把耗时任务放到远程运行环境继续处理。
            </p>
          </div>
          <div className="rounded-[8px] border border-surface-border bg-white/92 p-5 shadow-sm">
            <FolderArchive
              className="h-5 w-5 text-primary"
              aria-hidden="true"
            />
            <h2 className="mt-3 text-lg font-semibold tracking-normal text-slate-950">
              面向个人产物
            </h2>
            <p className="mt-2 text-sm leading-6 text-text-muted">
              任务归档、产物面板、文档和多媒体输出都能回看，减少只停留在聊天记录里的零散结果。
            </p>
          </div>
        </div>
      </section>
    </main>
  );
}
