'use client'

import { usePathname } from 'next/navigation'
import { useEffect } from 'react'
import { create } from 'zustand'

export type Language = 'en' | 'zh'

type LanguageState = {
  language: Language
  setLanguage: (lang: Language) => void
  hydrateLanguage: () => void
}

const STORAGE_KEY = 'cloudnative-suite.language'

function detectPreferredLanguage(): Language {
  if (typeof window === 'undefined') {
    return 'zh'
  }

  const stored = window.localStorage.getItem(STORAGE_KEY)
  if (stored === 'en' || stored === 'zh') {
    return stored
  }

  const [primaryLocale] = window.navigator.languages?.length
    ? window.navigator.languages
    : [window.navigator.language]

  if (typeof primaryLocale === 'string') {
    const normalized = primaryLocale.toLowerCase()
    if (normalized.startsWith('en')) {
      return 'en'
    }
    if (normalized.startsWith('zh')) {
      return 'zh'
    }
  }

  return 'zh'
}

function isEnglishPathname(pathname: string | null | undefined): boolean {
  return pathname === '/en' || Boolean(pathname?.startsWith('/en/'))
}

function syncDocumentLanguage(language: Language) {
  if (typeof document === 'undefined') {
    return
  }

  document.documentElement.lang = language
  document.documentElement.dataset.language = language
}

export const useLanguageStore = create<LanguageState>((set) => ({
  // Keep the server and the first client render deterministic. The persisted
  // browser preference is applied by LanguageProvider after hydration.
  language: 'zh',
  setLanguage: (language) => {
    if (typeof window !== 'undefined') {
      window.localStorage.setItem(STORAGE_KEY, language)
    }
    syncDocumentLanguage(language)
    set({ language })
  },
  hydrateLanguage: () => {
    const preferred = detectPreferredLanguage()
    syncDocumentLanguage(preferred)
    set({ language: preferred })
  },
}))

export function LanguageProvider({ children }: { children: React.ReactNode }) {
  const pathname = usePathname()
  const routeForcesEnglish = isEnglishPathname(pathname)
  const storeLanguage = useLanguageStore((state) => state.language)
  const hydrateLanguage = useLanguageStore((state) => state.hydrateLanguage)
  const language: Language = routeForcesEnglish ? 'en' : storeLanguage

  useEffect(() => {
    if (routeForcesEnglish) {
      syncDocumentLanguage('en')
      useLanguageStore.setState({ language: 'en' })
      return
    }
    hydrateLanguage()
  }, [routeForcesEnglish, hydrateLanguage])

  useEffect(() => {
    syncDocumentLanguage(language)
  }, [language])

  return children
}

export function useLanguage() {
  const pathname = usePathname()
  const storeLanguage = useLanguageStore((state) => state.language)
  const setLanguage = useLanguageStore((state) => state.setLanguage)
  const language: Language = isEnglishPathname(pathname) ? 'en' : storeLanguage
  return { language, setLanguage }
}
