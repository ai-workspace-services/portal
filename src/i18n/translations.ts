import { cloudHubCopy } from "@/lib/cloud-hub-copy";
type CountTemplate = {
  singular: string
  plural: string
}

type ReleaseChannelMeta = {
  name: string
  description: string
}

type ReleaseChannelLabels = {
  label: string
  summaryPrefix: string
  stable: ReleaseChannelMeta
  beta: ReleaseChannelMeta
  develop: ReleaseChannelMeta
  badges: {
    stable: string
    beta: string
    develop: string
  }
}

type DownloadTranslation = {
  home: {
    title: string
    description: string
    stats: {
      categories: string
      collections: string
      files: string
    }
  }
  browser: {
    categoriesTitle: string
    allButton: string
    allHeading: string
    allDescription: string
    collectionDescription: string
    itemCount: CountTemplate
    empty: string
  }
  cardGrid: {
    sortUpdated: string
    sortName: string
    searchPlaceholder: string
    updatedLabel: string
    itemsLabel: string
  }
  listing: {
    notFound: string
    headingDescription: string
    stats: {
      subdirectories: string
      files: string
      lastUpdated: string
    }
    collectionsTitle: string
    collectionsCount: CountTemplate
    empty: string
    infoTitle: string
    infoPath: string
    infoSource: string
    infoNotice: string
  }
  fileTable: {
    sortName: string
    sortUpdated: string
    sortSize: string
    filterPlaceholder: string
    headers: {
      name: string
      size: string
      updated: string
      actions: string
    }
  }
  copyButton: {
    tooltip: string
  }
  breadcrumbRoot: string
}

type SolutionOverride = {
  title?: string
  tagline?: string
  description?: string
  features?: string[]
  bodyHtml?: string
  primaryCtaLabel?: string
  secondaryCtaLabel?: string
  tertiaryCtaLabel?: string
}

type ContactPanelItemOverride = {
  title?: string
  description?: string
  bodyHtml?: string
  ctaLabel?: string
}

type ArticleOverride = {
  title?: string
  author?: string
  readingTime?: string
  excerpt?: string
  tags?: string[]
}

type SidebarOverride = {
  title?: string
  bodyHtml?: string
  ctaLabel?: string
  ctaHref?: string
  tags?: string[]
}

type MarketingHomeTranslation = {
  hero: {
    eyebrow?: string
    title?: string
    subtitle?: string
    highlights?: string[]
    bodyHtml?: string
    primaryCtaLabel?: string
    secondaryCtaLabel?: string
  }
  tabsLabel: string
  tabsAriaLabel: string
  productMatrix: {
    badge: string
    title: string
    description: string
    highlights: string[]
    topicsLabel: string
    capabilitiesLabel: string
  }
  heroFallback: {
    title: string
    description: string
  }
  articleFeed: {
    eyebrow: string
    title: string
    viewAll: string
    empty: string
    dateLocale: string
  }
  contactPanel: {
    buttonLabel: string
    expandLabel: string
    collapseLabel: string
    qrAltSuffix: string
    title?: string
    subtitle?: string
    items?: Record<string, ContactPanelItemOverride>
  }
  articleOverrides?: Record<string, ArticleOverride>
  sidebarOverrides?: Record<string, SidebarOverride>
  solutionOverrides?: Record<string, SolutionOverride>
}

type AuthHighlight = {
  title: string
  description: string
}

type AuthRegisterAlerts = {
  success: string
  passwordMismatch: string
  missingFields: string
  userExists: string
  usernameExists?: string
  invalidName?: string
  agreementRequired?: string
  invalidEmail: string
  weakPassword: string
  genericError: string
  verificationSent?: string
  verificationFailed?: string
  invalidCode?: string
  codeRequired?: string
  preSubmitHint?: string
  verificationReady?: string
  verificationResent?: string
  registrationComplete?: string
}

type AuthLoginAlerts = {
  registered: string
  missingCredentials: string
  invalidCredentials: string
  userNotFound?: string
  genericError: string
  oauthCancelled: string
  submit: string
  passwordRequired?: string
  mfa?: {
    missing: string
    invalid: string
    invalidFormat?: string
    setupRequired?: string
    challengeFailed?: string
  }
}

type AuthEmailVerificationAlerts = {
  missingEmail: string
  codeRequired: string
  verificationSent: string
  verificationResent?: string
  verificationFailed: string
  verificationReady?: string
  genericError: string
}

type AuthRegisterTranslation = {
  badge: string
  title: string
  subtitle: string
  highlights: AuthHighlight[]
  bottomNote: string
  uuidNote: string
  form: {
    title: string
    subtitle: string
    appSubtitle: string
    otpTitle: string
    otpSubtitle: string
    otpSentPrefix: string
    otpSentSuffix: string
    otpDigitLabel: string
    backToEdit: string
    nextStepSendCode: string
    emailAlreadyExists: string
    registrationUnavailable: string
    showPassword: string
    hidePassword: string
    name: string
    namePlaceholder: string
    email: string
    emailPlaceholder: string
    password: string
    passwordPlaceholder: string
    confirmPassword: string
    confirmPasswordPlaceholder: string
    agreement: string
    terms: string
    submit: string
    submitting?: string
    verifySubmit?: string
    verifying?: string
    completeSubmit?: string
    completing?: string
    verificationCodeLabel: string
    verificationCodeDescription?: string
    verificationCodeResend: string
    verificationCodeResending?: string
    resendAfter: string
    validation?: {
      initializing?: string
      submitting?: string
      verifying?: string
      completing?: string
      emailMissing?: string
      emailInvalid?: string
      passwordMissing?: string
      confirmPasswordMissing?: string
      passwordWeak?: string
      passwordMismatch?: string
      agreementRequired?: string
      codeIncomplete?: string
      passwordUnavailable?: string
    }
  }
  social: {
    title: string
    advancedOptions: string
    google: string
    github: string
    apple: string
    microsoft: string
    comingSoon: string
    appleGlobalNotice: string
    wechat: string
  }
  loginPrompt: {
    text: string
    link: string
  }
  alerts: AuthRegisterAlerts
}

type AuthLoginTranslation = {
  badge: string
  title: string
  subtitle: string
  highlights: AuthHighlight[]
  bottomNote: string
  form: {
    title: string
    subtitle: string
    email: string
    emailPlaceholder: string
    password: string
    passwordPlaceholder: string
    showPassword: string
    hidePassword: string
    remember: string
    submit: string
    submitting?: string
    mfa: {
      mode: string
      passwordOnly: string
      passwordAndTotp: string
      codeLabel: string
      codePlaceholder: string
    }
  }
  reactivation: {
    missingFields: string
    invalidCode: string
    archivedNotice: string
    prompt: string
    emailPlaceholder: string
    codePlaceholder: string
    submitting: string
    submit: string
  }
  forgotPassword: string
  social: {
    title: string
    advancedOptions: string
    google: string
    github: string
    apple: string
    microsoft: string
    comingSoon: string
    appleGlobalNotice: string
    wechat: string
  }
  registerPrompt: {
    text: string
    link: string
  }
  alerts: AuthLoginAlerts
}

type AuthEmailVerificationTranslation = {
  badge?: string
  title: string
  description: string
  emailFallback?: string
  form: {
    codeLabel: string
    codePlaceholder?: string
    helper?: string
    submit: string
    submitting?: string
  }
  resend: {
    label: string
    resending?: string
  }
  alerts: AuthEmailVerificationAlerts
  switchAction: {
    text: string
    link: string
  }
  footnote?: string
  bottomNote?: string
}

type AuthTranslation = {
  backHome: string
  brandConsole: string
  brandXConnect: string
  register: AuthRegisterTranslation
  login: AuthLoginTranslation
  emailVerification: AuthEmailVerificationTranslation
}

type UserCenterOverviewTranslation = {
  heading: string
  loading: string
  welcome: string
  guest: string
  uuidNote: string
  lockBanner: {
    title: string
    body: string
    action: string
    docs: string
    logout: string
  }
  cards: {
    proxyUuid: {
      label: string
      description: string
      copy: string
      copied: string
    }
    username: {
      label: string
      description: string
    }
    email: {
      label: string
      description: string
    }
    mfa: {
      label: string
      description: string
      action: string
    }
    vless: {
      label: string
      description: string
      linkLabel: string
      linkHelper: string
      copyLink: string
      copied: string
      downloadQr: string
      generating: string
      error: string
      missingProxyUuid: string
      warning: string
      macPath: string
      linuxPath: string
      qrAlt: string
    }
  }
}

type UserCenterMfaTranslation = {
  title: string
  subtitle: string
  pendingHint: string
  enabledHint: string
  summary: {
    description: string
    statusLabel: string
    manage: string
    bind: string
  }
  generate: string
  regenerate: string
  secretLabel: string
  issuerLabel: string
  accountLabel: string
  uriLabel: string
  manualHint: string
  codeLabel: string
  codePlaceholder: string
  verify: string
  verifying: string
  successTitle: string
  successBody: string
  guide: {
    step1Title: string
    step1Description: string
    step1Ios: string
    step1Android: string
    step2Title: string
    step2Description: string
    step3Title: string
    step3Description: string
  }
  status: {
    issuedAt: string
    confirmedAt: string
  }
  state: {
    enabled: string
    pending: string
    disabled: string
  }
  qrLabel: string
  lockedMessage: string
  steps: {
    intro: string
    provision: string
    verify: string
  }
  actions: {
    help: string
    description: string
    logout: string
    docs: string
    docsUrl: string
    setup: string
  }
  modal: {
    title: string
    setupTitle: string
    setupDescription: string
    close: string
  }
  disable: {
    title: string
    description: string
    codeLabel: string
    codePlaceholder: string
    action: string
    confirming: string
  }
  errors: {
    provisioningFailed: string
    verificationFailed: string
    missingCode: string
    invalidCode: string
    locked: string
    sessionExpired: string
    network: string
    disableFailed: string
  }
  error: string
}

type UserCenterAccountTranslation = {
  breadcrumbs: {
    dashboard: string
    account: string
  }
  serviceReadiness: {
    loading: string
    error: string
    readyTitle: string
    readyBody: string
    eyebrow: string
    title: string
    description: string
    refresh: string
    currentStep: string
    complete: string
    continue: string
    newPasswordLabel: string
    newPasswordPlaceholder: string
    saving: string
    setPassword: string
    passwordTooShort: string
  }
  subscription: {
    title: string
    description: string
    manageBilling: string
    openingBilling: string
    portalError: string
    cancelError: string
    cancelRequestError: string
    usage: string
    usageDescription: string
    source: string
    monthlyQuota: string
    used: string
    periodReset: string
    balanceQuota: string
    remainingQuota: string
    package: string
    rules: string
    policySync: string
    syncDelay: string
    eligibleGroups: string
    status: string
    arrears: string
    normal: string
    recentLedger: string
    recentLedgerDescription: string
    overviewTab: string
    detailTab: string
    last1Hour: string
    last24Hours: string
    monthToDate: string
    loading: string
    empty: string
    subscriptionRecords: string
    paymentMethod: string
    plan: string
    externalId: string
    created: string
    updated: string
    starts: string
    expires: string
    cancelled: string
    note: string
    historical: string
    cancelledAction: string
    processing: string
    stop: string
  }
}

type UserCenterTranslation = {
  sections: {
    workspace: string
    productivity: string
    infra: string
    management: string
    preferences: string
    admin: string
  }
  items: {
    dashboard: string
    agents: string
    gateway: string
    apis: string
    accounts: string
    subscription: string
    ldp: string
    appearance: string
    deployments: string
    resources: string
    apiKeys: string
    logs: string
    settings: string
    globalMesh?: string
    productsGlobalMesh?: string
    "global-mesh"?: string
    "products-global-mesh"?: string
    ops?: string
    "ops-accounts"?: string
    "ops-billing-plans"?: string
    "ops-billing-ledger"?: string
    "ops-audit"?: string
    "ops-system"?: string
    "ops-ai-bot-policy"?: string
    "ops-traffic-dispatch"?: string
    "ops-tracing"?: string
  }
  overview: UserCenterOverviewTranslation
  mfa: UserCenterMfaTranslation
  account: UserCenterAccountTranslation
}

type AboutTranslation = {
  title: string
  subtitle: string
  disclaimer: string
  acknowledgmentsTitle: string
  acknowledgments: string
  sections: {
    title: string
    content?: string
    items?: { label: string; description: string; url: string }[]
    links?: { label: string; url: string }[]
  }[]
  opensource: string
}

export type Translation = {
  hero: {
    title: string
    description: string
    start: string
    learn: string
  }
  featuresTitle: string
  featuresSubtitle: string
  openSourceTitle: string
  downloadTitle: string
  downloadSubtitle: string
  footerLinks: [string, string, string]
  nav: {
    openSource: {
      title: string
      features: string
      projects: string
      download: string
    }
    services: {
      title: string
      artifact: string
      cloudIac: string
      insight: string
      docs: string
    }
    account: {
      title: string
      register: string
      login: string
      welcome: string
      logout: string
      userCenter: string
      management: string
    }
    releaseChannels: ReleaseChannelLabels
  }
  login: {
    title: string
    description: string
    usernameLabel: string
    passwordLabel: string
    submit: string
    success: string
    goToPanel: string
    redirecting: string
    goHome: string
    missingUsername: string
    missingPassword: string
    missingTotp?: string
    invalidCredentials: string
    userNotFound: string
    genericError: string
    // Rendered when the account service reports a code this screen does not
    // recognise. It carries the code so a report names the real failure
    // instead of the catch-all copy.
    genericErrorWithCode: string
    emailNotVerified: string
    accountSuspended: string
    sandboxNoLogin: string
    passwordRequired: string
    mfaSetupRequired: string
    serviceUnavailable?: string
    disclaimer: string
  }
  termsTitle: string
  termsPoints: string[]
  contactTitle: string
  contactDescription?: string
  contactEmailLabel?: string
  contactEmail?: string
  download: DownloadTranslation
  auth: AuthTranslation
  userCenter: UserCenterTranslation
  marketing: {
    home: MarketingHomeTranslation & {
      heroCards: {
        title: string
        description: string
        guide?: {
          title: string
          steps: {
            text: string
            link?: { url: string; label: string }
            code?: string // For VLESS link/QR or command
            image?: string // For QR code placeholder if needed
          }[]
          dismiss: string
        }
      }[]
      nextSteps: {
        title: string
        badge: string
        learnMore: string
        items: { title: string; status: string }[]
      }
      stats: { value: string; label: string }[]
      statsLabels: {
        registeredUsers: string
        dailyVisits: string
        weeklyVisits: string
        monthlyVisits: string
      }
      shortcuts: {
        title: string
        subtitle: string
        buttons: { start: string; docs: string; guides: string }
        items: { title: string; description: string }[]
      }
      trustedBy: string
      heroButtons: {
        create: string
        playground: string
        tutorials: string
      }
      signedIn: string
      hero: {
        eyebrow: string
      }
    }
  }
  about: AboutTranslation
  askAI: {
    title: string
    subtitle: string
    placeholder: string
    ask: string
  }
  chat: string
  homepage: string
}

export const translations: Record<'en' | 'zh', Translation> = {
  en: {
    hero: {
      title: 'XWork Tech',
      description: 'Unified tools for building and managing your cloud native stack.',
      start: 'Get Started',
      learn: 'Learn More',
    },
    featuresTitle: 'Features',
    featuresSubtitle: 'Everything you need to build, ship and run applications',
    openSourceTitle: 'Open Source Projects',
    downloadTitle: 'Download',
    downloadSubtitle: 'Select your platform',
    footerLinks: ['Privacy Policy', 'Terms of Service', 'Contact Us'],
    nav: {
      openSource: {
        title: 'Open Source',
        features: 'Features',
        projects: 'Projects',
        download: 'Download',
      },
      services: {
        title: 'Services',
        artifact: 'Artifact / Mirror',
        cloudIac: 'Cloud IaC Catalog',
        insight: 'Insight Workbench',
        docs: 'Docs / Solutions',
      },
      account: {
        title: 'Account',
        register: 'Register',
        login: 'Login',
        welcome: 'Welcome, {username}',
        logout: 'Sign out',
        userCenter: 'User Center',
        management: 'Management Console',
      },
      releaseChannels: {
        label: 'Preview',
        summaryPrefix: 'Mode',
        stable: {
          name: 'Stable',
          description: 'Reliable production-ready experience.',
        },
        beta: {
          name: 'Beta',
          description: 'Early access to upcoming features for evaluation.',
        },
        develop: {
          name: 'Develop',
          description: 'Latest experimental changes and prototypes.',
        },
        badges: {
          stable: 'Stable',
          beta: 'Beta',
          develop: 'Dev',
        },
      },
    },
    login: {
      title: 'Account Login',
      description: 'Sign in to personalize your XWork Tech experience.',
      usernameLabel: 'Username',
      passwordLabel: 'Password',
      submit: 'Sign in',
      success: 'Welcome back, {username}! 🎉',
      goToPanel: 'Enter User Center',
      redirecting: 'Redirecting to user center...',
      goHome: 'Return to homepage',
      missingUsername: 'Please enter a username to continue.',
      missingPassword: 'Please enter your password or switch to email + authenticator mode.',
      missingTotp: 'Enter the verification code from your authenticator app.',
      invalidCredentials: 'Incorrect username or password. Please try again.',
      userNotFound: 'We could not find an account with that username.',
      genericError: 'We could not sign you in. Please try again later.',
      genericErrorWithCode: 'We could not sign you in ({code}). Please try again later.',
      emailNotVerified: 'Verify your email address before signing in. Check your inbox for the verification link.',
      accountSuspended: 'This account is suspended. Contact support to restore access.',
      sandboxNoLogin: 'The sandbox account cannot sign in directly.',
      passwordRequired: 'This username requires a password. Please enter it to continue.',
      mfaSetupRequired: 'Finish setting up two-factor authentication before signing in.',
      serviceUnavailable: 'The account service is temporarily unavailable. Please try again shortly.',
      disclaimer: 'Your session stays on this device only and is used solely to keep the console signed in while you browse.',
    },
    termsTitle: 'Terms of Service',
    termsPoints: [
      'A free, open-source version for self-hosting on Windows, Linux, and macOS',
      'Affordable 1-on-1 consulting for technical setup',
      'A premium plan with cloud sync, mobile support, and device linking',
      'A future SaaS version for users who want one-click deployment with no setup required',
    ],
    contactTitle: 'Contact Us',
    contactDescription:
      'Share your feedback or feature ideas and we will respond as soon as possible. For technical help, reach us via email.',
    contactEmailLabel: 'Technical support email',
    contactEmail: 'support@xworktech.com',
    download: {
      home: {
        title: 'Download Center',
        description: 'Browse offline packages, releases, and other curated resources hosted on dl.svc.plus.',
        stats: {
          categories: 'Top-level categories',
          collections: 'Resource collections',
          files: 'Files tracked',
        },
      },
      browser: {
        categoriesTitle: 'Categories',
        allButton: 'All resources',
        allHeading: 'All downloads',
        allDescription: 'Browse the complete catalog of offline packages, releases, and artifacts.',
        collectionDescription: 'Showing resources from the {{collection}} collection.',
        itemCount: {
          singular: '{{count}} item',
          plural: '{{count}} items',
        },
        empty: 'No downloadable resources found for this category yet.',
      },
      cardGrid: {
        sortUpdated: 'Sort by Updated',
        sortName: 'Sort by Name',
        searchPlaceholder: 'Search',
        updatedLabel: 'Updated:',
        itemsLabel: 'Items:',
      },
      listing: {
        notFound: 'Directory not found.',
        headingDescription: 'Explore downloads and artifacts available under the {{directory}} directory.',
        stats: {
          subdirectories: 'Subdirectories',
          files: 'Files',
          lastUpdated: 'Last updated',
        },
        collectionsTitle: 'Collections',
        collectionsCount: {
          singular: '{{count}} entry',
          plural: '{{count}} entries',
        },
        empty: 'This directory does not contain downloadable artifacts yet.',
        infoTitle: 'Directory info',
        infoPath: 'Path',
        infoSource: 'Source',
        infoNotice: 'Data sourced from dl.svc.plus.',
      },
      fileTable: {
        sortName: 'Name',
        sortUpdated: 'Updated',
        sortSize: 'Size',
        filterPlaceholder: 'Filter ext (.tar.gz)',
        headers: {
          name: 'Name',
          size: 'Size',
          updated: 'Updated',
          actions: 'Actions',
        },
      },
      copyButton: {
        tooltip: 'Copy link',
      },
      breadcrumbRoot: 'Download',
    },
    chat: 'AI Assistant',
    homepage: 'Homepage',
    auth: {
      backHome: '← Home',
      brandConsole: 'Svc.Plus',
      brandXConnect: 'XConnect',
      register: {
        badge: 'Create account',
        title: 'Join XWork Tech',

        subtitle: 'We’ll email a verification code so you can confirm your address before accessing the workspace.',

        highlights: [
          {
            title: 'Explore open source solutions',
            description: 'Deploy databases, monitoring, CI/CD, and observability stacks in one click—no more juggling installs.',
          },
          {
            title: 'Experience AI copilots online',
            description: 'Let AI troubleshoot issues, automate ops, generate scripts, and surface optimizations—like gaining a reliable teammate.',
          },
        ],
        bottomNote: 'Sync your subscription across all devices with one email account',
        uuidNote:
          'Every account receives a globally unique UUID. After registration, sign in to the user center to view and copy it for future integrations.',
        form: {
          title: 'Create account',
          subtitle: 'Register with email to sync across all 5 platforms',
          appSubtitle: 'Register with email, then return to the XConnect app',
          otpTitle: 'Verify email',
          otpSubtitle: 'Enter the 6-digit code sent to your inbox',
          otpSentPrefix: 'A 6-digit code has been sent to',
          otpSentSuffix: '(valid for 10 minutes).',
          otpDigitLabel: 'Digit {{index}}',
          backToEdit: '← Edit details',
          nextStepSendCode: 'Send verification code',
          emailAlreadyExists: 'This email is already registered. Sign in or reset your password.',
          registrationUnavailable: 'Registration is unavailable. Please try again later.',
          showPassword: 'Show password',
          hidePassword: 'Hide password',
          name: 'Username',
          namePlaceholder: 'Username (4–16 chars, starts with a letter)',
          email: 'Work email',
          emailPlaceholder: 'Email address',
          password: 'Password',
          passwordPlaceholder: 'Password (min. 8 characters)',
          confirmPassword: 'Confirm password',
          confirmPasswordPlaceholder: 'Confirm password',
          agreement: 'I agree to the',
          terms: 'Terms & Privacy Policy',
          submit: 'Create account',
          submitting: 'Creating account…',
          verifySubmit: 'Verify & complete',
          verifying: 'Verifying…',
          completeSubmit: 'Complete sign up',
          completing: 'Finishing up…',
          verificationCodeLabel: 'Email verification code',
          verificationCodeDescription: 'Enter the 6-digit code sent to your email. It expires in 10 minutes.',
          verificationCodeResend: 'Resend code',
          verificationCodeResending: 'Resending…',
          resendAfter: 'Resend in {{seconds}}s',
          validation: {
            initializing: 'Loading the registration form…',
            submitting: 'Submitting your registration…',
            verifying: 'Verifying the code you entered…',
            completing: 'Finalizing your registration…',
            emailMissing: 'Enter your work email to continue.',
            emailInvalid: 'The email format looks incorrect.',
            passwordMissing: 'Enter and confirm your password to continue.',
            confirmPasswordMissing: 'Re-enter your password in the confirmation field.',
            passwordWeak: 'Use at least 8 characters that include both letters and numbers.',
            passwordMismatch: 'The two password entries must match exactly.',
            agreementRequired: 'You must accept the terms to continue.',
            codeIncomplete: 'Enter the complete 6-digit verification code sent to your email.',
            passwordUnavailable: 'Your password is missing. Restart the registration flow.',
          },
        },
        social: {
          title: 'OR',
          advancedOptions: 'Advanced options',
          google: 'Sign up with Google',
          github: 'Sign up with GitHub',
          apple: 'Sign up with Apple (Global)',
          microsoft: 'Sign up with Microsoft',
          comingSoon: 'Coming soon',
          appleGlobalNotice:
            'Third-party sign-in is for quick access; email binding is required before enrollment or billing. Sign in with Apple supports non-Mainland China (Global) Apple Accounts only.',
          wechat: 'Continue with WeChat',
        },
        loginPrompt: {
          text: 'Already have an account?',
          link: 'Sign in',
        },
        alerts: {
          success: 'Account created successfully. Please sign in.',
          passwordMismatch: 'Passwords do not match.',
          missingFields: 'Please complete all required fields.',
          userExists: 'An account with this email already exists.',
          usernameExists: 'This username is already taken. Please choose another.',
          invalidName: 'Enter a valid name.',
          agreementRequired: 'You must accept the terms to continue.',
          invalidEmail: 'Enter a valid email address.',
          weakPassword: 'Your password must be at least 8 characters long.',
          genericError: 'We could not complete your registration. Please try again.',
          verificationSent:
            'A verification code has been sent to your email. Enter the 6-digit code within 10 minutes. If you do not receive it, click the resend button.',
          verificationFailed: 'Verification failed. Request a new code and try again.',
          invalidCode: 'Enter the 6-digit verification code sent to your email.',
          codeRequired: 'Enter the 6-digit verification code to continue.',
          preSubmitHint:
            'A verification code has been sent to your email. Enter the 6-digit code within 10 minutes. If you do not receive it, click the resend button.',
          verificationReady: 'Code verified. Click “Complete registration” to sign in automatically.',
          verificationResent: 'A new verification code has been sent to your email.',
          registrationComplete: 'Registration complete! Redirecting to your dashboard.',
        },
      },
      login: {
        badge: 'Secure login',
        title: 'Welcome back',
        subtitle: 'Access your projects and account settings from a single console.',
        highlights: [
          {
            title: 'Personalized dashboard',
            description: 'Resume your work with saved queries and deployment history.',
          },
          {
            title: 'Team spaces',
            description: 'Switch between organizations and environments with one click.',
          },
          {
            title: 'Adaptive security',
            description: 'Multi-factor prompts and IP policies keep threats away.',
          },
        ],
        bottomNote: 'Sync your subscription across all devices with one email account',
        form: {
          title: 'Sign in',
          subtitle: 'Sign in with email to sync workspaces and subscriptions',
          email: 'Email or username',
          emailPlaceholder: 'Email or username',
          password: 'Password',
          passwordPlaceholder: 'Password',
          showPassword: 'Show password',
          hidePassword: 'Hide password',
          remember: 'Remember me',
          submit: 'Sign in',
          mfa: {
            mode: 'Authentication method',
            passwordOnly: 'Password only',
            passwordAndTotp: 'Password + authenticator code',
            codeLabel: 'Authenticator code',
            codePlaceholder: '6-digit code from your authenticator',
          },
        },
        reactivation: {
          missingFields: 'Enter your email and 6-digit activation code',
          invalidCode: 'The activation code is invalid or expired',
          archivedNotice: 'Your account was archived after prolonged inactivity. Check your email for an activation code.',
          prompt: 'Enter the code from the activation email to restore your account.',
          emailPlaceholder: 'Email',
          codePlaceholder: '6-digit activation code',
          submitting: 'Activating…',
          submit: 'Activate and restore account',
        },
        forgotPassword: 'Forgot password?',
        social: {
          title: 'OR',
          advancedOptions: 'Advanced options',
          google: 'Sign in with Google',
          github: 'Sign in with GitHub',
          apple: 'Sign in with Apple (Global)',
          microsoft: 'Sign in with Microsoft',
          comingSoon: 'Coming soon',
          appleGlobalNotice:
            'Third-party sign-in is for quick access; email binding is required before enrollment or billing. Sign in with Apple supports non-Mainland China (Global) Apple Accounts only.',
          wechat: 'Continue with WeChat',
        },
        registerPrompt: {
          text: 'New here?',
          link: 'Create account',
        },
        alerts: {
          submit: 'Sign in',
          registered: 'Registration complete. Sign in to continue.',
          missingCredentials: 'Enter your username or email and the authenticator code to continue.',
          invalidCredentials: 'Incorrect username or password. Please try again.',
          userNotFound: 'We could not find an account with that username.',
          genericError: 'We could not sign you in. Please try again later.',
          oauthCancelled: 'Sign-in was cancelled. Please try again.',
          passwordRequired: 'Enter your password when signing in with a username.',
          mfa: {
            missing: 'Enter the verification code from your authenticator app.',
            invalid: 'The verification code is not valid. Try again.',
            invalidFormat: 'Enter the 6-digit code from your authenticator app.',
            setupRequired: 'Multi-factor authentication must be completed before accessing the console.',
            challengeFailed: 'We could not prepare the multi-factor challenge. Try again later.',
          },
        },
      },
      emailVerification: {
        badge: 'Verify email',
        title: 'Check your inbox',
        description: 'Enter the 6-digit verification code we sent to {{email}}.',
        emailFallback: 'your email address',
        form: {
          codeLabel: 'Verification code',
          codePlaceholder: '123456',
          helper: 'The code expires in 10 minutes.',
          submit: 'Continue',
          submitting: 'Verifying…',
        },
        resend: {
          label: 'Resend email',
          resending: 'Resending…',
        },
        alerts: {
          missingEmail: 'Return to the sign-up form and enter your email address again.',
          codeRequired: 'Enter the 6-digit verification code to continue.',
          verificationSent: 'We emailed a 6-digit code to your address.',
          verificationResent: 'A new verification code has been sent. Check your inbox.',
          verificationFailed: 'The verification code was invalid or expired. Try again.',
          verificationReady: 'Email verified. Redirecting to sign in…',
          genericError: 'We could not verify your email. Please try again.',
        },
        switchAction: {
          text: 'Already verified?',
          link: 'Sign in',
        },
        footnote: 'Didn’t receive the email? Check your spam folder or contact support@svc.plus.',
        bottomNote: 'Need to start over? Return to the registration form to request a new code.',
      },
    },
    userCenter: {
      sections: {
        workspace: 'Workspace',
        productivity: 'Productivity Tools',
        infra: 'Infrastructure',
        management: 'Accounts & Access',
        preferences: 'Preferences',
        admin: 'Admin & Operations',
      },
      items: {
        dashboard: 'Overview',
        agents: 'Agent Groups',
        gateway: 'Gateway Groups',
        apis: 'APIs',
        accounts: 'Accounts',
        subscription: 'Subscription',
        ldp: 'LDP',
        appearance: 'Appearance',
        deployments: 'Deployments',
        resources: 'Resources',
        apiKeys: 'API Keys',
        logs: 'Observability',
        settings: 'Settings',
        globalMesh: cloudHubCopy.en.navTopology,
        productsGlobalMesh: cloudHubCopy.en.navProduct,
        'global-mesh': cloudHubCopy.en.navTopology,
        'products-global-mesh': cloudHubCopy.en.navProduct,
        ops: 'Operations Workbench',
        'ops-accounts': 'Account Triage',
        'ops-billing-plans': 'Plans & Subscriptions',
        'ops-billing-ledger': 'Billing & Ledger',
        'ops-audit': 'Audit Logs',
        'ops-system': 'System Management',
        'ops-ai-bot-policy': 'AI Bot & SEO/GEO Policy',
        'ops-traffic-dispatch': 'Traffic Dispatch',
        'ops-tracing': 'Trace Debugging',
      },
      overview: {
        heading: 'User Center',
        loading: 'Loading your personalized space…',
        welcome: 'Welcome back, {name}.',
        guest: 'Sign in to unlock your user center.',
        uuidNote: 'Your proxy UUID identifies this account on access nodes and can be rotated independently.',
        lockBanner: {
          title: 'Finish MFA setup',
          body: 'Complete multi-factor authentication to unlock every panel section.',
          action: 'Set up MFA',
          docs: 'View setup guide',
          logout: 'Sign out',
        },
        cards: {
          proxyUuid: {
            label: 'Proxy UUID',
            description: 'This credential is used to access proxy nodes and can be rotated independently from your account identity.',
            copy: 'Copy',
            copied: 'Copied',
          },
          username: {
            label: 'Username',
            description: 'System-facing credential for automation and teammates.',
          },
          email: {
            label: 'Email',
            description: 'Receive notifications and maintain a trusted identity chain.',
          },
          mfa: {
            label: 'Multi-factor authentication',
            description: 'Secure the console by pairing an authenticator app.',
            action: 'Manage MFA',
          },
          vless: {
            label: 'VLESS QR code',
            description: 'Scan to import the accelerator configuration instantly.',
            linkLabel: 'VLESS URI',
            linkHelper: 'Click "Copy link" to copy your private VLESS URI.',
            copyLink: 'Copy link',
            copied: 'Link copied',
            downloadQr: 'Download QR',
            generating: 'Generating QR code…',
            error: 'We could not generate the QR code. Try again later.',
            missingProxyUuid: 'We could not locate your proxy UUID. Refresh the page or sign in again.',
            warning: 'Your proxy UUID is the credential required to access this node. Keep it private and do not share it.',
            macPath: '/opt/homebrew/etc/config.json',
            linuxPath: '/usr/local/etc/config.json',
            qrAlt: 'VLESS connection QR code',
          },
        },
      },
      mfa: {
        title: 'Multi-factor authentication',
        subtitle: 'Bind Google Authenticator to finish securing your account.',
        pendingHint: 'Complete this step to unlock the user center and other console features.',
        enabledHint: 'Authenticator codes are now required for every sign-in.',
        summary: {
          description: 'View your authenticator status and manage binding without leaving the dashboard.',
          statusLabel: 'Current status',
          manage: 'Manage binding',
          bind: 'Bind now',
        },
        generate: 'Generate setup key',
        regenerate: 'Regenerate key',
        secretLabel: 'Secret key',
        issuerLabel: 'Issuer',
        accountLabel: 'Account label',
        uriLabel: 'Authenticator link',
        manualHint: 'Scan the link with Google Authenticator or enter the key manually.',
        codeLabel: 'Verification code',
        codePlaceholder: 'Enter the 6-digit code',
        verify: 'Verify and enable',
        verifying: 'Verifying…',
        successTitle: 'Authenticator connected',
        successBody: 'Your account now requires an authenticator code at sign-in.',
        guide: {
          step1Title: '1. Install an authenticator app',
          step1Description:
            'Download Alibaba Cloud Authenticator or Google Authenticator on your phone to get started.',
          step1Ios:
            'iOS: Search for “Google Authenticator” or “Alibaba Cloud Authenticator” in the App Store and install it.',
          step1Android:
            'Android: Search for “Google Authenticator” or “Alibaba Cloud Authenticator” in Google Play and install it.',
          step2Title: '2. Scan the QR code to bind Google Authenticator',
          step2Description:
            'Open the authenticator app and scan this QR code. Unable to scan? Enter the secret key manually.',
          step3Title: '3. Enter the verification code to finish',
          step3Description: 'Enter the 6-digit code generated by the authenticator app to complete binding.',
        },
        status: {
          issuedAt: 'Key generated at',
          confirmedAt: 'Enabled at',
        },
        state: {
          enabled: 'Enabled',
          pending: 'Pending setup',
          disabled: 'Not enabled',
        },
        qrLabel: 'Authenticator QR code',
        lockedMessage: 'Finish the binding flow before exploring other sections.',
        steps: {
          intro: 'Complete these two steps to secure your account:',
          provision: '1. Generate a secret and scan the QR code with Google Authenticator.',
          verify: '2. Enter the 6-digit verification code to enable MFA.',
        },
        actions: {
          help: 'Need help staying secure?',
          description: 'If you run into issues, sign out or review the setup documentation.',
          logout: 'Sign out',
          docs: 'View setup guide',
          docsUrl: '/docs/account-service-configuration/latest',
          setup: 'Resume setup',
        },
        modal: {
          title: 'Manage multi-factor authentication',
          setupTitle: 'Complete multi-factor authentication',
          setupDescription: 'This security step protects operations, account actions, and billing changes.',
          close: 'Close window',
        },
        disable: {
          title: 'Unbind authenticator',
          description: 'Removing MFA will disable extra verification until you bind an authenticator again.',
          codeLabel: 'Current authenticator code',
          codePlaceholder: 'Enter the 6-digit code',
          action: 'Unbind MFA',
          confirming: 'Unbinding…',
        },
        errors: {
          provisioningFailed: 'We could not generate a new secret. Please try again.',
          verificationFailed: 'The verification failed. Enter a fresh authenticator code.',
          missingCode: 'Enter the 6-digit code from your authenticator.',
          invalidCode: 'The code did not match. Try again with a new one.',
          locked: 'Too many invalid attempts. Wait for the cooldown before retrying.',
          sessionExpired: 'Your authentication session has expired. Sign in again to continue.',
          network: 'The account service is not reachable right now. Try again in a moment.',
          disableFailed: 'We could not reset MFA. Please try again later.',
        },
        error: 'We could not complete the request. Please try again.',
      },
      account: {
        breadcrumbs: { dashboard: 'Dashboard', account: 'Account' },
        serviceReadiness: {
          loading: 'Loading account readiness…',
          error: 'We could not load your account readiness. Please try again.',
          readyTitle: 'Advanced services unlocked',
          readyBody: 'Your account meets the email, password, and MFA requirements.',
          eyebrow: 'Advanced services',
          title: 'Finish account security setup',
          description: 'Dedicated resources and advanced automations unlock after these three security checks are complete.',
          refresh: 'Refresh',
          currentStep: 'CURRENT STEP',
          complete: 'Complete',
          continue: 'Continue',
          newPasswordLabel: 'New account password',
          newPasswordPlaceholder: 'New password (8+ characters)',
          saving: 'Saving…',
          setPassword: 'Set password',
          passwordTooShort: 'Use at least 8 characters for your password.',
        },
        subscription: {
          title: 'Subscriptions & billing',
          description: 'Review Stripe purchases and subscription status, or manage billing in the customer portal.',
          manageBilling: 'Manage Stripe billing',
          openingBilling: 'Opening…',
          portalError: 'The Stripe customer portal is temporarily unavailable.',
          cancelError: 'Could not cancel the subscription. Please try again.',
          cancelRequestError: 'An error occurred while cancelling the subscription.',
          usage: 'Authoritative usage',
          usageDescription: 'Usage is aggregated by accounts.svc.plus, not counted by the local client.',
          source: 'Source',
          monthlyQuota: 'Monthly quota',
          used: 'Used',
          periodReset: 'Period reset',
          balanceQuota: 'Balance / quota',
          remainingQuota: 'Remaining quota',
          package: 'Package',
          rules: 'Rules',
          policySync: 'Policy / sync',
          syncDelay: 'Sync delay',
          eligibleGroups: 'Eligible groups',
          status: 'Status',
          arrears: 'In arrears',
          normal: 'Normal',
          recentLedger: 'Recent billing ledger',
          recentLedgerDescription: 'Latest usage-based billing entries returned by accounts.svc.plus.',
          overviewTab: 'Overview',
          detailTab: 'Details',
          last1Hour: 'Last 1 hour',
          last24Hours: 'Last 24 hours',
          monthToDate: 'Month to date',
          loading: 'Loading subscriptions…',
          empty: 'No subscription records yet.',
          subscriptionRecords: 'Subscription records',
          paymentMethod: 'Payment method',
          plan: 'Plan',
          externalId: 'External ID',
          created: 'Created',
          updated: 'Updated',
          starts: 'Starts',
          expires: 'Expires',
          cancelled: 'Cancelled',
          note: 'Note',
          historical: 'Historical record',
          cancelledAction: 'Cancelled',
          processing: 'Processing…',
          stop: 'Cancel subscription',
        },
      },
    },
    marketing: {
      home: {
        hero: {
          eyebrow: '',
          title: 'Let inspiration go live instantly, let growth have no boundaries',
          subtitle: 'From Idea to prototype, one-stop full-link hosting, AI-driven self-evolution',
        },
        heroButtons: {
          create: 'Create Application',
          playground: 'Try Samples in Playground',
          tutorials: 'View Tutorials',
        },
        signedIn: 'Signed in as {{username}}',
        trustedBy: 'Cloud-native · Vendor-neutral · Freely portable',
        heroCards: [
          {
            title: 'Global Acceleration Network',
            description: 'Leverage globally distributed edge nodes to achieve high-speed application distribution and stable connections, ensuring users enjoy an ultra-fast access experience.',
            guide: {
              title: 'Global Acceleration Guide',
              dismiss: 'Exit Guide',
              steps: [
                { text: 'svc.plus provides underlying overseas acceleration solutions to solve the last-mile barrier for you.' },
                { text: 'Enter the panel to configure your node.', link: { url: '/panel', label: 'Go to Panel' } },
                { text: 'Scan to join via VLESS protocol (clients supported: OneXray, etc.).', link: { url: 'https://github.com/OneXray/OneXray', label: 'Client Download' } },
              ],
            },
          },
          {
            title: 'Full-link SaaS Hosting',
            description: 'Provide one-stop hosting services from development and deployment to maintenance, simplifying architectural complexity and helping applications quickly achieve SaaS transformation.',
            guide: {
              title: 'Deployments Console Guide',
              dismiss: 'Exit Guide',
              steps: [
                { text: 'Use the deployments console as the operational entry for release progress, blockers, and execution history.' },
                { text: 'Open the Deployments workspace and let X Assistant generate the rollout checklist or summarize current status.', link: { url: '/panel/deployments', label: 'Open Deployments Console' } },
                { text: 'Once connected, ask for deployment diagnosis, release steps, or rollback suggestions, and the result stream will appear in the center workspace.' },
              ],
            },
          },
          {
            title: 'AI-Driven Observability',
            description: 'Utilize AI to intelligently analyze full-link logs and performance metrics, identifying potential anomalies in real-time and providing predictive insights to ensure smooth system operation.',
            guide: {
              title: 'Observability Console Guide',
              dismiss: 'Exit Guide',
              steps: [
                { text: 'Use the observability console as the AI entry for logs, metrics, and anomaly investigation.' },
                { text: 'Open the Observability workspace and start from log analysis, timeline summaries, or incident review.', link: { url: '/panel/observability', label: 'Open Observability Console' } },
                { text: 'X Assistant stays open on the right while the center pane continuously mirrors analysis results, remediation ideas, and summaries.' },
              ],
            },
          },
        ],
        nextSteps: {
          title: 'Your Next Steps',
          badge: 'Data detected',
          learnMore: 'Learn more',
          items: [
            { title: 'Add a new user to your project', status: 'NEW' },
            { title: 'Register a new application', status: 'NEW' },
            { title: 'Deploy your application', status: 'READY' },
            { title: 'Invite a user', status: 'READY' },
          ],
        },
        stats: [
          { value: '0+', label: 'Integration of XWork Tech Toolkit applications' },
          { value: '0+', label: 'Recent 24h Visits' },
          { value: '7', label: 'View our examples and guides' },
        ],
        statsLabels: {
          registeredUsers: 'Registered Users',
          dailyVisits: 'Recent 24h Visits',
          weeklyVisits: 'Weekly Visits',
          monthlyVisits: 'Monthly Visits',
        },
        shortcuts: {
          title: 'More shortcuts',
          subtitle: 'Save time when integrating XWork Tech Toolkit',
          buttons: {
            start: 'Get Started',
            docs: 'Docs',
            guides: 'Guides',
          },
          items: [
            { title: 'Get started', description: 'An overview of using XWork Tech Toolkit' },
            { title: 'Creating your application', description: 'Integrate XWork Tech Toolkit into your application' },
            { title: 'More about Authentication', description: 'Understand all about authenticating with XWork Tech Toolkit' },
            { title: 'Understanding Authorization', description: 'Scope out all about authorization using XWork Tech Toolkit' },
            { title: 'Machine-to-Machine', description: 'Integrate XWork Tech Toolkit into your services' },
            { title: 'Connect via CLI', description: 'Connect XWork Tech Toolkit with your application via CLI' },
            { title: 'REST & Admin APIs', description: 'Programmatically integrate XWork Tech Toolkit into your application' },
          ],
        },
        tabsLabel: 'Product Matrix',
        tabsAriaLabel: 'XControl product suite',
        productMatrix: {
          badge: 'Cloud-Native Suite',
          title: 'A Unified Toolkit for Cloud-Native Environments',
          description:
            'Bring asset management, access control, observability, and automated runbooks into a single, responsive experience.',
          highlights: [
            'Unified governance for multi-cluster and multi-cloud fleets',
            'Policy-centric security and compliance automation',
            'Standardized templates accelerate business delivery',
          ],
          topicsLabel: 'Product spotlights',
          capabilitiesLabel: 'Capability highlights',
        },
        heroFallback: {
          title: 'Platform overview',
          description:
            'With a unified control plane and open interfaces, XControl combines governance, observability, security, and workflows so teams can confidently scale cloud-native workloads.',
        },
        articleFeed: {
          eyebrow: 'Latest updates',
          title: 'Product & community news',
          viewAll: 'Browse all updates →',
          empty: 'No updates yet—stay tuned for the latest product and community announcements.',
          dateLocale: 'en-US',
        },
        articleOverrides: {
          '2024-08-15-release-notes': {
            title: 'Release 1.8: Policy automation and observability upgrades',
            author: 'XControl Product Team',
            readingTime: '8 min read',
            excerpt:
              'A new policy chaining engine and cross-cluster metric federation deliver unified governance at scale.',
            tags: ['Release notes', 'Policy Center', 'Observability'],
          },
          '2024-07-30-observability-insight': {
            title: 'Observability as a Service: Unified insight from logs to business metrics',
            author: 'Observability Team',
            readingTime: '5 min read',
            excerpt:
              'We rebuilt metrics and log pipelines for multi-tenant environments, enabling second-level visualization and business-aware troubleshooting.',
            tags: ['Best practices', 'Observability', 'Data analytics'],
          },
          '2024-07-12-community-events': {
            title: 'Community roadshow kicks off: Hands-on sessions and product roadmap',
            author: 'Community Team',
            readingTime: '3 min read',
            excerpt:
              'Join the eight-city tour for platform engineering case studies, security automation workshops, and open Q&A on the roadmap.',
            tags: ['Community events', 'Ecosystem'],
          },
        },
        contactPanel: {
          buttonLabel: 'Stay connected',
          expandLabel: 'Expand stay connected panel',
          collapseLabel: 'Collapse stay connected panel',
          qrAltSuffix: 'QR code',
          title: 'Stay connected',
          subtitle: 'Scan to follow updates or join the community for product news and support.',
          items: {
            'wechat-official': {
              title: 'WeChat official account',
              description: 'Learn about commercial offerings and professional support.',
              bodyHtml: 'Follow the XControl official account to unlock cloud adoption stories and expert insights.',
            },
            'wechat-group': {
              title: 'Join the WeChat community',
              description: 'Chat with the product team and peers in real time.',
              bodyHtml: 'Add the XControl community assistant to receive event updates and join focused groups.',
            },
            support: {
              title: 'Get support',
              description: 'Share feedback and tap into community support.',
              ctaLabel: 'Contact us',
              bodyHtml:
                'Send us your feedback or feature suggestions and we will respond as quickly as possible.<br />For technical help, contact <strong>support@xworktech.com</strong>.',
            },
            'github-star': {
              title: 'Show your support',
              description: 'Star us on GitHub to stay informed.',
              bodyHtml:
                'Visit the XWork Technologies GitHub organization, star the repositories, and keep up with project updates.',
            },
          },
        },
        sidebarOverrides: {
          community: {
            title: 'Community highlights',
            ctaLabel: 'Join the community',
            bodyHtml:
              '<ul><li><a href="#">Platform engineering book club</a> — Weekly deep dives into governance case studies.</li><li><a href="#">Slack community</a> — Chat live with 2,000+ practitioners.</li><li><a href="#">GitHub Issues</a> — Share feature requests and report bugs.</li></ul>',
          },
          resources: {
            title: 'Recommended resources',
            bodyHtml:
              '<ol><li><a href="#">Launch guide</a> — Best practices for rolling out XControl in phases.</li><li><a href="#">Security policy handbook</a> — Policy templates for common compliance baselines.</li><li><a href="#">Observability whitepaper</a> — Build a unified view of metrics and logs.</li></ol>',
          },
          tags: {
            title: 'Popular topics',
            tags: ['Policy-driven', 'Cloud-native security', 'Platform engineering', 'Observability insights', 'Cost governance', 'Best practices'],
          },
        },
        solutionOverrides: {
          xcloudflow: {
            tagline: 'Multi-cloud IaC',
            description:
              'Orchestrate multi-cloud infrastructure with declarative models that enforce policy and compliance automatically.',
            features: [
              'Blueprint multi-cloud resources with parameterized delivery',
              'GitOps workflows drive infrastructure changes',
              'Built-in approvals and auditing ensure compliance',
            ],
            bodyHtml:
              '<p>XCloudFlow unifies Terraform, Pulumi, and other IaC models into one workspace, enabling self-service delivery with centralized governance across every cloud.</p>',
            primaryCtaLabel: 'Try now',
            secondaryCtaLabel: 'Download',
            tertiaryCtaLabel: 'Documentation',
          },
          xscopehub: {
            tagline: 'AI & observability',
            description:
              'Use an AI-powered analysis workbench to unify logs, metrics, and traces, pinpoint anomalies, and recommend fixes.',
            features: [
              'Federated search across full-stack observability data',
              'Intelligent alert correlation and root-cause analysis',
              'Built-in AI copilot delivers operations guidance',
            ],
            bodyHtml:
              '<p>XScopeHub blends semantic search with time-series analytics to consolidate cross-environment observability and surface actionable insights.</p>',
            primaryCtaLabel: 'Try now',
            secondaryCtaLabel: 'Download',
            tertiaryCtaLabel: 'Documentation',
          },
          xcontrol: {
            title: 'XControl Platform',
            tagline: 'Cloud-native governance hub',
            description:
              'Give every team unified permissions, policy, and workflow orchestration so delivery and governance stay in sync.',
            features: [
              'One-stop permissions and compliance policy center',
              'Workflow automation fuels cross-team collaboration',
              'Extensible plugin architecture links existing systems',
            ],
            bodyHtml:
              '<p>XControl puts policy-as-code at the core to deliver an observable, governable, and auditable control plane for cloud-native infrastructure.</p>',
            primaryCtaLabel: 'Try now',
            secondaryCtaLabel: 'Download',
            tertiaryCtaLabel: 'Documentation',
          },
          xconnect: {
            tagline: 'AI workspace connector',
            description:
              'Connect AI workspaces with secure access and acceleration for real work.',
            features: [
              'Workspace connection for self-hosted and managed deployments',
              'AI acceleration and secure access built in',
              'Unified routing for collaboration-ready workflows',
            ],
            bodyHtml:
              '<p>XConnect is the connector for AI workspaces, combining secure access, acceleration, and workflow-ready connectivity in one product.</p>',
            primaryCtaLabel: 'Try now',
            secondaryCtaLabel: 'Download',
            tertiaryCtaLabel: 'Documentation',
          },
        },
      },
    },
    about: {
      title: 'About the Project',
      subtitle: 'This platform is a comprehensive AI service integration system maintained by independent developers. We are dedicated to providing a stable, high-performance AI interaction experience through cutting-edge observability technologies and highly efficient architectural design.',
      disclaimer: 'Service Sources: This site integrates premium third-party AI capabilities, including NVIDIA API, Alibaba Cloud Tongyi Qianwen, OpenAI, and Google Gemini.\n\nData Security: We prioritize user privacy. While data is processed via third-party AI platforms, we implement strict encryption protocols across our entire transmission pipeline. Nonetheless, we advise users against inputting highly sensitive or confidential information.\n\nNon-Official Endorsement: All platform names mentioned (e.g., NVIDIA, Google, OpenAI) are used solely for technical acknowledgement to describe our underlying technology stack. These mentions do not imply any official partnership or endorsement.',
      acknowledgmentsTitle: 'Acknowledgements & Drivers',
      acknowledgments: 'Progress is built upon the shoulders of giants. We would like to express our deepest gratitude to the following platforms and open-source projects for providing the infrastructure, computational power, and architectural inspiration that drive this project:',
      sections: [
        {
          title: 'Core Models & Computing',
          content: 'ChatGPT (OpenAI) / Google AI (Gemini) / NVIDIA NIM'
        },
        {
          title: 'Upstream Open Source Projects & Services',
          items: [
            {
              label: 'Pigsty 4.0',
              description: 'Special thanks to the outstanding PostgreSQL distribution initiated by Rhodium Feng. This project references and adopts its advanced Observability Architecture and Database Governance Best Practices.',
              url: 'https://pigsty.io'
            },
            {
              label: 'VictoriaMetrics / VictoriaLogs',
              description: 'Providing high-performance support for metrics and logs storage.',
              url: 'https://victoriametrics.com'
            },
            {
              label: 'Grafana / Prometheus',
              description: 'Core components used for building our visual monitoring dashboards.',
              url: 'https://grafana.com'
            }
          ]
        },
        {
          title: 'Cloud Infrastructure',
          content: 'GitHub / Cloudflare / Vercel / Google Cloud Run',
          links: [
            { label: 'GitHub', url: 'https://github.com/shipyard-kit' },
            { label: 'Cloudflare', url: 'https://www.cloudflare.com' },
            { label: 'Vercel', url: 'https://vercel.com' },
            { label: 'Google Cloud Run', url: 'https://cloud.google.com' }
          ]
        }
      ],
      opensource: 'We believe in the power of Open Source. The advancement of human civilization relies on continuous knowledge sharing and technical collaboration. By leveraging these exceptional open-source tools, we have been able to build a more robust system and remain committed to giving back to the community.',
    },
    askAI: {
      title: 'AI Assistant',
      subtitle: 'Work through infrastructure tasks with OpenClaw',
      placeholder: 'Type your question...',
      ask: 'Ask',
    },
  },
  zh: {
    hero: {
      title: '云原生套件',
      description: '为构建和管理云原生环境提供统一工具',
      start: '开始使用',
      learn: '了解更多',
    },
    featuresTitle: '功能特性',
    featuresSubtitle: '助您轻松构建、交付和运行应用',
    openSourceTitle: '开源项目',
    downloadTitle: '下载',
    downloadSubtitle: '选择适合的平台',
    footerLinks: ['隐私政策', '服务条款', '联系我们'],
    nav: {
      openSource: {
        title: '开源项目',
        features: '功能特性',
        projects: '开源项目',
        download: '下载',
      },
      services: {
        title: '服务',
        artifact: 'Artifact / 镜像',
        cloudIac: 'Cloud IaC 编排',
        insight: 'Insight 工作台',
        docs: '文档 / 解决方案',
      },
      account: {
        title: '账户',
        register: '注册',
        login: '登录',
        welcome: '欢迎，{username}',
        logout: '退出登录',
        userCenter: '用户中心',
        management: '管理控制台',
      },
      releaseChannels: {
        label: '体验版本',
        summaryPrefix: '模式',
        stable: {
          name: '稳定',
          description: '推荐的默认体验。',
        },
        beta: {
          name: '测试',
          description: '提前体验即将上线的新功能。',
        },
        develop: {
          name: '开发',
          description: '预览仍在开发中的实验特性。',
        },
        badges: {
          stable: '稳定',
          beta: '测试',
          develop: '开发',
        },
      },
    },
    login: {
      title: '账户登录',
      description: '登录以获得个性化的 XWork Tech 体验。',
      usernameLabel: '用户名',
      passwordLabel: '密码',
      submit: '立即登录',
      success: '{username}，欢迎回来！🎉',
      goToPanel: '进入用户中心',
      redirecting: '正在自动跳转到用户中心...',
      goHome: '返回首页',
      missingUsername: '请输入用户名后再尝试登录。',
      missingPassword: '请输入密码，或切换为“邮箱 + 动态口令”模式。',
      missingTotp: '请输入动态验证码完成登录。',
      invalidCredentials: '用户名或密码不正确，请重试。',
      userNotFound: '未找到该用户名对应的账户。',
      genericError: '登录失败，请稍后再试。',
      genericErrorWithCode: '登录失败（{code}），请稍后再试。',
      emailNotVerified: '请先验证邮箱再登录，验证链接已发送到你的邮箱。',
      accountSuspended: '该账号已被暂停，请联系客服恢复访问。',
      sandboxNoLogin: '沙箱账号不支持直接登录。',
      passwordRequired: '该用户名需要使用密码登录，请输入密码。',
      mfaSetupRequired: '请先完成两步验证设置再登录。',
      serviceUnavailable: '账户服务暂时不可用，请稍后再试。',
      disclaimer: '登录态仅保存在当前设备，用于在浏览期间保持控制台会话。',
    },
    termsTitle: '服务条款',
    termsPoints: [
      '提供在 Windows、Linux 和 macOS 上可自托管的免费开源版本',
      '提供经济实惠的 1 对 1 技术部署咨询服务',
      '提供带云同步、移动端支持和设备绑定的高级版计划',
      '未来将推出无需设置、一键部署的 SaaS 版本',
    ],
    contactTitle: '联系我们',
    contactDescription: '欢迎提交使用反馈或功能建议，我们会尽快回复。如需技术协助，请通过下方邮箱联系我们。',
    contactEmailLabel: '技术支持邮箱',
    contactEmail: 'support@xworktech.com',
    download: {
      home: {
        title: '下载中心',
        description: '浏览托管于 dl.svc.plus 的离线安装包、发布版本和精选资源。',
        stats: {
          categories: '顶级分类',
          collections: '资源集合',
          files: '已收录文件',
        },
      },
      browser: {
        categoriesTitle: '分类',
        allButton: '全部资源',
        allHeading: '全部下载',
        allDescription: '浏览所有离线安装包、发布版本和制品。',
        collectionDescription: '当前展示 {{collection}} 分类下的资源。',
        itemCount: {
          singular: '{{count}} 项',
          plural: '{{count}} 项',
        },
        empty: '当前分类暂时没有可下载的资源。',
      },
      cardGrid: {
        sortUpdated: '按更新时间排序',
        sortName: '按名称排序',
        searchPlaceholder: '搜索',
        updatedLabel: '更新于：',
        itemsLabel: '数量：',
      },
      listing: {
        notFound: '未找到对应的目录。',
        headingDescription: '浏览 {{directory}} 目录下可用的下载内容和制品。',
        stats: {
          subdirectories: '子目录',
          files: '文件',
          lastUpdated: '最近更新',
        },
        collectionsTitle: '集合',
        collectionsCount: {
          singular: '{{count}} 个条目',
          plural: '{{count}} 个条目',
        },
        empty: '该目录暂时没有可下载的内容。',
        infoTitle: '目录信息',
        infoPath: '路径',
        infoSource: '来源',
        infoNotice: '数据来源于 dl.svc.plus。',
      },
      fileTable: {
        sortName: '名称',
        sortUpdated: '更新时间',
        sortSize: '大小',
        filterPlaceholder: '按后缀过滤（如 .tar.gz）',
        headers: {
          name: '名称',
          size: '大小',
          updated: '更新时间',
          actions: '操作',
        },
      },
      copyButton: {
        tooltip: '复制链接',
      },
      breadcrumbRoot: '下载',
    },

    homepage: '首页',
    auth: {
      backHome: '← 返回首页',
      brandConsole: 'Svc.Plus',
      brandXConnect: 'XConnect',
      register: {
        badge: '立即注册',
        title: '加入 XWork Tech',
        subtitle: '我们会先向你的邮箱发送验证码，确认地址后即可进入工作空间。',

        highlights: [
          {
            title: '试试各种开源解决方案',
            description: '数据库、监控、CI/CD、可观测性……一键部署与体验，告别繁琐安装，不用再东找西找。',
          },
          {
            title: '在线体验 AI 帮手',
            description: '未来的 AI 不只是聊天机器人，它能帮你查问题、做运维、生成脚本，甚至提出优化建议。随时随地，像多了一个可靠的伙伴。',
          },
        ],
        bottomNote: '使用同一 accounts.svc.plus 邮箱账户跨平台同步订阅',
        uuidNote: '注册完成后，系统会为你分配一个全局唯一的 UUID，可在用户中心查看并复制，用于后续服务对接。',
        form: {
          title: '创建账号',
          subtitle: '使用邮箱注册，跨五端自动同步订阅',
          appSubtitle: '通过邮箱注册，完成后自动返回 XConnect 应用',
          otpTitle: '验证邮箱',
          otpSubtitle: '请输入发送至你邮箱的 6 位验证码',
          otpSentPrefix: '我们已向',
          otpSentSuffix: '发送 6 位验证码，10 分钟内有效。',
          otpDigitLabel: '验证码第 {{index}} 位',
          backToEdit: '← 返回修改信息',
          nextStepSendCode: '发送验证码',
          emailAlreadyExists: '该邮箱已注册，请直接登录或找回密码。',
          registrationUnavailable: '注册服务暂不可用，请稍后重试。',
          showPassword: '显示密码',
          hidePassword: '隐藏密码',
          name: '用户名',
          namePlaceholder: '用户名（4–16 位字母或数字，字母开头）',
          email: '邮箱',
          emailPlaceholder: '邮箱地址（推荐使用国际常用邮箱）',
          password: '密码',
          passwordPlaceholder: '密码（至少 8 位）',
          confirmPassword: '确认密码',
          confirmPasswordPlaceholder: '确认密码',
          agreement: '我已阅读并同意',
          terms: '服务条款与隐私政策',
          submit: '立即注册',
          submitting: '注册中…',
          verifySubmit: '验证并完成',
          verifying: '验证中…',
          completeSubmit: '完成注册',
          completing: '完成中…',
          verificationCodeLabel: '动态验证码',
          verificationCodeDescription: '请输入发送到注册邮箱的 6 位数字验证码，10 分钟内有效。',
          verificationCodeResend: '重新发送验证码',
          verificationCodeResending: '重发中…',
          resendAfter: '{{seconds}}s 后重新发送',
          validation: {
            initializing: '正在载入注册表单…',
            submitting: '正在提交注册请求…',
            verifying: '正在校验验证码…',
            completing: '正在完成注册…',
            emailMissing: '请输入邮箱地址以继续。',
            emailInvalid: '邮箱格式看起来不正确。',
            passwordMissing: '请输入密码并再次确认后继续。',
            confirmPasswordMissing: '请在确认密码栏中再次输入密码。',
            passwordWeak: '密码至少 8 位，并同时包含字母和数字。',
            passwordMismatch: '两次输入的密码必须完全一致。',
            agreementRequired: '请先勾选同意条款后再继续。',
            codeIncomplete: '请输入邮箱收到的完整 6 位验证码。',
            passwordUnavailable: '密码信息缺失，请重新开始注册流程。',
          },
        },
        social: {
          title: '或',
          advancedOptions: '高级选项',
          google: '使用 Google 注册',
          github: '使用 GitHub 注册',
          apple: '使用 Apple 注册（国际版）',
          microsoft: '使用微软账户注册',
          comingSoon: '即将支持',
          appleGlobalNotice:
            '第三方登录仅用于快捷访问，首次启用与订阅需绑定邮箱；Apple 登录仅支持非中国大陆（Global）Apple 账户。',
          wechat: '使用微信注册',
        },
        loginPrompt: {
          text: '已有账号？',
          link: '立即登录',
        },
        alerts: {
          success: '注册成功，请使用账号登录。',
          passwordMismatch: '两次输入的密码不一致。',
          missingFields: '请填写所有必填信息。',
          userExists: '该邮箱已注册，请直接登录。',
          usernameExists: '该用户名已被占用，请更换后重试。',
          invalidName: '请输入有效的姓名。',
          agreementRequired: '请先同意服务条款后再继续。',
          invalidEmail: '请输入有效的邮箱地址。',
          weakPassword: '密码长度至少需要 8 个字符。',
          genericError: '注册失败，请稍后重试。',
          verificationSent:
            '动态验证码已经发送到您的邮箱，请输入发送到注册邮箱的 6 位数字验证码，10 分钟内有效，如果没有收到，可以点击重发按钮！',
          verificationFailed: '验证码验证失败，请重新获取验证码再试。',
          invalidCode: '请输入邮箱收到的 6 位数字验证码。',
          codeRequired: '请输入验证码后再继续。',
          preSubmitHint:
            '动态验证码已经发送到您的邮箱，请输入发送到注册邮箱的 6 位数字验证码，10 分钟内有效，如果没有收到，可以点击重发按钮！',
          verificationReady: '验证码校验通过，点击“完成注册”即可自动登录。',
          verificationResent: '新的动态验证码已发送，请及时查收邮箱。',
          registrationComplete: '注册完成，正在跳转到用户主页。',
        },
      },
      login: {
        badge: '安全登录',
        title: '欢迎回来',
        subtitle: '在一个控制台中管理项目和账号设置。',
        highlights: [],
        bottomNote: '使用同一 accounts.svc.plus 邮箱账户跨平台同步订阅',
        form: {
          title: '登录账号',
          subtitle: '使用邮箱登录以同步工作区与订阅',
          email: '邮箱或用户名',
          emailPlaceholder: '邮箱或用户名',
          password: '密码',
          passwordPlaceholder: '密码',
          showPassword: '显示密码',
          hidePassword: '隐藏密码',
          remember: '记住我',
          submit: '登录',
          mfa: {
            mode: '验证方式',
            passwordOnly: '仅密码验证',
            passwordAndTotp: '密码 + 动态口令',
            codeLabel: '动态验证码',
            codePlaceholder: '来自认证器的 6 位数字',
          },
        },
        reactivation: {
          missingFields: '请输入邮箱和 6 位激活验证码',
          invalidCode: '激活验证码无效或已过期',
          archivedNotice: '账号因长期不活跃已归档。激活邮件已发送，请输入验证码恢复账号。',
          prompt: '请输入激活邮件中的验证码以恢复账号。',
          emailPlaceholder: '邮箱',
          codePlaceholder: '6 位激活验证码',
          submitting: '激活中…',
          submit: '邮件激活并恢复账号',
        },
        forgotPassword: '忘记密码？',
        social: {
          title: '或',
          advancedOptions: '高级选项',
          google: '使用 Google 登录',
          github: '使用 GitHub 登录',
          apple: '使用 Apple 登录（国际版）',
          microsoft: '使用微软账户登录',
          comingSoon: '即将支持',
          appleGlobalNotice:
            '第三方登录仅用于快捷访问，首次启用与订阅需绑定邮箱；Apple 登录仅支持非中国大陆（Global）Apple 账户。',
          wechat: '使用微信登录',
        },
        registerPrompt: {
          text: '还没有账号？',
          link: '前往注册',
        },
        alerts: {
          registered: '注册成功，请登录后继续。',
          missingCredentials: '请输入用户名或邮箱，并填写动态验证码。',
          invalidCredentials: '用户名或密码错误，请重试。',
          userNotFound: '未找到该用户名对应的账户。',
          genericError: '暂时无法登录，请稍后再试。',
          oauthCancelled: '已取消第三方登录，请重试。',
          passwordRequired: '使用用户名登录时需要输入密码。',
          mfa: {
            missing: '请输入动态验证码。',
            invalid: '动态验证码不正确，请重试。',
            invalidFormat: '请输入认证器生成的 6 位数字验证码。',
            setupRequired: '请先完成多因素认证绑定后再访问控制台。',
            challengeFailed: '暂时无法发起多因素验证，请稍后再试。',
          },
          submit: '立即登录',
        },
      },
      emailVerification: {
        badge: '邮箱验证',
        title: '检查您的收件箱',
        description: '请输入发送到 {{email}} 的 6 位验证码，10 分钟内有效。',
        emailFallback: '注册邮箱',
        form: {
          codeLabel: '验证码',
          codePlaceholder: '请输入 6 位数字',
          helper: '验证码仅在 10 分钟内有效，请尽快完成验证。',
          submit: '继续',
          submitting: '验证中…',
        },
        resend: {
          label: '重新发送电子邮件',
          resending: '重发中…',
        },
        alerts: {
          missingEmail: '请返回注册页面重新填写邮箱后再试。',
          codeRequired: '请输入邮箱收到的 6 位验证码。',
          verificationSent: '验证码已发送，请检查邮箱收件箱。',
          verificationResent: '新的验证码已发送，请注意查收。',
          verificationFailed: '验证码无效或已过期，请重试。',
          verificationReady: '邮箱验证成功，即将跳转至登录页面…',
          genericError: '暂时无法完成验证，请稍后再试。',
        },
        switchAction: {
          text: '已经完成验证？',
          link: '前往登录',
        },
        footnote: '没有收到邮件？请检查垃圾邮箱，或联系 support@svc.plus。',
        bottomNote: '需要重新开始？请回到注册页面重新获取验证码。',
      },
    },
    userCenter: {
      sections: {
        workspace: '工作空间',
        productivity: '生产力工具',
        infra: '资源运维',
        management: '账户与权限',
        preferences: '偏好设置',
        admin: '运营与管理',
      },
      items: {
        dashboard: '总览',
        agents: 'Agent 分组',
        gateway: 'Gateway 分组',
        apis: '接口集成',
        accounts: '账户中心',
        subscription: '订阅计划',
        ldp: '身份平面',
        appearance: '个性化',
        deployments: '部署管理',
        resources: '资源列表',
        apiKeys: '接口密钥',
        logs: '可观测性',
        settings: '系统设置',
        globalMesh: cloudHubCopy.zh.navTopology,
        productsGlobalMesh: cloudHubCopy.zh.navProduct,
        'global-mesh': cloudHubCopy.zh.navTopology,
        'products-global-mesh': cloudHubCopy.zh.navProduct,
        ops: '运营工作台',
        'ops-accounts': '账号处置台',
        'ops-billing-plans': '套餐与订阅',
        'ops-billing-ledger': '账单与对账',
        'ops-audit': '审计与系统',
        'ops-system': '系统管理',
        'ops-ai-bot-policy': 'AI Bot 与 SEO/GEO 策略',
        'ops-traffic-dispatch': '流量调度',
        'ops-tracing': '链路调试',
      },
      overview: {
        heading: '用户中心',
        loading: '正在加载你的专属空间…',
        welcome: '欢迎回来，{name}。',
        guest: '请登录后解锁属于你的用户中心。',
        uuidNote: 'Proxy UUID 用于标识你在代理节点上的访问凭证，可独立于账户身份进行轮换。',
        lockBanner: {
          title: '完成多因素认证',
          body: '完成 MFA 绑定后即可访问所有控制台板块。',
          action: '立即设置',
          docs: '查看操作指引',
          logout: '退出登录',
        },
        cards: {
          proxyUuid: {
            label: '代理 UUID',
            description: '这是访问代理节点的凭证，可独立于账户身份进行轮换。',
            copy: '复制',
            copied: '已复制',
          },
          username: {
            label: '用户名',
            description: '面向系统与团队成员的登录凭据。',
          },
          email: {
            label: '邮箱',
            description: '用于接收通知、验证操作，并保持可信链路。',
          },
          mfa: {
            label: '多因素认证',
            description: '绑定认证器即可保护控制台访问。',
            action: '前往设置',
          },
          vless: {
            label: 'VLESS 二维码',
            description: 'VLESS 二维码 - 扫码即可导入加速器配置',
            linkLabel: 'VLESS 链接',
            linkHelper: '点击「复制链接」即可获取专属 VLESS 链接。',
            copyLink: '复制链接',
            copied: '链接已复制',
            downloadQr: '下载二维码',
            generating: '二维码生成中…',
            error: '二维码生成失败，请稍后重试。',
            missingProxyUuid: '无法获取您的代理 UUID，请刷新页面或重新登录。',
            warning: '代理 UUID 是访问节点的凭证，请谨慎保存，勿随意分发。',
            macPath: '/opt/homebrew/etc/config.json',
            linuxPath: '/usr/local/etc/config.json',
            qrAlt: 'VLESS 连接二维码',
          },
        },
      },
      mfa: {
        title: '多因素认证',
        subtitle: '绑定 Google Authenticator，完成账号安全校验。',
        pendingHint: '启用多因素认证后即可访问用户中心和更多控制台功能。',
        enabledHint: '以后登录都需要输入动态验证码。',
        summary: {
          description: '在此查看当前绑定状态，并随时完成认证器的绑定或解绑。',
          statusLabel: '当前状态',
          manage: '管理绑定',
          bind: '立即绑定',
        },
        generate: '生成绑定密钥',
        regenerate: '重新生成密钥',
        secretLabel: '密钥',
        issuerLabel: '签发方',
        accountLabel: '账户标识',
        uriLabel: '认证链接',
        manualHint: '使用 Google Authenticator 扫描链接或手动输入密钥。',
        codeLabel: '动态验证码',
        codePlaceholder: '请输入 6 位数字验证码',
        verify: '验证并启用',
        verifying: '验证中…',
        successTitle: '认证器绑定成功',
        successBody: '以后登录时将需要动态验证码，账号更安全。',
        guide: {
          step1Title: '1 请在手机端下载 Google Authenticator 身份验证器',
          step1Description: '下载并安装验证器应用，准备开始绑定流程。',
          step1Ios: '苹果：在 App Store 搜索 “Google Authenticator” 并安装。',
          step1Android: '安卓：在应用商店搜索 “Google Authenticator” 并安装。',
          step2Title: '2 使用 Google Authenticator 身份验证器获取验证码',
          step2Description: '打开验证器扫描下方二维码，如无法扫描可手动输入密钥。',
          step3Title: '3 输入验证码完成绑定',
          step3Description: '在验证器中查看 6 位验证码并输入完成绑定。',
        },
        status: {
          issuedAt: '密钥生成时间',
          confirmedAt: '启用时间',
        },
        state: {
          enabled: '已启用',
          pending: '待验证',
          disabled: '未开启',
        },
        qrLabel: '认证二维码',
        lockedMessage: '请先完成绑定流程，再访问其他板块。',
        steps: {
          intro: '按照以下两步完成账号安全加固：',
          provision: '1. 生成密钥并在认证器中扫描二维码。',
          verify: '2. 输入认证器中的 6 位验证码完成启用。',
        },
        actions: {
          help: '需要帮助？',
          description: '遇到问题时可以退出重新登录，或查看绑定指引。',
          logout: '退出登录',
          docs: '查看操作指引',
          docsUrl: '/docs/account-service-configuration/latest',
          setup: '继续设置',
        },
        modal: {
          title: '管理多因素认证',
          setupTitle: '完成多因素认证',
          setupDescription: '完成后才能使用运营管理、账号处置和计费变更等核心功能。',
          close: '关闭窗口',
        },
        disable: {
          title: '解绑认证器',
          description: '解绑后将暂停额外验证，建议在重新绑定前谨慎操作。',
          codeLabel: '请输入当前动态验证码',
          codePlaceholder: '输入 6 位数字验证码',
          action: '立即解绑',
          confirming: '解绑中…',
        },
        errors: {
          provisioningFailed: '暂时无法生成新的密钥，请稍后重试。',
          verificationFailed: '验证码校验失败，请重新输入新的动态验证码。',
          missingCode: '请输入 6 位动态验证码以继续。',
          invalidCode: '验证码不正确，请重试或等待新的验证码。',
          locked: '错误次数过多，请等待冷却时间后再试。',
          sessionExpired: '登录状态已失效，请重新登录后再继续操作。',
          network: '账户服务暂时不可用，请稍后再试。',
          disableFailed: '无法重置多因素认证，请稍后再试。',
        },
        error: '操作失败，请稍后再试。',
      },
      account: {
        breadcrumbs: { dashboard: '控制台', account: '账户' },
        serviceReadiness: {
          loading: '正在加载账户状态…',
          error: '无法加载账户状态，请稍后重试。',
          readyTitle: '高级服务已解锁',
          readyBody: '您的账户已满足邮箱、密码和多因素认证要求。',
          eyebrow: '高级服务',
          title: '完成账户安全设置',
          description: '完成这三项安全检查后，即可解锁专属资源和高级自动化功能。',
          refresh: '刷新',
          currentStep: '当前步骤',
          complete: '已完成',
          continue: '继续',
          newPasswordLabel: '新账户密码',
          newPasswordPlaceholder: '新密码（至少 8 个字符）',
          saving: '保存中…',
          setPassword: '设置密码',
          passwordTooShort: '密码至少需要 8 个字符。',
        },
        subscription: {
          title: '订阅与计费',
          description: '查看 Stripe 购买记录和当前订阅状态，或进入客户门户管理账单。',
          manageBilling: '管理 Stripe 账单',
          openingBilling: '跳转中…',
          portalError: '暂时无法打开 Stripe 客户门户。',
          cancelError: '取消订阅失败，请稍后重试。',
          cancelRequestError: '取消订阅时发生错误。',
          usage: '权威用量',
          usageDescription: '用量由 accounts.svc.plus 汇总，不以本地客户端计数为准。',
          source: '数据源',
          monthlyQuota: '月度配额',
          used: '已用',
          periodReset: '本期重置',
          balanceQuota: '余额 / 配额',
          remainingQuota: '剩余配额',
          package: '套餐',
          rules: '规则',
          policySync: '策略 / 同步',
          syncDelay: '统计延迟约',
          eligibleGroups: '策略组',
          status: '状态',
          arrears: '欠费',
          normal: '正常',
          recentLedger: '近期计费分录',
          recentLedgerDescription: '展示 accounts.svc.plus 返回的最新按量计费分录。',
          overviewTab: '概览',
          detailTab: '详情',
          last1Hour: '最近 1 小时',
          last24Hours: '最近 24 小时',
          monthToDate: '本月合计',
          loading: '加载订阅中…',
          empty: '暂无订阅记录。',
          subscriptionRecords: '订阅记录',
          paymentMethod: '付款方式',
          plan: '套餐',
          externalId: '外部 ID',
          created: '创建时间',
          updated: '更新时间',
          starts: '开始时间',
          expires: '到期时间',
          cancelled: '取消时间',
          note: '备注',
          historical: '历史记录',
          cancelledAction: '已取消',
          processing: '处理中…',
          stop: '停止订阅',
        },
      },
    },
    marketing: {
      home: {
        hero: {
          eyebrow: '',
          title: '让灵感即刻上线，让增长永无边界',
          subtitle: '从 Idea 到产品原型，一站式全链路托管，AI 驱动的自我进化',
        },
        heroButtons: {
          create: '创建应用',
          playground: '在 Playground 中试用',
          tutorials: '查看教程',
        },
        signedIn: '已登录为 {{username}}',
        trustedBy: '云原生 · 去平台绑定 · 可自由迁移',
        heroCards: [
          {
            title: '全球加速网络',
            description: '依托全球分布的边缘节点，实现应用的高速分发与稳定连接，确保用户享受极速的访问体验。',
            guide: {
              title: '全球加速接入向导',
              dismiss: '退出向导',
              steps: [
                { text: 'svc.plus 提供的底层海外加速方案将为你解决最后 1 公里的障碍。' },
                { text: '点击下方按钮进入控制台配置节点。', link: { url: '/panel', label: '进入控制台' } },
                { text: '支持 Vless 协议的客户端都可以扫码加入，例如 OneXray。', link: { url: 'https://github.com/OneXray/OneXray', label: '客户端下载' } },
              ],
            },
          },
          {
            title: '全链路 SaaS 托管',
            description: '提供从开发、部署到维护的一站式托管服务，简化架构复杂度，助力应用快速实现 SaaS 化转型。',
            guide: {
              title: '部署控制台向导',
              dismiss: '退出向导',
              steps: [
                { text: '把部署控制台作为发布进度、阻塞项和执行记录的统一操作入口。' },
                { text: '打开 Deployments 工作区，让 X 助手为你生成部署检查清单，或者总结当前发布状态。', link: { url: '/panel/deployments', label: '打开 Deployments 控制台' } },
                { text: '接入完成后，可以继续让助手分析失败部署、补充回滚步骤，并把结果同步展示在中间工作区。' },
              ],
            },
          },
          {
            title: 'AI 驱动的可观测性',
            description: '利用 AI 智能分析全链路日志与性能指标，实时识别潜在异常并提供预测性洞察，保障系统平稳运行。',
            guide: {
              title: '可观测性控制台向导',
              dismiss: '退出向导',
              steps: [
                { text: '把可观测性控制台作为日志、指标与异常诊断的 AI 工作入口。' },
                { text: '打开 Observability 工作区，从日志分析、时间线梳理或事件复盘开始。', link: { url: '/panel/observability', label: '打开 Observability 控制台' } },
                { text: '右侧 X 助手保持打开，中间区域持续展示分析结果、修复建议与总结。' },
              ],
            },
          },
        ],
        nextSteps: {
          title: '后续步骤',
          badge: '检测到数据',
          learnMore: '了解更多',
          items: [
            { title: '向项目添加新用户', status: 'NEW' },
            { title: '注册新应用程序', status: 'NEW' },
            { title: '部署您的应用程序', status: 'READY' },
            { title: '邀请用户', status: 'READY' },
          ],
        },
        stats: [
          { value: '0+', label: '集成 XWork Tech Toolkit 的应用程序' },
          { value: '0+', label: '最近24小时访量' },
          { value: '7', label: '查看我们的示例和指南' },
        ],
        statsLabels: {
          registeredUsers: '当前注册用户数量',
          dailyVisits: '最近24小时访量',
          weeklyVisits: '周访量',
          monthlyVisits: '月访量',
        },
        shortcuts: {
          title: '更多快捷方式',
          subtitle: '在集成 XWork Tech Toolkit 时节省时间',
          buttons: {
            start: '开始使用',
            docs: '文档',
            guides: '指南',
          },
          items: [
            { title: '开始使用', description: 'XWork Tech Toolkit 使用概览' },
            { title: '创建您的应用程序', description: '将 XWork Tech Toolkit 集成到您的应用程序中' },
            { title: '关于身份验证', description: '了解有关使用 XWork Tech Toolkit 进行身份验证的所有信息' },
            { title: '了解授权', description: '了解有关使用 XWork Tech Toolkit 进行授权的所有信息' },
            { title: '机器对机器', description: '将 XWork Tech Toolkit 集成到您的服务中' },
            { title: '通过 CLI 连接', description: '通过 CLI 将 XWork Tech Toolkit 连接到您的应用程序' },
            { title: 'REST & Admin APIs', description: '通过编程将 XWork Tech Toolkit 集成到您的应用程序中' },
          ],
        },
        tabsLabel: '产品矩阵',
        tabsAriaLabel: 'XControl 产品套件',
        productMatrix: {
          badge: '云原生套件',
          title: '构建一体化的云原生工具集',
          description: '将资产管理、访问控制、可观测与自动化工作流整合到一个响应迅速的体验里，帮助团队高效落地治理策略。',
          highlights: [
            '跨集群与多云环境的一体化策略治理',
            '以策略为核心的安全与合规自动化',
            '将标准化模板加速落地业务流程',
          ],
          topicsLabel: '产品专题',
          capabilitiesLabel: '能力速览',
        },
        heroFallback: {
          title: '平台概览',
          description:
            '通过统一的控制平面与开放接口，XControl 将治理、观测、安全与工作流整合为一体，让团队可以自信地扩展云原生业务。',
        },
        articleFeed: {
          eyebrow: '最新动态',
          title: '产品与社区快讯',
          viewAll: '浏览全部更新 →',
          empty: '暂无内容，敬请期待更多来自产品与社区的最新动态。',
          dateLocale: 'zh-CN',
        },
        contactPanel: {
          buttonLabel: '保持联系',
          expandLabel: '展开保持联系面板',
          collapseLabel: '折叠保持联系面板',
          qrAltSuffix: '二维码',
          title: '保持联系',
          subtitle: '扫码关注或加入社区，获取最新产品动态与支持。',
        },
      },
    },
    about: {
      title: '关于本项目',
      subtitle: '本平台是由独立开发者维护的综合性 AI 服务集成系统。我们致力于通过前沿的可观测技术与高效的架构设计，为用户提供稳定、流畅的 AI 交互体验。',
      disclaimer: '服务来源：本站集成了包括 NVIDIA API、阿里云通义千问、OpenAI 及 Google Gemini 在内的多种顶级第三方 AI 能力。\n\n数据安全：我们高度重视用户隐私。虽然数据会经过第三方 AI 平台处理，但我们承诺在传输链路中采取严格的加密措施。即便如此，仍建议用户避免输入极其敏感的机密信息。\n\n非官方背书：本站提及的所有平台名称（如 NVIDIA, Google 等）仅用于技术致谢，说明系统底层所采用的技术栈，不代表官方合作或背书。',
      acknowledgmentsTitle: '致谢与驱动力 (Acknowledgements)',
      acknowledgments: '技术的进步源于巨人的肩膀。感谢以下平台与开源项目为本项目提供的基础设施、算力支持与架构灵感：',
      sections: [
        {
          title: '核心模型与算力',
          content: 'ChatGPT (OpenAI) / Google AI (Gemini) / NVIDIA NIM'
        },
        {
          title: '上游开源项目与服务 (Upstream OSS & Services)',
          items: [
            {
              label: 'Pigsty 4.0',
              description: '感谢冯若航老师发起的这一杰出的 PostgreSQL 发行版，本项目参考并采用了其先进的 可观测性架构 与 数据库治理最佳实践。',
              url: 'https://pigsty.io'
            },
            {
              label: 'VictoriaMetrics / VictoriaLogs',
              description: '提供高性能的指标与日志存储支持。',
              url: 'https://victoriametrics.com'
            },
            {
              label: 'Grafana / Prometheus',
              description: '构建可视化监控面板的核心组件。',
              url: 'https://grafana.com'
            }
          ]
        },
        {
          title: '云基础设施',
          content: 'GitHub / Cloudflare / Vercel / Google Cloud Run',
          links: [
            { label: 'GitHub', url: 'https://github.com/shipyard-kit' },
            { label: 'Cloudflare', url: 'https://www.cloudflare.com' },
            { label: 'Vercel', url: 'https://vercel.com' },
            { label: 'Google Cloud Run', url: 'https://cloud.google.com' }
          ]
        }
      ],
      opensource: '我们坚信开源的力量。 人类文明的进步离不开持续的知识共享与技术协作。通过引用这些优秀的开源工具，我们得以构建出更加稳健的系统，并将持续回馈社区。',
    },
    askAI: {
      title: 'AI 助手',
      subtitle: '通过 OpenClaw 处理运维与协作任务',
      placeholder: '输入您的指令或问题...',
      ask: '发送',
    },
    chat: 'AI 助手',
  },
}
