import type { SVGProps } from 'react'

/**
 * 品牌标识图标。
 *
 * lucide-react v1 起移除了全部品牌图标（商标原因），因此这里内置所需的标识路径。
 * 导出名与参数沿用 lucide 的用法（className / size / aria-hidden 直接透传），
 * 调用处无需改动，只需把导入来源从 'lucide-react' 换成本模块。
 */
type BrandIconProps = SVGProps<SVGSVGElement> & { size?: number | string }

function BrandIcon({ size = 24, children, ...props }: BrandIconProps) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 24 24"
      width={size}
      height={size}
      fill="currentColor"
      {...props}
    >
      {children}
    </svg>
  )
}

export function Github(props: BrandIconProps) {
  return (
    <BrandIcon {...props}>
      <path d="M12 .5C5.37.5 0 5.87 0 12.5c0 5.3 3.44 9.8 8.21 11.39.6.11.82-.26.82-.58 0-.29-.01-1.24-.02-2.25-3.34.73-4.04-1.42-4.04-1.42-.55-1.39-1.34-1.76-1.34-1.76-1.09-.75.08-.73.08-.73 1.21.09 1.84 1.24 1.84 1.24 1.07 1.83 2.81 1.3 3.5.99.11-.78.42-1.31.76-1.61-2.67-.3-5.47-1.33-5.47-5.93 0-1.31.47-2.38 1.24-3.22-.13-.3-.54-1.52.11-3.18 0 0 1.01-.32 3.3 1.23a11.5 11.5 0 0 1 6.01 0c2.29-1.55 3.3-1.23 3.3-1.23.65 1.66.24 2.88.12 3.18.77.84 1.23 1.91 1.23 3.22 0 4.61-2.8 5.63-5.48 5.92.43.37.81 1.1.81 2.22 0 1.61-.01 2.9-.01 3.29 0 .32.21.7.83.58A12.01 12.01 0 0 0 24 12.5C24 5.87 18.63.5 12 .5Z" />
    </BrandIcon>
  )
}

export function Apple(props: BrandIconProps) {
  return (
    <BrandIcon {...props}>
      <path d="M17.05 12.54c-.03-2.55 2.08-3.78 2.18-3.84-1.19-1.74-3.04-1.98-3.7-2-1.57-.16-3.07.93-3.87.93-.8 0-2.04-.91-3.35-.89-1.72.03-3.31 1-4.2 2.54-1.8 3.12-.46 7.74 1.29 10.27.86 1.24 1.88 2.63 3.22 2.58 1.29-.05 1.78-.83 3.34-.83 1.56 0 2 .83 3.36.8 1.39-.02 2.27-1.26 3.12-2.5.98-1.43 1.39-2.82 1.41-2.89-.03-.01-2.77-1.06-2.8-4.16ZM14.5 6.86c.71-.86 1.19-2.06 1.06-3.26-1.02.04-2.26.68-2.99 1.54-.66.76-1.23 1.98-1.08 3.15 1.14.09 2.3-.58 3.01-1.43Z" />
    </BrandIcon>
  )
}

/**
 * XWork 官方 2x2 对角互锁母体标识 (Official Master Mark)
 */
export function XWorkLogoMark({ size = 24, className, ...props }: BrandIconProps) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 32 32"
      width={size}
      height={size}
      fill="none"
      className={className}
      {...props}
    >
      <rect width="32" height="32" rx="8" fill="#0F172A" />
      <rect x="5" y="5" width="9.5" height="9.5" rx="2.5" fill="#FFFFFF" />
      <rect x="17.5" y="5" width="9.5" height="9.5" rx="2.5" fill="#38BDF8" />
      <rect x="5" y="17.5" width="9.5" height="9.5" rx="2.5" fill="#38BDF8" />
      <rect x="17.5" y="17.5" width="9.5" height="9.5" rx="2.5" fill="#FFFFFF" />
    </svg>
  )
}

