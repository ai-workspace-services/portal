// Technical constants for VLESS protocol
const VLESS_DEFAULTS = {
  fingerprint: 'chrome',
  tcpFlow: 'xtls-rprx-vision',
} as const

const DEFAULT_XRAY_CONFIG = {
  log: {
    loglevel: 'info',
  },
  routing: {
    domainStrategy: 'IPIfNonMatch',
    rules: [
      {
        type: 'field',
        ip: ['geoip:private', 'geoip:cn'],
        outboundTag: 'direct',
      },
      {
        type: 'field',
        domain: ['geosite:cn'],
        outboundTag: 'direct',
      },
      {
        type: 'field',
        network: 'tcp,udp',
        outboundTag: 'proxy',
      },
    ],
  },
  inbounds: [
    {
      listen: '127.0.0.1',
      port: 1080,
      protocol: 'socks',
      settings: {
        udp: true,
      },
      sniffing: {
        enabled: true,
        destOverride: ['http', 'tls'],
      },
    },
    {
      listen: '127.0.0.1',
      port: 1081,
      protocol: 'http',
      sniffing: {
        enabled: true,
        destOverride: ['http', 'tls'],
      },
    },
  ],
  outbounds: [
    {
      protocol: 'vless',
      settings: {
        vnext: [
          {
            address: 'your-node.svc.plus',
            port: 1443,
            users: [
              {
                id: '',
                encryption: 'none',
                flow: 'xtls-rprx-vision',
              },
            ],
          },
        ],
      },
      streamSettings: {
        network: 'tcp',
        security: 'tls',
        tlsSettings: {
          serverName: 'your-node.svc.plus',
          allowInsecure: false,
          fingerprint: 'chrome',
        },
      },
      tag: 'proxy',
    },
    {
      protocol: 'freedom',
      tag: 'direct',
    },
    {
      protocol: 'blackhole',
      tag: 'block',
    },
  ],
}

export type XrayConfig = typeof DEFAULT_XRAY_CONFIG

export type VlessTransport = 'tcp' | 'xhttp'

export const advancedVlessLabels = {
  'raw-reality-vision': 'RAW + REALITY + Vision',
  'xhttp-encryption-vision': 'XHTTP + TLS + VLESS Encryption + Vision',
} as const

export type AdvancedVlessKind = keyof typeof advancedVlessLabels

type AdvancedVlessProfile = { kind: AdvancedVlessKind; uri: string }

const ADVANCED_VLESS_HOST = 'jp-xconnect-05.svc.plus'
const ADVANCED_VLESS_ENCRYPTION =
  /^mlkem768x25519(?:plus)?\.(?:native|xorpub|random)\.(?:0rtt|1rtt)\.[A-Za-z0-9_-]+(?:\.[A-Za-z0-9_-]+)*$/

export type VlessNode = {
  private?: boolean
  name: string
  region?: string
  resource_class?: 'free' | 'plus' | 'team' | string
  pool_count?: number
  open_to_users?: boolean
  address: string
  port: number
  server_name?: string
  protocols?: string | string[]
  transport?: VlessTransport
  path?: string
  mode?: string
  flow?: string
  xhttp_port?: number
  tcp_port?: number
  uri_scheme_xhttp?: string
  uri_scheme_tcp?: string
  connection_profiles?: AdvancedVlessProfile[]
}

export function availableAdvancedVlessProfiles(
  node: VlessNode | undefined,
  rawUuid: string | null | undefined,
): AdvancedVlessProfile[] {
  const uuid = rawUuid?.trim()
  if (!uuid || node?.address.trim().toLowerCase() !== ADVANCED_VLESS_HOST ||
      !Array.isArray(node.connection_profiles)) return []

  const supportedKinds = Object.keys(advancedVlessLabels) as AdvancedVlessKind[]
  return supportedKinds.flatMap((kind) => {
    const profile = node.connection_profiles?.find(
      (candidate) => candidate?.kind === kind && matchesAdvancedVlessProfile(candidate, uuid),
    )
    return profile ? [profile] : []
  })
}

function matchesAdvancedVlessProfile(profile: AdvancedVlessProfile, uuid: string): boolean {
  if (typeof profile.uri !== 'string') return false
  const authority = /^vless:\/\/([^/?#]+)/.exec(profile.uri)?.[1]
  if (!authority?.endsWith(':443') || authority.slice(0, authority.lastIndexOf('@')).includes(':')) {
    return false
  }

  try {
    const uri = new URL(profile.uri)
    const params = uri.searchParams
    const query = uri.search.slice(1)
    const parameterNames = Array.from(params.keys())
    // Match the controller's strict query parsing. URLSearchParams otherwise
    // accepts malformed percent escapes and reads only the first duplicate.
    decodeURIComponent(query)
    if (
      query.includes(';') ||
      new Set(parameterNames).size !== parameterNames.length ||
      uri.hostname.toLowerCase() !== ADVANCED_VLESS_HOST ||
      decodeURIComponent(uri.username) !== uuid ||
      params.get('flow') !== 'xtls-rprx-vision'
    ) {
      return false
    }
    const transport = params.get('type')
    if (profile.kind === 'raw-reality-vision') {
      return (transport === 'tcp' || transport === 'raw') &&
        params.get('security') === 'reality' &&
        Boolean(params.get('pbk')?.trim()) &&
        Boolean(params.get('sni')?.trim())
    }
    return transport === 'xhttp' && params.get('security') === 'tls' &&
      params.get('path') === '/split' &&
      ADVANCED_VLESS_ENCRYPTION.test(params.get('encryption') ?? '')
  } catch {
    return false
  }
}

function resolveTransportPort(node: VlessNode | undefined, transport: VlessTransport, fallback: number): number {
  const byTransport = transport === 'xhttp' ? node?.xhttp_port : node?.tcp_port
  const byNodePort = node?.transport === transport ? node?.port : undefined
  return [byTransport, byNodePort].find(
    (port) => typeof port === 'number' && Number.isFinite(port) && port > 0,
  ) ?? fallback
}

/** Use the original transport to resolve the standard XHTTP port. */
export function standardXhttpNode(node: VlessNode): VlessNode {
  const port = resolveTransportPort(node, 'xhttp', 443)
  return {
    ...node,
    transport: 'xhttp',
    port,
    xhttp_port: port,
    server_name: node.server_name || node.address,
    path: node.path || '/split',
    mode: node.mode || 'auto',
  }
}

function renderVlessUriFromScheme(scheme: string, values: Record<string, string>): string | null {
  const template = scheme.trim()
  if (!template || !template.toLowerCase().startsWith('vless://')) {
    return null
  }

  let rendered = template
  for (const [key, value] of Object.entries(values)) {
    rendered = rendered.split('${' + key + '}').join(value)
  }

  return removeEmptyXhttpPadding(rendered)
}

/**
 * Some clients serialize an unset XHTTP padding option as `x_padding=`.
 * That is not part of the connection contract and makes Xray reject the
 * request. Remove only the empty option while preserving the server-provided
 * URI, including its parameter order, path, and non-empty padding values.
 */
function removeEmptyXhttpPadding(uri: string): string {
  const fragmentIndex = uri.indexOf('#')
  const beforeFragment = fragmentIndex >= 0 ? uri.slice(0, fragmentIndex) : uri
  const fragment = fragmentIndex >= 0 ? uri.slice(fragmentIndex) : ''
  const queryIndex = beforeFragment.indexOf('?')

  if (queryIndex < 0) {
    return uri
  }

  const base = beforeFragment.slice(0, queryIndex)
  const query = beforeFragment.slice(queryIndex + 1)
  const params = query.split('&').filter((param) => {
    const equalsIndex = param.indexOf('=')
    const rawKey = equalsIndex >= 0 ? param.slice(0, equalsIndex) : param
    const rawValue = equalsIndex >= 0 ? param.slice(equalsIndex + 1) : ''

    let key = rawKey
    try {
      key = decodeURIComponent(rawKey.replace(/\+/g, ' '))
    } catch {
      // Keep malformed, unrelated parameters unchanged.
    }

    return !(key === 'x_padding' && rawValue === '')
  })

  return `${base}${params.length > 0 ? `?${params.join('&')}` : ''}${fragment}`
}

/**
 * The API may return either a URI template or an already-rendered URI. The
 * latter still contains the runtime node hostname, so changing only
 * `node.address` is not enough when the public regional entrypoint differs
 * from the concrete node id. Parse the URI and replace every endpoint field
 * that clients use for the connection.
 */
function normalizeRenderedVlessUri(
  uri: string,
  uuid: string,
  node: VlessNode,
  transport: VlessTransport,
): string {
  try {
    const parsed = new URL(uri)
    const host = node.address.trim()
    const serverName = (node.server_name ?? host).trim() || host

    parsed.username = uuid
    parsed.hostname = host
    parsed.port = String(
      resolveTransportPort(node, transport, transport === 'xhttp' ? 443 : 1443),
    )
    parsed.searchParams.set('sni', serverName)
    if (transport === 'xhttp') {
      parsed.searchParams.set('host', host)
    }

    return parsed.toString()
  } catch {
    // Keep the server-provided URI if an upstream payload is malformed. The
    // caller will still have the structured node fields for diagnostics.
    return uri
  }
}

export function buildVlessUri(rawUuid: string | null | undefined, node?: VlessNode): string | null {
  const uuid = (rawUuid ?? '').trim()
  if (!uuid) {
    return null
  }

  if (!node) {
    // No eligible node is a valid loading/empty state, not a malformed URI.
    return null
  }

  if (!node.transport) {
    console.error('[VLESS] Missing transport type from node:', node.name || node.address)
    return null
  }

  const transport = node.transport
  const schemeTemplate = transport === 'xhttp' ? node.uri_scheme_xhttp : node.uri_scheme_tcp

  if (!schemeTemplate) {
    console.error(
      `[VLESS] Missing URI scheme template from server for transport: ${transport}. ` +
      `Node: ${node.name || node.address}. ` +
      `Please ensure accounts.svc.plus is returning uri_scheme_tcp and uri_scheme_xhttp fields.`
    )
    return null
  }

  const host = node.address
  const serverName = node.server_name ?? node.address
  const label = node.name || node.address
  const flow = node.flow ?? (transport === 'tcp' ? VLESS_DEFAULTS.tcpFlow : '')

  const rendered = renderVlessUriFromScheme(schemeTemplate, {
    UUID: uuid,
    DOMAIN: host,
    NODE: host,
    PATH: encodeURIComponent(node.path ?? '/split'),
    MODE: encodeURIComponent(node.mode ?? 'auto'),
    SNI: serverName,
    FP: VLESS_DEFAULTS.fingerprint,
    FLOW: flow || VLESS_DEFAULTS.tcpFlow,
    TAG: encodeURIComponent(label),
  })

  return rendered
    ? normalizeRenderedVlessUri(rendered, uuid, node, transport)
    : null
}

export function buildVlessConfig(rawUuid: string | null | undefined, node?: VlessNode): XrayConfig | null {
  const uuid = (rawUuid ?? '').trim()
  if (!uuid || !node) {
    return null
  }

  const config = JSON.parse(JSON.stringify(DEFAULT_XRAY_CONFIG)) as XrayConfig
  const outbound = config.outbounds?.[0]
  const vnext = outbound?.settings?.vnext?.[0]
  const user = vnext?.users?.[0]

  const address = node.address
  const serverName = node.server_name ?? node.address
  const transport = node.transport ?? 'tcp'
  const flow = node.flow ?? (transport === 'tcp' ? VLESS_DEFAULTS.tcpFlow : '')
  const port = resolveTransportPort(node, transport, transport === 'xhttp' ? 443 : 1443)

  if (vnext) {
    vnext.address = address
    vnext.port = port
  }
  if (user) {
    user.id = uuid
    if (flow) {
      user.flow = flow
    } else {
      delete (user as any).flow
    }
  }

  if (outbound && outbound.streamSettings) {
    outbound.streamSettings.network = transport
    if (outbound.streamSettings.tlsSettings) {
      outbound.streamSettings.tlsSettings.serverName = serverName
    }

    if (transport === 'xhttp') {
      // @ts-ignore - Adding xhttpSettings to outbounds[0].streamSettings
      outbound.streamSettings.xhttpSettings = {
        mode: node?.mode ?? 'auto',
        path: node?.path ?? '/split',
      }
    }
  }

  return config
}

export function serializeConfigForDownload(config: XrayConfig): string {
  return `${JSON.stringify(config, null, 2)}\n`
}
