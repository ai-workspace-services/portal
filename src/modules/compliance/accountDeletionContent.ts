import { COMPANY_SUPPORT_EMAIL } from "@/lib/company";
import type { SupportedLang } from "./links";

export type DeletionSection = {
  title: string;
  body?: string[];
  bullets?: string[];
};

export type AccountDeletionRequestCard = {
  title: string;
  badge: string;
  description: string;
  emailLabel: string;
  subjectLabel: string;
  stepsTitle: string;
  steps: string[];
  securityNote: string;
};

export type AccountDeletionCopy = {
  eyebrow: string;
  title: string;
  subtitle: string;
  updated: string;
  emailAddress: string;
  emailSubject: string;
  emailHref: string;
  primaryCta: { label: string; href: string };
  secondaryCta: { label: string; href: string };
  requestCard: AccountDeletionRequestCard;
  sections: DeletionSection[];
  contactTitle: string;
  contactBody: string;
};

const ACCOUNT_DELETION_EMAIL_SUBJECT = "Account Deletion Request";
const ACCOUNT_DELETION_MAILTO_HREF = `mailto:${COMPANY_SUPPORT_EMAIL}?subject=${encodeURIComponent(ACCOUNT_DELETION_EMAIL_SUBJECT)}`;

export const ACCOUNT_DELETION_COPY: Record<SupportedLang, AccountDeletionCopy> = {
  zh: {
    eyebrow: "账号与数据删除说明 · XWork Technologies LLC",
    title: "XConnect 账号与数据删除（Account & Data Deletion）",
    subtitle:
      "本公开页面由开发者 XWork Technologies LLC 提供，适用于 Google Play 上发布的 XConnect 以及共享同一账号体系的 XWorkmate 与 Console（xconnect.svc.plus / console.svc.plus / xworktech.com）。您无需登录账号，也无需重新安装应用，即可通过以下站外邮箱渠道申请永久删除账号及相关个人数据。",
    updated: "最后更新：2026年12月10日",
    emailAddress: COMPANY_SUPPORT_EMAIL,
    emailSubject: ACCOUNT_DELETION_EMAIL_SUBJECT,
    emailHref: ACCOUNT_DELETION_MAILTO_HREF,
    primaryCta: {
      label: "发送邮件申请删除账号",
      href: ACCOUNT_DELETION_MAILTO_HREF,
    },
    secondaryCta: { label: "查看隐私政策", href: "/privacy" },
    requestCard: {
      title: "站外邮箱受理入口（适用于所有 XConnect 用户）",
      badge: "无需登录 · 无需重装应用",
      description:
        "无论您是否仍保留应用或能否登录，均可通过电子邮件向我们提交永久删除账号申请。",
      emailLabel: "受理邮箱",
      subjectLabel: "建议邮件主题",
      stepsTitle: "申请与处理步骤",
      steps: [
        "请使用您注册账号时的邮箱，发送主题为「Account Deletion Request」的邮件至 support@xworktech.com（如您已无法使用原注册邮箱，请在邮件中注明原注册邮箱地址或账号标识，以便我们核验账号归属）。",
        "在邮件正文中说明您需要永久删除 XConnect / XWork Technologies LLC 账号及相关个人数据。",
        "我们完成账号归属核验后，将停用账号访问权限、对可清除的个人数据执行永久删除或不可逆匿名化处理，并在完成后通过邮件通知您。",
      ],
      securityNote:
        "安全提示：请勿在邮件中发送账号密码、MFA 动态码或任何邮箱验证码。",
    },
    sections: [
      {
        title: "1. 如何申请永久删除账号",
        body: [
          "您可以通过以下方式提交 XConnect 及关联工作区账号的永久删除申请：",
        ],
        bullets: [
          "站外邮件申请（适用于所有用户，无需登录或重装应用）：点击上方「发送邮件申请删除账号」或直接发送主题为「Account Deletion Request」的邮件至 support@xworktech.com。请勿在邮件中附带密码、MFA 动态码或任何验证码；核验账号归属后，团队将处理删除请求并邮件通知结果。",
          "应用内申请（受支持的 XConnect 客户端版本且服务端受理开关开启时可用）：打开 XConnect 应用，进入「连接器（Connectors）」标签页并登录账号，点击「删除账号（Delete account）」，按提示完成身份确认（输入当前密码，或为无密码账号获取一次性邮箱验证码；如已启用 MFA 需同时提供当前动态码）。提交受理后，账号访问会立即停用并安全退出本地登录状态，请求进入待处理（pending）队列由后端流程继续履行。",
          "关于网页用户中心：目前网页用户中心暂不提供自助永久删除账号功能；请使用上述站外邮箱入口或受支持客户端内的「连接器 → 删除账号」入口提交申请。",
        ],
      },
      {
        title: "2. 删除后将被清除或匿名化的数据",
        body: [
          "删除申请受理与履行完成后，以下与您身份关联的账号及同步数据将被吊销、永久删除或不可逆匿名化：",
        ],
        bullets: [
          "账号基础资料与认证凭据：邮箱地址、用户名、密码哈希、MFA 绑定信息及恢复码、活跃登录会话、OAuth 交换码及桥接访问凭据（请求受理后即吊销会话与访问凭据，履行完成后对符合条件的账号个人资料执行永久删除或不可逆匿名化）。",
          "个人同步设置、工作区元数据以及节点/代理授权凭据（处理时吊销对应授权并清理个人关联配置）。",
          "设备本地数据：保存在本机应用数据目录中的手动导入连接配置、本地连接状态与客户端日志，可通过在设备中清除应用数据或卸载 XConnect 应用随时移除；我们的服务器不收集或留存您的浏览历史、访问 URL 或 DNS 查询载荷。",
        ],
      },
      {
        title: "3. 依法或因合规需留存的数据及原因",
        body: [
          "为履行适用的税务申报、财务对账、支付争议处理、反欺诈及系统安全义务，以下最小化记录将按法定或合规律要求留存，且不会用于任何营销或业务推广：",
        ],
        bullets: [
          "账单、支付、订阅及财务对账记录（例如 Stripe 发票编号、交易金额、币种及账务流水条目），用于税务合规、审计核对及拒付/争议处理。",
          "最小化的安全风控、反滥用与账号生命周期审计记录（例如删除申请回执及状态变更审计日志），用于防欺诈、安全取证及合规留痕。",
          "付费订阅提醒：如果您当前仍有生效中的自动续费订阅，请在提交删除前通过原购买渠道（如 Stripe 账单入口、Google Play 或 Apple App Store）取消订阅，或通过支持邮箱确认订阅处置；提交账号删除不会自动发起未核实的退款。",
        ],
      },
    ],
    contactTitle: "支持与隐私联系",
    contactBody:
      "如对账号与数据删除有任何疑问，或需要联系开发商 XWork Technologies LLC 处理隐私请求，请发送邮件至：",
  },
  en: {
    eyebrow: "Account & Data Deletion · XWork Technologies LLC",
    title: "XConnect Account & Data Deletion",
    subtitle:
      "Provided by developer XWork Technologies LLC for XConnect on Google Play and shared accounts used across XWorkmate and Console (xconnect.svc.plus / console.svc.plus / xworktech.com). This public resource requires no sign-in and no app reinstallation to request permanent deletion of your account and associated personal data.",
    updated: "Last Updated: December 10, 2026",
    emailAddress: COMPANY_SUPPORT_EMAIL,
    emailSubject: ACCOUNT_DELETION_EMAIL_SUBJECT,
    emailHref: ACCOUNT_DELETION_MAILTO_HREF,
    primaryCta: {
      label: "Email to Request Account Deletion",
      href: ACCOUNT_DELETION_MAILTO_HREF,
    },
    secondaryCta: { label: "Read Privacy Policy", href: "/privacy" },
    requestCard: {
      title: "Out-of-App Email Request (Available to All XConnect Users)",
      badge: "No Sign-In · No App Reinstall Required",
      description:
        "All XConnect users can request permanent account and data deletion outside the app via email, even if you have uninstalled the app or cannot sign in.",
      emailLabel: "Support Email",
      subjectLabel: "Recommended Subject",
      stepsTitle: "How to Submit & What Happens Next",
      steps: [
        "Email support@xworktech.com from your registered email address with the subject \"Account Deletion Request\" (if you no longer have access to that mailbox, include your registered email address or account identifier so we can verify ownership).",
        "State that you are requesting permanent deletion of your XConnect / XWork Technologies LLC account and associated personal data.",
        "Once ownership is verified, our team disables account access, permanently deletes or irreversibly anonymizes eligible account data, and sends you a confirmation email when completed.",
      ],
      securityNote:
        "Security notice: Never include your password, MFA code, or verification codes in your email.",
    },
    sections: [
      {
        title: "1. How to Request Permanent Account Deletion",
        body: [
          "You can submit a permanent deletion request for your XConnect and shared XWork Technologies LLC account using either path below:",
        ],
        bullets: [
          "Out-of-App Email Request (Available to All Users — No Sign-In or App Reinstallation Required): Use the \"Email to Request Account Deletion\" button above or write to support@xworktech.com with the subject \"Account Deletion Request\". Never send passwords, MFA codes, or verification codes by email. After verifying account ownership, our team processes deletion and notifies you by email upon completion.",
          "In-App Request (Available in Supported XConnect Builds When Server Intake Is Enabled): Open XConnect, go to the Connectors tab while signed in, choose Delete account, and confirm your identity (current password, or a one-time email code for passwordless accounts, plus your MFA code if enabled). Accepting the request immediately disables account access and signs you out locally while placing the request in pending status for backend fulfillment.",
          "Web User Center Note: Permanent self-service account deletion is not currently offered in the web User Center. Please use the out-of-app email channel above or the Connectors → Delete account entry in a supported XConnect app build.",
        ],
      },
      {
        title: "2. Data Deleted or Anonymized",
        body: [
          "When your deletion request is accepted and fulfilled, the following personal and account-linked data is revoked, permanently deleted, or irreversibly anonymized:",
        ],
        bullets: [
          "Account profile and authentication records: email address, username, password hash, MFA bindings and recovery codes, active sessions, OAuth exchange codes, and bridge access credentials (sessions and credentials are revoked upon acceptance, and eligible personal profile data is permanently deleted or irreversibly anonymized upon fulfillment).",
          "Synced personal settings, workspace metadata, and node/proxy authorization credentials (revoked and cleared during fulfillment).",
          "Local device data: connection configurations, local status, and logs stored on your device can be removed at any time by clearing app data or uninstalling XConnect; our servers do not log or retain your browsing history, visited URLs, or DNS query payloads.",
        ],
      },
      {
        title: "3. Data Retained for Legal, Billing, and Security Compliance",
        body: [
          "To meet tax accounting, financial reconciliation, payment dispute, fraud-prevention, and security audit obligations, minimal records are retained strictly as required and are never used for marketing:",
        ],
        bullets: [
          "Billing, payment, subscription, and accounting reconciliation records (such as Stripe invoice identifiers, transaction amounts, currency, and billing ledger entries) retained for tax, accounting, and dispute resolution compliance.",
          "Minimal security, anti-abuse, and account lifecycle audit records (such as deletion request receipts and lifecycle transition logs) retained for fraud prevention, abuse defense, and audit compliance.",
          "Paid Subscriptions Note: If you have an active recurring subscription, cancel auto-renewal through your original purchase channel (such as Stripe billing portal, Google Play, or Apple App Store) or confirm subscription disposition with support; submitting an account deletion request does not automatically issue unverified refunds.",
        ],
      },
    ],
    contactTitle: "Support & Privacy Contact",
    contactBody:
      "If you have questions about account and data deletion or need assistance from XWork Technologies LLC, contact us at:",
  },
};
