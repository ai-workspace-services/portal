'use client'

import { useCallback, useEffect, useMemo, useState } from 'react'
import Image from 'next/image'
import { Check, ChevronDown, Copy, Download, QrCode } from 'lucide-react'
import { toDataURL } from 'qrcode'
import useSWR from 'swr'

import { useLanguage } from '@i18n/LanguageProvider'

import Card from './Card'
import {
  advancedVlessLabels,
  availableAdvancedVlessProfiles,
  buildVlessUri,
  type AdvancedVlessKind,
  type VlessNode,
} from '../lib/vless'
import { fetchAgentNodes } from '../lib/fetchAgentNodes'
import { regionalNodeOptions } from '../lib/regionalPools'

export type VlessQrCopy = {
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
  qrAlt: string
}

interface VlessQrCardProps {
  proxyUuid: string | null | undefined
  copy: VlessQrCopy
  className?: string
}

const DEFAULT_PROFILE = 'xhttp-tls'
const DEFAULT_PROFILE_LABEL = 'XHTTP + TLS'
type VlessProfileKind = AdvancedVlessKind | typeof DEFAULT_PROFILE

export default function VlessQrCard({
  proxyUuid,
  copy,
  className,
}: VlessQrCardProps) {
  const { data: allNodes, error: nodesError } = useSWR<VlessNode[]>('user-center-agent-nodes', fetchAgentNodes, { refreshInterval: 30_000 })

  const { language } = useLanguage()

  const nodes = useMemo(() => {
    return (nodesError ? [] : allNodes ?? []).filter((node) => {
      const address = (node.address || '').trim()
      if (!address) return false

      return true
    })
  }, [allNodes, nodesError])
  const regionOptions = useMemo(() => regionalNodeOptions(nodes), [nodes])
  const [selectedRegionCode, setSelectedRegionCode] = useState<string | null>(null)
  const [preferredProfile, setPreferredProfile] = useState<VlessProfileKind>(DEFAULT_PROFILE)
  const [isSelectorOpen, setIsSelectorOpen] = useState(false)
  const [qr, setQr] = useState<{ uri: string; dataUrl?: string } | null>(null)
  const [copied, setCopied] = useState(false)

  const rawNode = useMemo(() => {
    return regionOptions.find(({ pool }) => pool.key === selectedRegionCode)?.node
      ?? regionOptions[0]?.node
  }, [regionOptions, selectedRegionCode])

  const effectiveNode = useMemo((): VlessNode | undefined => {
    if (!rawNode) return undefined
    return {
      ...rawNode,
      transport: 'xhttp',
      server_name: rawNode.server_name || rawNode.address,
      path: rawNode.path || '/split',
      mode: rawNode.mode || 'auto',
    }
  }, [rawNode])

  const advancedProfiles = useMemo(
    () => availableAdvancedVlessProfiles(rawNode, proxyUuid),
    [rawNode, proxyUuid],
  )
  const activeProfile = advancedProfiles.find(({ kind }) => kind === preferredProfile)
  const profileOptions: Array<{ kind: VlessProfileKind; label: string }> = [
    { kind: DEFAULT_PROFILE, label: DEFAULT_PROFILE_LABEL },
    ...advancedProfiles.map(({ kind }) => ({ kind, label: advancedVlessLabels[kind] })),
  ]
  const vlessUri = useMemo(() => {
    if (activeProfile) return activeProfile.uri
    return effectiveNode && buildVlessUri(proxyUuid, effectiveNode)
  }, [activeProfile, proxyUuid, effectiveNode])
  const currentQr = qr?.uri === vlessUri ? qr : null
  const qrDataUrl = currentQr?.dataUrl
  const generationError = currentQr && !qrDataUrl ? copy.error : null
  const isGenerating = Boolean(vlessUri && !currentQr)

  useEffect(() => {
    if (!vlessUri) return
    let cancelled = false
    toDataURL(vlessUri, { errorCorrectionLevel: 'M', margin: 1, scale: 8 })
      .then((dataUrl) => {
        if (!cancelled) setQr({ uri: vlessUri, dataUrl })
      })
      .catch(() => {
        if (!cancelled) setQr({ uri: vlessUri })
      })
    return () => {
      cancelled = true
    }
  }, [vlessUri])

  const selectProfile = (profile: VlessProfileKind) => {
    setPreferredProfile(profile)
    setCopied(false)
  }

  const handleCopyLink = useCallback(async () => {
    if (!vlessUri) {
      return
    }

    try {
      if (typeof navigator !== 'undefined' && navigator.clipboard && 'writeText' in navigator.clipboard) {
        await navigator.clipboard.writeText(vlessUri)
      } else {
        const textarea = document.createElement('textarea')
        textarea.value = vlessUri
        textarea.style.position = 'fixed'
        textarea.style.opacity = '0'
        document.body.appendChild(textarea)
        textarea.focus()
        textarea.select()
        document.execCommand('copy')
        document.body.removeChild(textarea)
      }
      setCopied(true)
      setTimeout(() => setCopied(false), 2000)
    } catch (error) {
      console.warn('Failed to copy VLESS link', error)
    }
  }, [vlessUri])

  const handleDownloadQr = useCallback(() => {
    if (!qrDataUrl) {
      return
    }

    const link = document.createElement('a')
    link.href = qrDataUrl
    link.download = `vless-${effectiveNode?.name || 'qr'}.png`
    document.body.appendChild(link)
    link.click()
    document.body.removeChild(link)
  }, [qrDataUrl, effectiveNode?.name])



  const isReady = Boolean(vlessUri && qrDataUrl && !generationError)
  const isDisabled = !vlessUri

  return (
    <Card className={className}>
      <div className="flex flex-col gap-4">
        <div className="flex items-start justify-between">
          <div>
            <div className="flex items-center gap-2">
              <p className="text-xs font-semibold uppercase tracking-wide text-[var(--color-primary)]">{copy.label}</p>
              <span className="rounded-full bg-[var(--color-primary-muted)] px-2 py-0.5 text-eyebrow font-semibold uppercase tracking-wide text-[var(--color-primary)]">
                {effectiveNode?.name || effectiveNode?.address || 'Node'}
              </span>
            </div>
            <p className="mt-2 text-xs text-[var(--color-text-subtle)]">{copy.description}</p>
          </div>

          {regionOptions.length > 1 && (
            <div className="relative">
              <button
                type="button"
                onClick={() => setIsSelectorOpen(!isSelectorOpen)}
                className="inline-flex items-center gap-1 rounded-md border border-[color:var(--color-surface-border)] bg-[var(--color-surface)] px-2 py-1 text-eyebrow font-medium text-[var(--color-text)] hover:bg-[var(--color-surface-muted)]"
              >
                切换区域
                <ChevronDown className={`h-3 w-3 transition-transform ${isSelectorOpen ? 'rotate-180' : ''}`} />
              </button>
              {isSelectorOpen && (
                <div className="absolute right-0 top-full z-10 mt-1 w-48 overflow-hidden rounded-lg border border-[color:var(--color-surface-border)] bg-[var(--color-surface)] shadow-lg ring-1 ring-black ring-opacity-5">
                  <div className="max-h-60 overflow-y-auto py-1">
                    {regionOptions.map(({ pool }) => (
                      <button
                        key={pool.key}
                        type="button"
                        onClick={() => {
                          setSelectedRegionCode(pool.key)
                          selectProfile(DEFAULT_PROFILE)
                          setIsSelectorOpen(false)
                        }}
                        className="flex w-full items-center justify-between px-3 py-2 text-left text-xs text-[var(--color-text)] hover:bg-[var(--color-primary-muted)]"
                      >
                        <span>{`${pool.shortCode} 区域`}</span>
                        {(selectedRegionCode === pool.key || (!selectedRegionCode && pool === regionOptions[0]?.pool)) && (
                          <Check className="h-3 w-3 text-[var(--color-primary)]" />
                        )}
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>

        {advancedProfiles.length > 0 ? (
          <details className="rounded-md border border-[color:var(--color-surface-border)] px-3 py-2 text-xs">
            <summary className="cursor-pointer font-medium text-[var(--color-text)]">
              {language === 'zh' ? '高级选型' : 'Advanced options'} ·{' '}
              {activeProfile ? advancedVlessLabels[activeProfile.kind] : DEFAULT_PROFILE_LABEL}
            </summary>
            <div className="mt-2 flex flex-wrap gap-2">
              {profileOptions.map(({ kind, label }) => (
                <button
                  key={kind}
                  type="button"
                  aria-pressed={kind === (activeProfile?.kind ?? DEFAULT_PROFILE)}
                  onClick={() => selectProfile(kind)}
                  className="rounded-md px-3 py-1 font-medium text-[var(--color-text)] hover:bg-[var(--color-surface-border)] aria-pressed:bg-[var(--color-primary-muted)] aria-pressed:text-[var(--color-primary)]"
                >
                  {label}
                </button>
              ))}
            </div>
          </details>
        ) : (
          <p className="text-xs font-medium text-[var(--color-text)]">{DEFAULT_PROFILE_LABEL}</p>
        )}

        {!proxyUuid ? (
          <div className="rounded-md border border-[color:var(--color-warning-border)] bg-[var(--color-warning-muted)] p-3 text-xs text-[var(--color-warning-foreground)]">
            <p className="font-semibold">❌ UUID 缺失</p>
            <p className="mt-1">{copy.missingProxyUuid}</p>
          </div>
        ) : (!nodes || nodes.length === 0) && !rawNode ? (
          <div className="rounded-md border border-[color:var(--color-warning-border)] bg-[var(--color-warning-muted)] p-3 text-xs text-[var(--color-warning-foreground)]">
            <p className="font-semibold">❌ 运行节点配置缺失</p>
            <p className="mt-1">
              {`无法从服务器获取代理节点列表${nodesError ? `（${nodesError.message}）` : ''}。请检查 API 接口是否正常。`}
            </p>
          </div>
        ) : !effectiveNode ? (
          <div className="rounded-md border border-[color:var(--color-warning-border)] bg-[var(--color-warning-muted)] p-3 text-xs text-[var(--color-warning-foreground)]">
            <p className="font-semibold">❌ 有效节点缺失</p>
            <p className="mt-1">节点数据存在但无法解析。请联系管理员。</p>
          </div>
        ) : !vlessUri ? (
          <div className="rounded-md border border-[color:var(--color-warning-border)] bg-[var(--color-warning-muted)] p-3 text-xs text-[var(--color-warning-foreground)]">
            <p className="font-semibold">❌ URI Scheme 缺失</p>
            <p className="mt-1">
              节点 {effectiveNode.name || effectiveNode.address} 缺少 uri_scheme_xhttp 字段。
              请确保 accounts.svc.plus 正确返回 URI scheme 模板。
            </p>
          </div>
        ) : (
          <>
            <div className="flex flex-col gap-4 lg:flex-row">
              <div className="flex h-40 w-40 items-center justify-center overflow-hidden rounded-lg border border-[color:var(--color-surface-border)] bg-[var(--color-surface)]">
                {isGenerating ? (
                  <div className="flex flex-col items-center justify-center gap-2 text-center text-xs text-[var(--color-text-subtle)]">
                    <QrCode className="h-6 w-6 opacity-60" />
                    <span>{copy.generating}</span>
                  </div>
                ) : generationError ? (
                  <div className="px-4 text-center text-xs text-[var(--color-text-subtle)]">{generationError}</div>
                ) : qrDataUrl ? (
                  <Image
                    src={qrDataUrl}
                    alt={copy.qrAlt}
                    width={160}
                    height={160}
                    unoptimized
                    className="h-full w-full object-contain"
                  />
                ) : null}
              </div>

              <div className="flex flex-1 flex-col gap-2 text-xs text-[var(--color-text-subtle)]">
                <div className="rounded-[var(--radius-lg)] border border-[color:var(--color-surface-border)] bg-[var(--color-surface-muted)] p-3 text-eyebrow text-[var(--color-text)]">
                  <p className="mb-1 text-eyebrow font-semibold uppercase tracking-wide text-[var(--color-text-subtle)]">{copy.linkLabel}</p>
                  <p className="font-mono text-xs text-[var(--color-text-subtle)]">{copy.linkHelper}</p>
                </div>
              </div>
            </div>

            <div className="flex flex-col gap-2">
              <button
                type="button"
                onClick={handleCopyLink}
                disabled={isDisabled}
                className="inline-flex items-center justify-center gap-2 rounded-md border border-[color:var(--color-primary-border)] px-4 py-2 text-sm font-medium text-[var(--color-primary)] transition-colors hover:border-[color:var(--color-primary)] hover:bg-[var(--color-primary-muted)] disabled:cursor-not-allowed disabled:opacity-60"
              >
                {copied ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
                {copied ? copy.copied : copy.copyLink}
              </button>

              <button
                type="button"
                onClick={handleDownloadQr}
                disabled={!isReady}
                className="inline-flex items-center justify-center gap-2 rounded-md bg-[var(--color-primary)] px-4 py-2 text-sm font-medium text-[var(--color-primary-foreground)] shadow-[var(--shadow-sm)] transition-colors hover:bg-[var(--color-primary-hover)] disabled:cursor-not-allowed disabled:opacity-60 dark:bg-[var(--color-action)] dark:hover:bg-[var(--color-action-hover)]"
              >
                <Download className="h-4 w-4" />
                {copy.downloadQr}
              </button>
            </div>
          </>
        )}
      </div>
    </Card>
  )
}
