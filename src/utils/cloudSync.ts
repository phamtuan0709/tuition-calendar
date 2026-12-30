import {
  DEFAULT_LOCATIONS,
  DEFAULT_NOTIFICATIONS,
  DEFAULT_PAYMENT_METHODS,
  DEFAULT_SUBJECTS,
  DEFAULT_TEMPLATE,
} from '../data/seed'
import type { AppState } from '../types'

export const CLOUD_GIST_FILENAME = 'tuition-calendar-db.json'
const CLOUD_CONFIG_KEY = 'tuition_calendar_cloud_sync_v1'
const LOCAL_UPDATED_AT_KEY = 'tuition_calendar_local_updated_at_v1'

export interface CloudSyncConfig {
  token: string
  gistId: string
  username?: string
  autoSync: boolean
  lastSyncedAt?: string
}

export interface CloudEnvelope {
  version: number
  updatedAt: string
  state: AppState
}

export type SyncStatus = 'disconnected' | 'idle' | 'syncing' | 'synced' | 'error'

export function loadCloudConfig(): CloudSyncConfig | null {
  try {
    const raw = localStorage.getItem(CLOUD_CONFIG_KEY)
    if (!raw) return null
    const parsed = JSON.parse(raw) as Partial<CloudSyncConfig>
    if (!parsed.token || !parsed.gistId) return null
    return {
      token: parsed.token,
      gistId: parsed.gistId,
      username: parsed.username,
      autoSync: parsed.autoSync ?? true,
      lastSyncedAt: parsed.lastSyncedAt,
    }
  } catch {
    return null
  }
}

export function saveCloudConfig(config: CloudSyncConfig): void {
  try {
    localStorage.setItem(CLOUD_CONFIG_KEY, JSON.stringify(config))
  } catch {
    // Ignore storage errors
  }
}

export function clearCloudConfig(): void {
  try {
    localStorage.removeItem(CLOUD_CONFIG_KEY)
  } catch {
    // Ignore storage errors
  }
}

export function getLocalUpdatedAt(): string {
  try {
    return localStorage.getItem(LOCAL_UPDATED_AT_KEY) || ''
  } catch {
    return ''
  }
}

export function setLocalUpdatedAt(iso: string): void {
  try {
    localStorage.setItem(LOCAL_UPDATED_AT_KEY, iso)
  } catch {
    // Ignore storage errors
  }
}

export function normalizeAppState(partial: Partial<AppState> | null | undefined): AppState | null {
  if (!partial || !Array.isArray(partial.students) || !Array.isArray(partial.sessions)) {
    return null
  }
  return {
    students: partial.students,
    sessions: partial.sessions,
    locations:
      Array.isArray(partial.locations) && partial.locations.length > 0
        ? partial.locations
        : DEFAULT_LOCATIONS,
    subjects:
      Array.isArray(partial.subjects) && partial.subjects.length > 0
        ? partial.subjects
        : DEFAULT_SUBJECTS,
    paymentMethods: Array.isArray(partial.paymentMethods)
      ? partial.paymentMethods
      : DEFAULT_PAYMENT_METHODS,
    template: { ...DEFAULT_TEMPLATE, ...(partial.template ?? {}) },
    notifications: { ...DEFAULT_NOTIFICATIONS, ...(partial.notifications ?? {}) },
    payments: partial.payments ?? {},
  }
}

function ghHeaders(token: string, extra?: Record<string, string>): HeadersInit {
  return {
    Accept: 'application/vnd.github+json',
    Authorization: `Bearer ${token.trim()}`,
    'Content-Type': 'application/json',
    ...extra,
  }
}

async function formatGitHubError(res: Response, actionLabel: string): Promise<string> {
  let detail = ''
  try {
    const body = (await res.json()) as { message?: string }
    if (body?.message) detail = body.message
  } catch {
    // Ignore non-JSON body
  }
  if (res.status === 403) {
    const lower = detail.toLowerCase()
    if (lower.includes('rate limit') || lower.includes('secondary')) {
      return `${actionLabel}: GitHub tạm giới hạn tốc độ (403). Đợi khoảng 1–2 phút rồi thử lại.`
    }
    return `${actionLabel}: Bị từ chối quyền (403 — ${detail || 'kiểm tra lại quyền gist của Token'}).`
  }
  return `${actionLabel} (HTTP ${res.status}${detail ? `: ${detail}` : ''}).`
}

interface GitHubGistFile {
  filename?: string
  content?: string
  truncated?: boolean
  raw_url?: string
}

interface GitHubGistResponse {
  id: string
  updated_at?: string
  files?: Record<string, GitHubGistFile>
}

async function extractEnvelopeFromGist(
  gist: GitHubGistResponse,
): Promise<CloudEnvelope | null> {
  const file = gist.files?.[CLOUD_GIST_FILENAME]
  if (!file) return null
  let rawText = file.content ?? ''
  if (file.truncated && file.raw_url) {
    const res = await fetch(file.raw_url)
    if (res.ok) rawText = await res.text()
  }
  if (!rawText.trim()) return null
  const parsed = JSON.parse(rawText) as Partial<CloudEnvelope> & Partial<AppState>
  if (parsed.state) {
    const normalized = normalizeAppState(parsed.state)
    if (!normalized) return null
    return {
      version: parsed.version ?? 1,
      updatedAt: parsed.updatedAt || gist.updated_at || new Date().toISOString(),
      state: normalized,
    }
  }
  const direct = normalizeAppState(parsed)
  if (!direct) return null
  return {
    version: 1,
    updatedAt: gist.updated_at || new Date().toISOString(),
    state: direct,
  }
}

export async function connectGitHubGist(
  tokenInput: string,
  currentState: AppState,
  manualGistId?: string,
): Promise<{
  config: CloudSyncConfig
  remoteEnvelope: CloudEnvelope | null
  createdNew: boolean
}> {
  const token = tokenInput.trim()
  if (!token) throw new Error('Vui lòng nhập GitHub Token.')

  const userRes = await fetch('https://api.github.com/user', {
    headers: ghHeaders(token),
  })
  if (!userRes.ok) {
    throw new Error('Token không hợp lệ hoặc đã hết hạn. Hãy kiểm tra lại quyền gist.')
  }
  const userJson = (await userRes.json()) as { login?: string }
  const username = userJson.login || 'github'

  const cleanManualId = manualGistId?.trim()
  if (cleanManualId) {
    const gRes = await fetch(`https://api.github.com/gists/${encodeURIComponent(cleanManualId)}`, {
      headers: ghHeaders(token),
    })
    if (!gRes.ok) {
      throw new Error('Không tìm thấy Gist ID này hoặc Token không có quyền truy cập.')
    }
    const gist = (await gRes.json()) as GitHubGistResponse
    const remoteEnvelope = await extractEnvelopeFromGist(gist)
    return {
      config: {
        token,
        gistId: gist.id,
        username,
        autoSync: true,
        lastSyncedAt: new Date().toISOString(),
      },
      remoteEnvelope,
      createdNew: false,
    }
  }

  const listRes = await fetch('https://api.github.com/gists?per_page=60', {
    headers: ghHeaders(token),
  })
  if (!listRes.ok) {
    throw new Error('Token thiếu quyền đọc/ghi Gist (hãy tick ô "gist" khi tạo token).')
  }
  const gists = (await listRes.json()) as GitHubGistResponse[]
  const matched = gists.find((g) => Boolean(g.files && g.files[CLOUD_GIST_FILENAME]))

  if (matched) {
    const fullRes = await fetch(`https://api.github.com/gists/${matched.id}`, {
      headers: ghHeaders(token),
    })
    if (!fullRes.ok) throw new Error('Không thể tải dữ liệu từ Gist.')
    const fullGist = (await fullRes.json()) as GitHubGistResponse
    const remoteEnvelope = await extractEnvelopeFromGist(fullGist)
    return {
      config: {
        token,
        gistId: fullGist.id,
        username,
        autoSync: true,
        lastSyncedAt: new Date().toISOString(),
      },
      remoteEnvelope,
      createdNew: false,
    }
  }

  const nowIso = new Date().toISOString()
  const envelope: CloudEnvelope = {
    version: 1,
    updatedAt: nowIso,
    state: currentState,
  }
  const createRes = await fetch('https://api.github.com/gists', {
    method: 'POST',
    headers: ghHeaders(token),
    body: JSON.stringify({
      description: 'Lớp Học Số — Private Cloud Database (tuition-calendar)',
      public: false,
      files: {
        [CLOUD_GIST_FILENAME]: {
          content: JSON.stringify(envelope, null, 2),
        },
      },
    }),
  })
  if (!createRes.ok) {
    throw new Error('Không thể tạo Private Gist. Hãy chắc chắn Token có quyền "gist".')
  }
  const created = (await createRes.json()) as GitHubGistResponse
  return {
    config: {
      token,
      gistId: created.id,
      username,
      autoSync: true,
      lastSyncedAt: nowIso,
    },
    remoteEnvelope: envelope,
    createdNew: true,
  }
}

export async function pullFromCloudGist(
  token: string,
  gistId: string,
  etag?: string,
): Promise<{ notModified: true; etag?: string } | { notModified: false; envelope: CloudEnvelope | null; etag?: string }> {
  const res = await fetch(`https://api.github.com/gists/${encodeURIComponent(gistId)}`, {
    headers: ghHeaders(token, etag ? { 'If-None-Match': etag } : undefined),
    cache: 'no-store',
  })
  if (res.status === 304) {
    return { notModified: true, etag }
  }
  if (!res.ok) {
    throw new Error(await formatGitHubError(res, 'Không thể tải dữ liệu Cloud'))
  }
  const nextEtag = res.headers.get('etag') || undefined
  const gist = (await res.json()) as GitHubGistResponse
  const envelope = await extractEnvelopeFromGist(gist)
  return { notModified: false, envelope, etag: nextEtag }
}

export async function pushToCloudGist(
  token: string,
  gistId: string,
  state: AppState,
  updatedAt: string,
): Promise<string | undefined> {
  const envelope: CloudEnvelope = {
    version: 1,
    updatedAt,
    state,
  }
  const res = await fetch(`https://api.github.com/gists/${encodeURIComponent(gistId)}`, {
    method: 'PATCH',
    headers: ghHeaders(token),
    body: JSON.stringify({
      files: {
        [CLOUD_GIST_FILENAME]: {
          content: JSON.stringify(envelope),
        },
      },
    }),
  })
  if (!res.ok) {
    throw new Error(await formatGitHubError(res, 'Không thể đồng bộ lên Cloud'))
  }
  return res.headers.get('etag') || undefined
}

export type PairingMode = 'push' | 'pull'

export function encodePairingCode(
  token: string,
  gistId: string,
  mode: PairingMode = 'pull',
): string {
  const payload = JSON.stringify({ t: token, g: gistId, m: mode })
  return btoa(unescape(encodeURIComponent(payload)))
}

export function decodePairingCode(
  rawInput: string,
): { token: string; gistId: string; mode: PairingMode } | null {
  let clean = rawInput.trim()
  if (!clean) return null
  const hashIdx = clean.indexOf('#sync=')
  if (hashIdx !== -1) {
    clean = clean.slice(hashIdx + '#sync='.length)
  }
  try {
    const decoded = decodeURIComponent(clean)
    const jsonStr = decodeURIComponent(escape(atob(decoded)))
    const parsed = JSON.parse(jsonStr) as { t?: string; g?: string; m?: string }
    if (parsed.t && parsed.g) {
      return {
        token: parsed.t,
        gistId: parsed.g,
        mode: parsed.m === 'push' ? 'push' : 'pull',
      }
    }
  } catch {
    return null
  }
  return null
}

export function encodePairingHash(
  token: string,
  gistId: string,
  mode: PairingMode = 'pull',
): string {
  return `#sync=${encodeURIComponent(encodePairingCode(token, gistId, mode))}`
}

export function parsePairingHashFromUrl(): {
  token: string
  gistId: string
  mode: PairingMode
} | null {
  if (typeof window === 'undefined') return null
  const hash = window.location.hash || ''
  if (!hash.startsWith('#sync=')) return null
  const result = decodePairingCode(hash)
  if (result) {
    window.history.replaceState(null, '', window.location.pathname + window.location.search)
  }
  return result
}
