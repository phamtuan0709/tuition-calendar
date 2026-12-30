import QRCode from 'qrcode'
import {
  Check,
  Copy,
  Download,
  ImagePlus,
  RotateCcw,
  Share2,
  Smartphone,
  Sparkles,
  X,
} from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import {
  APP_ICON_PRESETS,
  cropImageToSquareAppIcon,
  renderPresetIconDataUrl,
  svgDataUrlToPngDataUrl,
} from '../utils/pwa'

export interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>
}

interface AppShareInstallModalProps {
  isOpen: boolean
  appName: string
  appIconDataUrl: string
  deferredPrompt: BeforeInstallPromptEvent | null
  isStandalone: boolean
  onInstallApp: () => Promise<void>
  onSaveAppIdentity: (appName: string, appIconDataUrl: string) => void
  onClose: () => void
}

export function AppShareInstallModal(props: AppShareInstallModalProps) {
  if (!props.isOpen) return null
  return (
    <AppShareInstallModalInner
      key={`${props.appName}-${props.appIconDataUrl.slice(0, 24)}`}
      {...props}
    />
  )
}

function AppShareInstallModalInner({
  appName,
  appIconDataUrl,
  deferredPrompt,
  isStandalone,
  onInstallApp,
  onSaveAppIdentity,
  onClose,
}: AppShareInstallModalProps) {
  const [tab, setTab] = useState<'share' | 'icon'>('share')
  const [draftName, setDraftName] = useState(appName || 'Lớp Học Số')
  const [draftIcon, setDraftIcon] = useState(appIconDataUrl || '')
  const [qrUrl, setQrUrl] = useState('')
  const [copied, setCopied] = useState(false)
  const [savedToast, setSavedToast] = useState(false)
  const fileRef = useRef<HTMLInputElement>(null)

  const shareUrl =
    typeof window !== 'undefined'
      ? `${window.location.origin}${window.location.pathname}`
      : 'https://phamtuan0709.github.io/tuition-calendar/'

  useEffect(() => {
    let active = true
    QRCode.toDataURL(shareUrl, {
      width: 240,
      margin: 1,
      color: { dark: '#0f172a', light: '#ffffff' },
    })
      .then((url) => {
        if (active) setQrUrl(url)
      })
      .catch(() => {})
    return () => {
      active = false
    }
  }, [shareUrl])

  const handleCopyLink = async () => {
    try {
      await navigator.clipboard.writeText(shareUrl)
      setCopied(true)
      window.setTimeout(() => setCopied(false), 2000)
    } catch {
      window.prompt('Copy đường link app bên dưới:', shareUrl)
    }
  }

  const handleNativeShare = async () => {
    if (navigator.share) {
      try {
        await navigator.share({
          title: draftName || 'Lớp Học Số',
          text: 'Mở và thêm vào màn hình chính để dùng như app điện thoại:',
          url: shareUrl,
        })
        return
      } catch {
        // User cancelled or share failed; fall back to copy
      }
    }
    await handleCopyLink()
  }

  const handlePickIconFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return
    try {
      const pngDataUrl = await cropImageToSquareAppIcon(file, 512)
      setDraftIcon(pngDataUrl)
    } catch {
      window.alert('Không thể đọc file ảnh này. Hãy chọn ảnh PNG hoặc JPG.')
    }
    e.target.value = ''
  }

  const handlePickPreset = async (presetId: string) => {
    const preset = APP_ICON_PRESETS.find((p) => p.id === presetId)
    if (!preset) return
    if (preset.id === 'indigo') {
      setDraftIcon('')
      return
    }
    const svgUrl = renderPresetIconDataUrl(preset, 512)
    const pngUrl = await svgDataUrlToPngDataUrl(svgUrl, 512)
    setDraftIcon(pngUrl)
  }

  const handleSaveIdentity = (e: React.FormEvent) => {
    e.preventDefault()
    onSaveAppIdentity(draftName.trim() || 'Lớp Học Số', draftIcon)
    setSavedToast(true)
    window.setTimeout(() => setSavedToast(false), 2000)
  }

  const activePreviewIcon = draftIcon || './favicon.svg'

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
            <Smartphone className="w-5 h-5 text-indigo-600" />
            <h2 className="text-base font-bold text-slate-900">App điện thoại &amp; Chia sẻ</h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-full text-slate-400 hover:bg-slate-100 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="px-5 pt-3">
          <div className="grid grid-cols-2 gap-1 p-1 bg-slate-100 rounded-xl">
            <button
              type="button"
              onClick={() => setTab('share')}
              className={`py-2 rounded-lg text-xs font-bold transition cursor-pointer inline-flex items-center justify-center gap-1.5 ${
                tab === 'share' ? 'bg-white text-indigo-700 shadow-xs' : 'text-slate-600'
              }`}
            >
              <Share2 className="w-3.5 h-3.5" /> Cài &amp; Chia sẻ
            </button>
            <button
              type="button"
              onClick={() => setTab('icon')}
              className={`py-2 rounded-lg text-xs font-bold transition cursor-pointer inline-flex items-center justify-center gap-1.5 ${
                tab === 'icon' ? 'bg-white text-indigo-700 shadow-xs' : 'text-slate-600'
              }`}
            >
              <Sparkles className="w-3.5 h-3.5" /> Đổi Icon &amp; Tên
            </button>
          </div>
        </div>

        <div key={tab} className="p-5 overflow-y-auto space-y-4 safe-bottom-nav animate-tab-enter">
          {tab === 'share' && (
            <>
              <div className="flex items-center gap-3.5 p-3.5 rounded-2xl bg-slate-50 border border-slate-200">
                <img
                  src={activePreviewIcon}
                  alt={draftName}
                  className="w-14 h-14 rounded-2xl object-cover shadow-sm border border-slate-200 bg-white shrink-0"
                />
                <div className="min-w-0 flex-1">
                  <div className="text-sm font-bold text-slate-900 truncate">{draftName}</div>
                  <div className="text-xs text-slate-500 truncate mt-0.5">
                    Chạy toàn màn hình như app iPhone / Android
                  </div>
                  {isStandalone && (
                    <span className="inline-flex items-center gap-1 text-[11px] font-bold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-full mt-1">
                      <Check className="w-3 h-3" /> Đang mở chế độ App
                    </span>
                  )}
                </div>
              </div>

              {deferredPrompt && !isStandalone && (
                <button
                  type="button"
                  onClick={() => void onInstallApp()}
                  className="w-full py-3 px-4 rounded-2xl text-sm font-bold bg-emerald-600 hover:bg-emerald-700 text-white shadow-xs inline-flex items-center justify-center gap-2 cursor-pointer"
                >
                  <Download className="w-4 h-4" />
                  Cài đặt App lên điện thoại ngay
                </button>
              )}

              <div className="p-4 rounded-2xl bg-white border border-slate-200 flex flex-col items-center text-center space-y-3">
                {qrUrl && (
                  <img
                    src={qrUrl}
                    alt="QR mở App"
                    className="w-40 h-40 rounded-xl border border-slate-100 p-1 bg-white"
                  />
                )}
                <div className="text-xs text-slate-500">
                  Quét mã QR bằng camera điện thoại để mở &amp; cài thành App
                </div>
                <div className="w-full grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => void handleNativeShare()}
                    className="py-2.5 px-3 rounded-xl text-xs font-bold bg-indigo-600 hover:bg-indigo-700 text-white inline-flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <Share2 className="w-4 h-4" /> Chia sẻ link
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleCopyLink()}
                    className="py-2.5 px-3 rounded-xl text-xs font-bold bg-slate-100 hover:bg-slate-200 text-slate-800 inline-flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    {copied ? (
                      <>
                        <Check className="w-4 h-4 text-emerald-600" /> Đã copy!
                      </>
                    ) : (
                      <>
                        <Copy className="w-4 h-4" /> Copy link
                      </>
                    )}
                  </button>
                </div>
              </div>

              <div className="p-3.5 rounded-2xl bg-indigo-50/60 border border-indigo-100 space-y-2 text-xs text-slate-700">
                <div className="font-bold text-indigo-900">
                  Cách cài ra màn hình chính điện thoại (2 bước):
                </div>
                <div>
                  <strong>• iPhone (Safari):</strong> Bấm nút <strong>Chia sẻ (↑)</strong> ở dưới
                  cùng → chọn <strong>&ldquo;Thêm vào MH chính&rdquo;</strong> → bấm{' '}
                  <strong>Thêm</strong>.
                </div>
                <div>
                  <strong>• Android (Chrome):</strong> Bấm dấu <strong>⋮</strong> góc trên phải →
                  chọn <strong>&ldquo;Cài đặt ứng dụng&rdquo;</strong> (hoặc{' '}
                  <em>Thêm vào màn hình chính</em>).
                </div>
              </div>
            </>
          )}

          {tab === 'icon' && (
            <form onSubmit={handleSaveIdentity} className="space-y-4">
              <div className="flex flex-col items-center gap-2 py-3 bg-slate-50 rounded-2xl border border-slate-200">
                <img
                  src={activePreviewIcon}
                  alt="Xem trước Icon App"
                  className="w-20 h-20 rounded-[22px] object-cover shadow-md border border-white bg-white"
                />
                <span className="text-xs font-semibold text-slate-800">
                  {draftName || 'Lớp Học Số'}
                </span>
                <span className="text-[11px] text-slate-400">
                  Xem trước hiển thị trên màn hình chính điện thoại
                </span>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">
                  Tên ngắn của App
                </label>
                <input
                  type="text"
                  maxLength={24}
                  value={draftName}
                  onChange={(e) => setDraftName(e.target.value)}
                  placeholder="Vd: Lớp Học Số"
                  className="w-full px-3.5 py-2.5 text-sm font-semibold border border-slate-200 rounded-xl"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1.5">
                  Tải ảnh làm Icon App (tự cắt vuông sắc nét)
                </label>
                <input
                  ref={fileRef}
                  type="file"
                  accept="image/*"
                  onChange={(e) => void handlePickIconFile(e)}
                  className="hidden"
                />
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => fileRef.current?.click()}
                    className="flex-1 py-2.5 px-3 rounded-xl border border-dashed border-indigo-300 bg-indigo-50/50 text-indigo-700 text-xs font-bold inline-flex items-center justify-center gap-1.5 hover:bg-indigo-50 cursor-pointer"
                  >
                    <ImagePlus className="w-4 h-4" /> Chọn ảnh từ máy / điện thoại
                  </button>
                  {draftIcon && (
                    <button
                      type="button"
                      onClick={() => setDraftIcon('')}
                      className="px-3 py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-600 text-xs font-semibold inline-flex items-center gap-1 cursor-pointer"
                      title="Khôi phục icon mặc định"
                    >
                      <RotateCcw className="w-3.5 h-3.5" /> Mặc định
                    </button>
                  )}
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1.5">
                  Hoặc chọn nhanh mẫu màu Icon
                </label>
                <div className="grid grid-cols-6 gap-2">
                  {APP_ICON_PRESETS.map((preset) => (
                    <button
                      key={preset.id}
                      type="button"
                      onClick={() => void handlePickPreset(preset.id)}
                      title={preset.label}
                      className="p-1 rounded-xl border border-slate-200 hover:border-indigo-400 transition cursor-pointer bg-white"
                    >
                      <img
                        src={renderPresetIconDataUrl(preset, 128)}
                        alt={preset.label}
                        className="w-full aspect-square rounded-lg object-cover"
                      />
                    </button>
                  ))}
                </div>
              </div>

              <p className="text-[11px] text-slate-500 leading-relaxed">
                Lưu ý: Icon &amp; tên mới áp dụng ngay cho App và khi bấm{' '}
                <strong>Thêm vào MH chính</strong>. Nếu đã tạo biểu tượng cũ trên điện thoại, hãy
                xóa biểu tượng cũ rồi thêm lại để cập nhật icon mới.
              </p>

              <div className="flex gap-2.5 pt-1">
                <button
                  type="button"
                  onClick={onClose}
                  className="px-4 py-2.5 rounded-xl text-sm font-semibold bg-slate-100 text-slate-700 cursor-pointer"
                >
                  Đóng
                </button>
                <button
                  type="submit"
                  className="flex-1 py-2.5 rounded-xl text-sm font-bold bg-indigo-600 hover:bg-indigo-700 text-white cursor-pointer inline-flex items-center justify-center gap-1.5"
                >
                  {savedToast ? (
                    <>
                      <Check className="w-4 h-4" /> Đã cập nhật Icon!
                    </>
                  ) : (
                    'Lưu Icon & Tên App'
                  )}
                </button>
              </div>
            </form>
          )}
        </div>
      </div>
    </div>
  )
}
