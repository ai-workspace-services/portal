import { describe, expect, it, vi } from 'vitest'

import { availableAdvancedVlessProfiles, buildVlessUri } from './vless'

const node = {
  name: 'agent-proxy-selfhost-prod.svc.plus',
  address: 'agent-proxy-selfhost-prod.svc.plus',
  port: 443,
  transport: 'xhttp' as const,
  path: '/split',
  mode: 'auto',
  uri_scheme_xhttp:
    'vless://${UUID}@${DOMAIN}:443?encryption=none&type=xhttp&security=tls&host=${DOMAIN}&path=${PATH}&mode=${MODE}&x_padding=&sni=${SNI}&fp=${FP}&alpn=h2%2Chttp%2F1.1%2Ch3#${TAG}',
}

describe('buildVlessUri', () => {
  it('keeps a missing eligible node empty without a console error or fabricated URI', () => {
    const logged = vi.spyOn(console, 'error').mockImplementation(() => {})
    try {
      expect(buildVlessUri('11111111-1111-4111-8111-111111111111', undefined)).toBeNull()
      expect(logged).not.toHaveBeenCalled()
    } finally {
      logged.mockRestore()
    }
  })
  it('keeps the canonical /split path and removes only empty XHTTP padding', () => {
    const uri = buildVlessUri('11111111-1111-4111-8111-111111111111', node)

    expect(uri).toContain('path=%2Fsplit')
    expect(uri).not.toContain('x_padding=')
    expect(uri).toContain('mode=auto')
    expect(uri).toContain('alpn=h2%2Chttp%2F1.1%2Ch3')
  })

  it('preserves a non-empty XHTTP padding value', () => {
    const uri = buildVlessUri('11111111-1111-4111-8111-111111111111', {
      ...node,
      uri_scheme_xhttp: node.uri_scheme_xhttp.replace('x_padding=', 'x_padding=abc'),
    })

    expect(uri).toContain('x_padding=abc')
  })

  it('rewrites a rendered node URI to the selected regional entrypoint', () => {
    const uri = buildVlessUri('01a061cc-9efe-77df-8003-3bea6da81dc5', {
      name: 'PH',
      address: 'ph-xconnect.svc.plus',
      server_name: 'ph-xconnect.svc.plus',
      port: 443,
      transport: 'xhttp',
      uri_scheme_xhttp:
        'vless://01a061cc-9efe-77df-8003-3bea6da81dc5@ph-surfercloud-01:443?encryption=none&type=xhttp&security=tls&host=ph-surfercloud-01&path=%2Fsplit&mode=auto&sni=ph-surfercloud-01&fp=chrome&alpn=h2%2Chttp%2F1.1%2Ch3#ph-surfercloud-01',
    })

    expect(uri).toBe(
      'vless://01a061cc-9efe-77df-8003-3bea6da81dc5@ph-xconnect.svc.plus:443?encryption=none&type=xhttp&security=tls&host=ph-xconnect.svc.plus&path=%2Fsplit&mode=auto&sni=ph-xconnect.svc.plus&fp=chrome&alpn=h2%2Chttp%2F1.1%2Ch3#ph-surfercloud-01',
    )
  })
})

describe('JP05 advanced VLESS profiles', () => {
  const jp05 = 'jp-xconnect-05.svc.plus'
  const uuid = '11111111-1111-4111-8111-111111111111'
  const profile = {
    kind: 'xhttp-encryption-vision' as const,
    uri: `vless://${uuid}@${jp05}:443?type=xhttp&security=tls&path=%2Fsplit&flow=xtls-rprx-vision&encryption=mlkem768x25519plus.native.0rtt.test&sni=jp-xconnect-05-encrypted.svc.plus&host=jp-xconnect-05-encrypted.svc.plus`,
  }
  const jp05Node = { ...node, address: jp05, connection_profiles: [profile] }

  it('allows the provisioned JP05 profile with a distinct TLS and XHTTP host', () => {
    expect(availableAdvancedVlessProfiles(jp05Node, uuid)).toEqual([profile])
  })

  it('rejects profiles on non-JP05 nodes and profiles dialing a different host', () => {
    expect(availableAdvancedVlessProfiles({ ...jp05Node, address: node.address }, uuid)).toEqual([])
    expect(availableAdvancedVlessProfiles({
      ...jp05Node,
      connection_profiles: [{ ...profile, uri: profile.uri.replace(`@${jp05}:`, `@${node.address}:`) }],
    }, uuid)).toEqual([])
  })

  it('rejects unknown encryption prefixes and UUIDs without a JP05 profile', () => {
    expect(availableAdvancedVlessProfiles(jp05Node, '22222222-2222-4222-8222-222222222222')).toEqual([])
    expect(availableAdvancedVlessProfiles({
      ...jp05Node,
      connection_profiles: [{ ...profile, uri: profile.uri.replace('mlkem768x25519plus.', 'mlkem768x25519extra.') }],
    }, uuid)).toEqual([])
  })
  it.each([
    ['uppercase scheme', 'vless://', 'VLESS://'],
    ['empty password', `@${jp05}`, `:@${jp05}`],
    ['duplicate decoded query parameters', 'type=xhttp', 'type=xhttp&typ%65=ws'],
    ['malformed query escape', 'path=%2Fsplit', 'path=%2Fsplit&extra=%zz'],
    ['missing key material', '.native.0rtt.test', '.native.0rtt.'],
    ['incomplete encryption', '.native.0rtt.test', '.test'],
  ])('rejects an advanced URI with %s', (_, from, to) => {
    expect(availableAdvancedVlessProfiles({
      ...jp05Node,
      connection_profiles: [{ ...profile, uri: profile.uri.replace(from, to) }],
    }, uuid)).toEqual([])
  })

  it('requires an explicit REALITY SNI', () => {
    const reality = {
      kind: 'raw-reality-vision' as const,
      uri: `vless://${uuid}@${jp05}:443?type=raw&security=reality&pbk=test&flow=xtls-rprx-vision`,
    }
    expect(availableAdvancedVlessProfiles({
      ...jp05Node,
      connection_profiles: [reality],
    }, uuid)).toEqual([])
  })

})
