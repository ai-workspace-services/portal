import type { DirListing } from './types'
import fallbackOfflinePackage from '../../../public/_build/offline-package.json'

const OFFLINE_PACKAGE_URL = 'https://dl.svc.plus/dl-index/offline-package-manifest.json'

/**
 * Fetch the offline-package download listings
 */
async function fetchOfflinePackageListings(options?: { useCache?: boolean }): Promise<DirListing[]> {
  try {
    const response = await fetch(OFFLINE_PACKAGE_URL, {
      // 同 artifacts 清单：默认缓存一小时，避免每次渲染都回源 dl.svc.plus。
      next: { revalidate: options?.useCache === false ? 0 : 3600 },
    })

    if (!response.ok) {
      throw new Error(`Failed to fetch offline-package data: ${response.statusText}`)
    }

    const data: DirListing[] = await response.json()
    return data
  } catch (error) {
    console.error('Error fetching offline-package listings:', error)
    // Return local fallback data
    return fallbackOfflinePackage as DirListing[]
  }
}

/**
 * Retrieve offline-package listings on demand.
 * Data is fetched dynamically so updates are reflected without a deploy.
 */
export async function getOfflinePackageListings(): Promise<DirListing[]> {
  return fetchOfflinePackageListings()
}
