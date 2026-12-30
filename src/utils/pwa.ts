export interface AppIconPreset {
  id: string
  label: string
  from: string
  to: string
  accent: string
  emoji?: string
}

export const APP_ICON_PRESETS: AppIconPreset[] = [
  { id: 'indigo', label: 'Xanh tím', from: '#4f46e5', to: '#2563eb', accent: '#10b981' },
  { id: 'emerald', label: 'Xanh ngọc', from: '#059669', to: '#0d9488', accent: '#f59e0b' },
  { id: 'rose', label: 'Hồng đỏ', from: '#e11d48', to: '#db2777', accent: '#f59e0b' },
  { id: 'amber', label: 'Cam vàng', from: '#ea580c', to: '#d97706', accent: '#10b981' },
  { id: 'slate', label: 'Đen tối giản', from: '#1e293b', to: '#0f172a', accent: '#38bdf8' },
  { id: 'violet', label: 'Tím dịu', from: '#7c3aed', to: '#9333ea', accent: '#10b981' },
]

export function renderPresetIconDataUrl(preset: AppIconPreset, size = 512): string {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 512 512">
    <defs>
      <linearGradient id="bg" x1="0%" y1="0%" x2="100%" y2="100%">
        <stop offset="0%" stop-color="${preset.from}" />
        <stop offset="100%" stop-color="${preset.to}" />
      </linearGradient>
    </defs>
    <rect width="512" height="512" rx="112" fill="url(#bg)" />
    <rect x="92" y="116" width="328" height="300" rx="44" fill="#ffffff" />
    <path d="M92 160 C92 135.7 111.7 116 136 116 L376 116 C400.3 116 420 135.7 420 160 L420 206 L92 206 Z" fill="#e2e8f0" />
    <rect x="156" y="78" width="32" height="72" rx="16" fill="#ffffff" />
    <rect x="324" y="78" width="32" height="72" rx="16" fill="#ffffff" />
    <rect x="136" y="242" width="56" height="44" rx="12" fill="#cbd5e1" />
    <rect x="228" y="242" width="56" height="44" rx="12" fill="#cbd5e1" />
    <rect x="320" y="242" width="56" height="44" rx="12" fill="${preset.from}" />
    <rect x="136" y="316" width="56" height="44" rx="12" fill="#e2e8f0" />
    <rect x="228" y="316" width="56" height="44" rx="12" fill="${preset.from}" />
    <circle cx="378" cy="366" r="68" fill="${preset.accent}" stroke="#ffffff" stroke-width="14" />
    <path d="M348 366 L369 387 L410 344" fill="none" stroke="#ffffff" stroke-width="18" stroke-linecap="round" stroke-linejoin="round" />
  </svg>`
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`
}

export function svgDataUrlToPngDataUrl(svgDataUrl: string, size = 512): Promise<string> {
  return new Promise((resolve) => {
    const img = new Image()
    img.onload = () => {
      const canvas = document.createElement('canvas')
      canvas.width = size
      canvas.height = size
      const ctx = canvas.getContext('2d')
      if (!ctx) {
        resolve(svgDataUrl)
        return
      }
      ctx.drawImage(img, 0, 0, size, size)
      resolve(canvas.toDataURL('image/png'))
    }
    img.onerror = () => resolve(svgDataUrl)
    img.src = svgDataUrl
  })
}

export function cropImageToSquareAppIcon(file: File, size = 512): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onerror = () => reject(new Error('Không đọc được ảnh'))
    reader.onload = () => {
      const src = String(reader.result || '')
      const img = new Image()
      img.onerror = () => reject(new Error('File ảnh không hợp lệ'))
      img.onload = () => {
        const minSide = Math.min(img.width, img.height)
        const sx = (img.width - minSide) / 2
        const sy = (img.height - minSide) / 2

        const canvas = document.createElement('canvas')
        canvas.width = size
        canvas.height = size
        const ctx = canvas.getContext('2d')
        if (!ctx) {
          resolve(src)
          return
        }
        ctx.fillStyle = '#ffffff'
        ctx.fillRect(0, 0, size, size)
        ctx.drawImage(img, sx, sy, minSide, minSide, 0, 0, size, size)
        resolve(canvas.toDataURL('image/png'))
      }
      img.src = src
    }
    reader.readAsDataURL(file)
  })
}

let activeManifestBlobUrl: string | null = null

export function applyAppIdentityToDocument(appName: string, appIconDataUrl?: string): void {
  const cleanName = appName.trim() || 'Lớp Học Số'
  document.title = `${cleanName} — Lịch Dạy & Học Phí`

  const appleTitle = document.querySelector<HTMLMetaElement>(
    'meta[name="apple-mobile-web-app-title"]',
  )
  if (appleTitle) appleTitle.content = cleanName

  const iconHref = appIconDataUrl?.trim() || './favicon.svg'
  const appleIconHref = appIconDataUrl?.trim() || './apple-touch-icon.png'

  let favicon = document.querySelector<HTMLLinkElement>('link[rel="icon"]')
  if (!favicon) {
    favicon = document.createElement('link')
    favicon.rel = 'icon'
    document.head.appendChild(favicon)
  }
  favicon.type = iconHref.startsWith('data:image/png') ? 'image/png' : 'image/svg+xml'
  favicon.href = iconHref

  let appleIcon = document.querySelector<HTMLLinkElement>('link[rel="apple-touch-icon"]')
  if (!appleIcon) {
    appleIcon = document.createElement('link')
    appleIcon.rel = 'apple-touch-icon'
    document.head.appendChild(appleIcon)
  }
  appleIcon.href = appleIconHref

  const manifestLink = document.querySelector<HTMLLinkElement>('link[rel="manifest"]')
  if (!manifestLink) return

  if (!appIconDataUrl?.trim() && cleanName === 'Lớp Học Số') {
    if (activeManifestBlobUrl) {
      URL.revokeObjectURL(activeManifestBlobUrl)
      activeManifestBlobUrl = null
    }
    manifestLink.href = './manifest.webmanifest'
    return
  }

  const baseUrl = new URL('./', window.location.href).href
  const manifestObj = {
    name: `${cleanName} — Lịch Dạy & Học Phí`,
    short_name: cleanName,
    description: 'Quản lý lịch dạy 30 phút và xuất phiếu thông báo học phí',
    start_url: baseUrl,
    scope: baseUrl,
    display: 'standalone',
    orientation: 'portrait',
    background_color: '#f8fafc',
    theme_color: '#4f46e5',
    lang: 'vi',
    icons: appIconDataUrl?.trim()
      ? [
          {
            src: appIconDataUrl,
            sizes: '512x512',
            type: 'image/png',
            purpose: 'any maskable',
          },
        ]
      : [
          {
            src: new URL('./icon-192.png', window.location.href).href,
            sizes: '192x192',
            type: 'image/png',
            purpose: 'any maskable',
          },
          {
            src: new URL('./icon-512.png', window.location.href).href,
            sizes: '512x512',
            type: 'image/png',
            purpose: 'any maskable',
          },
        ],
  }

  if (activeManifestBlobUrl) {
    URL.revokeObjectURL(activeManifestBlobUrl)
  }
  const blob = new Blob([JSON.stringify(manifestObj)], {
    type: 'application/manifest+json',
  })
  activeManifestBlobUrl = URL.createObjectURL(blob)
  manifestLink.href = activeManifestBlobUrl
}

export function registerPwaServiceWorker(): void {
  if (typeof window === 'undefined' || !('serviceWorker' in navigator)) return
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('./sw.js').catch(() => {})
  })
}
