import QRCode from 'qrcode'
import {
  Check,
  Cloud,
  CloudDownload,
  CloudOff,
  CloudUpload,
  ExternalLink,
  Eye,
  EyeOff,
  KeyRound,
  LogOut,
  QrCode,
  RefreshCw,
  ShieldCheck,
  X,
} from 'lucide-react'
import { useEffect, useState } from 'react'
import {
  encodePairingHash,
  type CloudSyncConfig,
  type SyncStatus,
} from '../utils/cloudSync'

interface CloudSyncModalProps {
  isOpen: boolean
  config: CloudSyncConfig | null
  syncStatus: SyncStatus
  syncError: string | null
  onConnect: (token: string, manualGistId?: string) => Promise<void>
  onPullNow: () => Promise<void>
  onPushNow: () => Promise<void>
  onToggleAutoSync: (enabled: boolean) => void
  onDisconnect: () => void
  onClose: () => void
}

const GITHUB_TOKEN_CREATE_URL =
  'https://github.com/settings/tokens/new?scopes=gist&description=LopHocSo-CloudSync'

export function CloudSyncModal({
  isOpen,
  config,
  syncStatus,
  syncError,
  onConnect,
  onPullNow,
  onPushNow,
  onToggleAutoSync,
  onDisconnect,
  onClose,
}: CloudSyncModalProps) {
  const [tokenInput, setTokenInput] = useState('')
  const [gistIdInput, setGistIdInput] = useState('')
  const [showToken, setShowToken] = useState(false)
  const [showManualId, setShowManualId] = useState(false)
  const [showPairQr, setShowPairQr] = useState(false)
  const [pairQrUrl, setPairQrUrl] = useState('')
  const [busy, setBusy] = useState(false)
  const [localError, setLocalError] = useState<string | null>(null)
  const [copiedPair, setCopiedPair] = useState(false)

  useEffect(() => {
    if (!showPairQr || !config) return
    const base = `${window.location.origin}${window.location.pathname}`
    const fullPairUrl = `${base}${encodePairingHash(config.token, config.gistId)}`
    let active = true
    QRCode.toDataURL(fullPairUrl, {
      width: 240,
      margin: 1,
      color: { dark: '#0f172a', light: '#ffffff' },
    })
      .then((url) => {
        if (active) setPairQrUrl(url)
      })
      .catch(() => {})
    return () => {
      active = false
    }
  }, [showPairQr, config])

  if (!isOpen) return null

  const handleConnectSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setLocalError(null)
    setBusy(true)
    try {
      await onConnect(tokenInput, gistIdInput)
      setTokenInput('')
      setGistIdInput('')
    } catch (err) {
      setLocalError(err instanceof Error ? err.message : 'Kết nối thất bại.')
    } finally {
      setBusy(false)
    }
  }

  const handleCopyPairLink = async () => {
    if (!config) return
    const base = `${window.location.origin}${window.location.pathname}`
    const fullPairUrl = `${base}${encodePairingHash(config.token, config.gistId)}`
    try {
      await navigator.clipboard.writeText(fullPairUrl)
      setCopiedPair(true)
      window.setTimeout(() => setCopiedPair(false), 2200)
    } catch {
      window.prompt('Link ghép nối riêng tư (chỉ dùng cho máy của bạn):', fullPairUrl)
    }
  }

  const formatSyncTime = (iso?: string) => {
    if (!iso) return 'Chưa đồng bộ'
    const d = new Date(iso)
    if (Number.isNaN(d.getTime())) return 'Vừa xong'
    const pad = (n: number) => String(n).padStart(2, '0')
    return `${pad(d.getHours())}:${pad(d.getMinutes())} • ${pad(d.getDate())}/${pad(d.getMonth() + 1)}`
  }

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-900/45 backdrop-blur-[1px] flex items-end sm:items-center justify-center animate-backdrop-in"
      onClick={onClose}
    >
      <div
        className="bg-white rounded-t-3xl sm:rounded-2xl shadow-2xl w-full sm:max-w-md max-h-[90dvh] flex flex-col overflow-hidden animate-sheet-up"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="sm:hidden flex justify-center pt-2.5 pb-0.5 shrink-0">
          <div className="w-10 h-1 rounded-full bg-slate-300" />
        </div>

        <div className="flex items-center justify-between px-5 py-3.5 border-b border-slate-100 shrink-0">
          <div className="flex items-center gap-2">
            <Cloud className="w-5 h-5 text-indigo-600" />
            <h2 className="text-base font-bold text-slate-900">
              Cloud DB (Private GitHub Gist)
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-full text-slate-400 hover:bg-slate-100 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto px-5 py-4 space-y-4">
          {(localError || syncError) && (
            <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-xs font-semibold text-rose-700">
              {localError || syncError}
            </div>
          )}

          {!config ? (
            <form id="cloud-connect-form" onSubmit={handleConnectSubmit} className="space-y-4">
              <div className="p-3.5 rounded-2xl bg-indigo-50/70 border border-indigo-100 space-y-2 text-xs text-slate-700">
                <div className="font-bold text-indigo-900 flex items-center gap-1.5">
                  <ShieldCheck className="w-4 h-4 text-indigo-600" />
                  Đồng bộ riêng tư giữa điện thoại &amp; máy tính
                </div>
                <p className="leading-relaxed">
                  Dữ liệu được lưu vào <strong>Secret Gist riêng tư</strong> trên tài khoản GitHub
                  của bạn (<code className="font-bold">tuition-calendar-db.json</code>). Token chỉ
                  lưu trên thiết bị của bạn, không gửi qua server trung gian.
                </p>
                <a
                  href={GITHUB_TOKEN_CREATE_URL}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-xs transition"
                >
                  <ExternalLink className="w-3.5 h-3.5" />
                  Bước 1: Tạo GitHub Token (quyền gist)
                </a>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Bước 2: Dán GitHub Token (ghp_...)
                </label>
                <div className="relative">
                  <KeyRound className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type={showToken ? 'text' : 'password'}
                    required
                    value={tokenInput}
                    onChange={(e) => setTokenInput(e.target.value)}
                    placeholder="ghp_xxxxxxxxxxxxxxxxxxxx"
                    className="w-full pl-9 pr-10 py-2.5 text-sm border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500/25 focus:border-indigo-500"
                  />
                  <button
                    type="button"
                    onClick={() => setShowToken((v) => !v)}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 p-1 cursor-pointer"
                  >
                    {showToken ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
                <p className="text-[11px] text-slate-500 mt-1">
                  App tự động tìm đúng file <code>tuition-calendar-db.json</code> trên tài khoản của
                  bạn (hoặc tự tạo mới nếu chưa có).
                </p>
              </div>

              <div>
                <button
                  type="button"
                  onClick={() => setShowManualId((v) => !v)}
                  className="text-xs font-semibold text-slate-500 hover:text-indigo-600 cursor-pointer"
                >
                  {showManualId ? 'Ẩn Gist ID thủ công' : '+ Nhập Gist ID thủ công (không bắt buộc)'}
                </button>
                {showManualId && (
                  <input
                    type="text"
                    value={gistIdInput}
                    onChange={(e) => setGistIdInput(e.target.value)}
                    placeholder="Để trống để tự tìm..."
                    className="mt-1.5 w-full px-3 py-2 text-sm border border-slate-200 rounded-xl"
                  />
                )}
              </div>
            </form>
          ) : (
            <div className="space-y-4">
              <div className="p-4 rounded-2xl bg-emerald-50/70 border border-emerald-200 space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="w-2.5 h-2.5 rounded-full bg-emerald-500" />
                    <span className="text-sm font-bold text-emerald-900">
                      Đã kết nối @{config.username || 'github'}
                    </span>
                  </div>
                  <a
                    href={`https://gist.github.com/${config.username || ''}/${config.gistId}`}
                    target="_blank"
                    rel="noreferrer"
                    className="text-xs font-semibold text-emerald-700 hover:underline inline-flex items-center gap-1"
                  >
                    Mở Gist <ExternalLink className="w-3 h-3" />
                  </a>
                </div>
                <div className="text-xs text-emerald-800 flex items-center justify-between">
                  <span>Đồng bộ gần nhất:</span>
                  <strong>{formatSyncTime(config.lastSyncedAt)}</strong>
                </div>
              </div>

              <div className="flex items-center justify-between p-3.5 rounded-2xl bg-slate-50 border border-slate-200">
                <div>
                  <div className="text-sm font-bold text-slate-900">Tự động đồng bộ</div>
                  <div className="text-xs text-slate-500">
                    Tự lưu Cloud sau khi sửa &amp; tự tải khi mở lại app
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => onToggleAutoSync(!config.autoSync)}
                  className={`w-12 h-7 rounded-full transition relative cursor-pointer shrink-0 ${
                    config.autoSync ? 'bg-indigo-600' : 'bg-slate-300'
                  }`}
                >
                  <span
                    className={`w-5 h-5 rounded-full bg-white shadow-sm absolute top-1 transition-all ${
                      config.autoSync ? 'left-6' : 'left-1'
                    }`}
                  />
                </button>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  disabled={syncStatus === 'syncing'}
                  onClick={() => void onPullNow()}
                  className="py-2.5 px-3 rounded-xl text-xs font-bold bg-indigo-50 hover:bg-indigo-100 text-indigo-700 border border-indigo-200 inline-flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-60"
                >
                  {syncStatus === 'syncing' ? (
                    <RefreshCw className="w-4 h-4 animate-spin" />
                  ) : (
                    <CloudDownload className="w-4 h-4" />
                  )}
                  Tải từ Cloud về
                </button>
                <button
                  type="button"
                  disabled={syncStatus === 'syncing'}
                  onClick={() => void onPushNow()}
                  className="py-2.5 px-3 rounded-xl text-xs font-bold bg-indigo-600 hover:bg-indigo-700 text-white inline-flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-60"
                >
                  {syncStatus === 'syncing' ? (
                    <RefreshCw className="w-4 h-4 animate-spin" />
                  ) : (
                    <CloudUpload className="w-4 h-4" />
                  )}
                  Đẩy lên Cloud
                </button>
              </div>

              <div className="p-3.5 rounded-2xl border border-slate-200 space-y-2.5">
                <button
                  type="button"
                  onClick={() => setShowPairQr((v) => !v)}
                  className="w-full flex items-center justify-between text-left cursor-pointer"
                >
                  <div className="flex items-center gap-2">
                    <QrCode className="w-4 h-4 text-indigo-600" />
                    <div>
                      <div className="text-xs font-bold text-slate-900">
                        Ghép nối nhanh sang điện thoại / máy khác
                      </div>
                      <div className="text-[11px] text-slate-500">
                        Quét QR để đăng nhập Cloud luôn không cần gõ Token
                      </div>
                    </div>
                  </div>
                </button>

                {showPairQr && (
                  <div className="pt-2 border-t border-slate-100 flex flex-col items-center gap-2.5 animate-expand-in">
                    <div className="text-[11px] text-amber-800 bg-amber-50 border border-amber-200 rounded-xl px-3 py-2 text-center">
                      Mã QR này chứa Token đồng bộ cá nhân — <strong>chỉ quét trên máy của bạn</strong>,
                      không gửi cho người lạ.
                    </div>
                    {pairQrUrl && (
                      <img
                        src={pairQrUrl}
                        alt="QR ghép nối thiết bị"
                        className="w-44 h-44 rounded-xl border border-slate-200 p-1.5 bg-white"
                      />
                    )}
                    <button
                      type="button"
                      onClick={() => void handleCopyPairLink()}
                      className="px-3.5 py-2 rounded-xl text-xs font-bold bg-slate-100 hover:bg-slate-200 text-slate-800 inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      {copiedPair ? (
                        <>
                          <Check className="w-3.5 h-3.5 text-emerald-600" /> Đã copy link ghép nối!
                        </>
                      ) : (
                        'Copy link ghép nối riêng tư'
                      )}
                    </button>
                  </div>
                )}
              </div>

              <button
                type="button"
                onClick={() => {
                  if (window.confirm('Ngắt kết nối Cloud trên thiết bị này? (Dữ liệu máy vẫn giữ nguyên)')) {
                    onDisconnect()
                  }
                }}
                className="w-full py-2.5 rounded-xl text-xs font-semibold text-rose-600 bg-rose-50 hover:bg-rose-100 inline-flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <LogOut className="w-3.5 h-3.5" /> Ngắt kết nối Cloud trên máy này
              </button>
            </div>
          )}
        </div>

        <div className="px-5 py-3.5 border-t border-slate-100 bg-white flex items-center gap-2.5 shrink-0 safe-bottom-nav">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2.5 rounded-xl text-sm font-semibold bg-slate-100 text-slate-700 cursor-pointer"
          >
            Đóng
          </button>
          {!config ? (
            <button
              type="submit"
              form="cloud-connect-form"
              disabled={busy}
              className="flex-1 py-2.5 rounded-xl text-sm font-bold bg-indigo-600 hover:bg-indigo-700 text-white cursor-pointer disabled:opacity-60 inline-flex items-center justify-center gap-1.5"
            >
              {busy ? (
                <>
                  <RefreshCw className="w-4 h-4 animate-spin" /> Đang kết nối...
                </>
              ) : (
                <>
                  <Cloud className="w-4 h-4" /> Kết nối Cloud Gist
                </>
              )}
            </button>
          ) : (
            <button
              type="button"
              onClick={onClose}
              className="flex-1 py-2.5 rounded-xl text-sm font-bold bg-emerald-600 hover:bg-emerald-700 text-white cursor-pointer inline-flex items-center justify-center gap-1.5"
            >
              {syncStatus === 'error' ? (
                <>
                  <CloudOff className="w-4 h-4" /> Có lỗi đồng bộ
                </>
              ) : (
                <>
                  <Check className="w-4 h-4" /> Sẵn sàng đồng bộ
                </>
              )}
            </button>
          )}
        </div>
      </div>
    </div>
  )
}
