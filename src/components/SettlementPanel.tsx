import { toBlob, toJpeg, toPng } from 'html-to-image'
import {
  Check,
  CheckCircle2,
  ChevronDown,
  Circle,
  Code2,
  Copy,
  Download,
  FileImage,
  ImagePlus,
  Pencil,
  Plus,
  QrCode,
  RefreshCw,
  Trash2,
} from 'lucide-react'
import { useEffect, useMemo, useRef, useState } from 'react'
import type {
  LessonSession,
  NoticeData,
  PaymentDisplayMode,
  PaymentMethodProfile,
  PaymentStatusRecord,
  QrSize,
  Student,
  TemplateConfig,
} from '../types'
import { readAndCompressImage } from '../utils/image'
import {
  buildNoticeFromSessions,
  formatCurrency,
  formatDuePattern,
  formatMinutes,
  formatPaymentBankText,
  generateStandaloneNoticeHtml,
  getPaymentKey,
  summarizeStudentMonth,
} from '../utils/tuition'
import { TuitionNoticeTemplate } from './TuitionNoticeTemplate'

interface SettlementPanelProps {
  students: Student[]
  sessions: LessonSession[]
  paymentMethods: PaymentMethodProfile[]
  template: TemplateConfig
  payments: Record<string, PaymentStatusRecord>
  selectedYear: number
  selectedMonth: number
  selectedStudentId: string
  onChangeYearMonth: (year: number, month: number) => void
  onChangeStudentId: (studentId: string) => void
  onTogglePaid: (studentId: string, year: number, month: number, amount: number) => void
  onEditSession: (session: LessonSession) => void
  onDeleteSession: (sessionId: string) => void
  onAddSessionForMonth: (dateISO: string) => void
  onQuickSaveQrProfile: (qrDataUrl: string, label: string) => PaymentMethodProfile
}

function slugifyName(str: string): string {
  return str
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'D')
    .replace(/[^a-zA-Z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '')
}

export function SettlementPanel({
  students,
  sessions,
  paymentMethods,
  template,
  payments,
  selectedYear,
  selectedMonth,
  selectedStudentId,
  onChangeYearMonth,
  onChangeStudentId,
  onTogglePaid,
  onEditSession,
  onDeleteSession,
  onAddSessionForMonth,
  onQuickSaveQrProfile,
}: SettlementPanelProps) {
  const [sourceMode, setSourceMode] = useState<'calendar' | 'manual'>('calendar')
  const [rateOverrides, setRateOverrides] = useState<Record<string, string>>({})
  const [fieldOverrides, setFieldOverrides] = useState<Record<string, Partial<NoticeData>>>({})
  const [manualNotice, setManualNotice] = useState<NoticeData>(() => ({
    centerName: template.centerName,
    address: template.address,
    month: selectedMonth,
    year: selectedYear,
    subject: 'Toán',
    studentName: '',
    unitPriceLabel: 'Học phí 1 buổi (1,5h)',
    unitPrice: 200000,
    datesLabel: 'Các ngày học',
    datesText: '',
    countLabel: 'Số buổi học',
    countSubLabel: '',
    countDisplay: '00',
    totalAmount: 0,
    transferContent: `Tiền học tháng ${selectedMonth} của con `,
    dueDateText: formatDuePattern(template.defaultDuePattern, selectedMonth, selectedYear),
    zaloContact: template.zaloContact,
    showZaloLine: template.showZaloLine ?? true,
    paymentDisplayMode: template.defaultPaymentDisplayMode ?? 'zalo_only',
    bankInfoText: '',
    qrImageDataUrl: '',
    qrCaption: 'Quét mã QR chuyển khoản',
    qrSize: template.defaultQrSize ?? 'md',
    closingText: template.closingText,
  }))

  const [openSessionsAccordion, setOpenSessionsAccordion] = useState(false)
  const [openEditAccordion, setOpenEditAccordion] = useState(false)
  const [busyAction, setBusyAction] = useState<string | null>(null)
  const [toast, setToast] = useState<string | null>(null)

  const captureRef = useRef<HTMLDivElement>(null)
  const previewContainerRef = useRef<HTMLDivElement>(null)
  const previewInnerRef = useRef<HTMLDivElement>(null)
  const quickQrInputRef = useRef<HTMLInputElement>(null)
  const [previewScale, setPreviewScale] = useState(0.5)
  const [noticeHeight, setNoticeHeight] = useState(800)

  const selectedStudent = useMemo(
    () => students.find((s) => s.id === selectedStudentId) ?? students[0],
    [students, selectedStudentId],
  )

  const contextKey = `${selectedStudent?.id ?? 'none'}_${selectedYear}_${selectedMonth}`
  const rateOverride =
    rateOverrides[contextKey] ?? String(selectedStudent?.defaultRate ?? 200000)

  useEffect(() => {
    const updateLayout = () => {
      if (previewContainerRef.current) {
        const w = previewContainerRef.current.clientWidth - 16
        if (w > 0) setPreviewScale(Math.min(1, w / 820))
      }
      if (previewInnerRef.current) {
        const h = previewInnerRef.current.offsetHeight
        if (h > 0) setNoticeHeight(h)
      }
    }
    updateLayout()
    const obs = new ResizeObserver(updateLayout)
    if (previewContainerRef.current) obs.observe(previewContainerRef.current)
    if (previewInnerRef.current) obs.observe(previewInnerRef.current)
    return () => obs.disconnect()
  }, [])

  const effectiveRateNum = useMemo(() => {
    const parsed = Number(rateOverride)
    return rateOverride.trim() !== '' && Number.isFinite(parsed)
      ? parsed
      : (selectedStudent?.defaultRate ?? 200000)
  }, [rateOverride, selectedStudent])

  const autoNotice = useMemo<NoticeData>(() => {
    if (!selectedStudent) return manualNotice
    return buildNoticeFromSessions(
      selectedStudent,
      sessions,
      selectedYear,
      selectedMonth,
      template,
      { rateOverride: effectiveRateNum, paymentMethods },
    )
  }, [
    selectedStudent,
    sessions,
    selectedYear,
    selectedMonth,
    template,
    effectiveRateNum,
    paymentMethods,
    manualNotice,
  ])

  const notice: NoticeData = useMemo(() => {
    if (sourceMode === 'manual') {
      return {
        ...manualNotice,
        centerName: template.centerName,
        address: template.address,
        zaloContact: template.zaloContact,
        closingText: template.closingText,
      }
    }
    return {
      ...autoNotice,
      ...(fieldOverrides[contextKey] ?? {}),
    }
  }, [sourceMode, manualNotice, autoNotice, fieldOverrides, contextKey, template])

  const updateNoticeFields = (updater: (prev: NoticeData) => Partial<NoticeData>) => {
    if (sourceMode === 'manual') {
      setManualNotice((prev) => ({ ...prev, ...updater(prev) }))
    } else {
      setFieldOverrides((prev) => {
        const merged = { ...autoNotice, ...(prev[contextKey] ?? {}) }
        return {
          ...prev,
          [contextKey]: {
            ...(prev[contextKey] ?? {}),
            ...updater(merged),
          },
        }
      })
    }
  }

  const resetCurrentOverrides = () => {
    setFieldOverrides((prev) => {
      const next = { ...prev }
      delete next[contextKey]
      return next
    })
    setRateOverrides((prev) => {
      const next = { ...prev }
      delete next[contextKey]
      return next
    })
  }

  const summary = useMemo(() => {
    if (!selectedStudent) return null
    return summarizeStudentMonth(
      selectedStudent,
      sessions,
      selectedYear,
      selectedMonth,
      effectiveRateNum,
    )
  }, [selectedStudent, sessions, selectedYear, selectedMonth, effectiveRateNum])

  const paymentKey = selectedStudent
    ? getPaymentKey(selectedStudent.id, selectedYear, selectedMonth)
    : ''
  const isPaid = Boolean(paymentKey && payments[paymentKey]?.paid)

  const qrProfiles = useMemo(
    () => paymentMethods.filter((m) => m.type === 'qr_image' && m.qrImageDataUrl),
    [paymentMethods],
  )
  const bankProfiles = useMemo(
    () => paymentMethods.filter((m) => m.type === 'bank_text'),
    [paymentMethods],
  )

  const showToast = (msg: string) => {
    setToast(msg)
    window.setTimeout(() => setToast(null), 2600)
  }

  const handlePaymentModeChange = (mode: PaymentDisplayMode) => {
    if (mode === 'qr_image') {
      const firstQr = qrProfiles[0]
      updateNoticeFields((prev) => ({
        paymentDisplayMode: 'qr_image',
        qrImageDataUrl: prev.qrImageDataUrl || firstQr?.qrImageDataUrl || '',
        qrCaption: prev.qrCaption || firstQr?.qrCaption || 'Quét mã QR chuyển khoản',
      }))
    } else if (mode === 'bank_text') {
      const firstBank = bankProfiles[0]
      updateNoticeFields((prev) => ({
        paymentDisplayMode: 'bank_text',
        bankInfoText: prev.bankInfoText || formatPaymentBankText(firstBank),
      }))
    } else {
      updateNoticeFields(() => ({ paymentDisplayMode: 'zalo_only' }))
    }
  }

  const handleQuickUploadQr = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return
    try {
      const dataUrl = await readAndCompressImage(file, 640)
      const label = file.name.replace(/\.[^.]+$/, '').slice(0, 28) || 'Ảnh QR chuyển khoản'
      const saved = onQuickSaveQrProfile(dataUrl, label)
      updateNoticeFields(() => ({
        paymentDisplayMode: 'qr_image',
        qrImageDataUrl: saved.qrImageDataUrl ?? dataUrl,
        qrCaption: saved.qrCaption ?? 'Quét mã QR chuyển khoản',
      }))
      showToast('Đã thêm ảnh QR vào phiếu và lưu sẵn!')
    } catch {
      showToast('Không thể đọc ảnh QR.')
    }
    e.target.value = ''
  }

  const handleRateInputChange = (val: string) => {
    const numeric = Number(val)
    if (sourceMode === 'calendar') {
      setRateOverrides((prev) => ({ ...prev, [contextKey]: val }))
      setFieldOverrides((prev) => {
        const curr = prev[contextKey]
        if (!curr) return prev
        const next = { ...curr }
        delete next.unitPrice
        delete next.totalAmount
        return { ...prev, [contextKey]: next }
      })
    } else if (Number.isFinite(numeric) && numeric >= 0) {
      updateNoticeFields((prev) => {
        const countNum = Number(prev.countDisplay) || 0
        return { unitPrice: numeric, totalAmount: Math.round(countNum * numeric) }
      })
    }
  }

  const exportFileBase = `hoc_phi_thang_${notice.month}_${notice.year}_${slugifyName(notice.studentName || 'hoc_sinh')}`

  const handleDownloadPng = async () => {
    if (!captureRef.current) return
    setBusyAction('png')
    try {
      await document.fonts.ready
      const dataUrl = await toPng(captureRef.current, {
        pixelRatio: 2,
        cacheBust: true,
        backgroundColor: '#f3f3ef',
      })
      const a = document.createElement('a')
      a.download = `${exportFileBase}.png`
      a.href = dataUrl
      a.click()
      showToast('Đã tải ảnh PNG!')
    } catch {
      showToast('Lỗi khi xuất ảnh PNG.')
    } finally {
      setBusyAction(null)
    }
  }

  const handleDownloadJpg = async () => {
    if (!captureRef.current) return
    setBusyAction('jpg')
    try {
      await document.fonts.ready
      const dataUrl = await toJpeg(captureRef.current, {
        pixelRatio: 2,
        quality: 0.96,
        cacheBust: true,
        backgroundColor: '#f3f3ef',
      })
      const a = document.createElement('a')
      a.download = `${exportFileBase}.jpg`
      a.href = dataUrl
      a.click()
      showToast('Đã tải ảnh JPG!')
    } catch {
      showToast('Lỗi khi xuất ảnh JPG.')
    } finally {
      setBusyAction(null)
    }
  }

  const handleCopyImage = async () => {
    if (!captureRef.current) return
    setBusyAction('copy')
    try {
      await document.fonts.ready
      const blob = await toBlob(captureRef.current, {
        pixelRatio: 2,
        cacheBust: true,
        backgroundColor: '#f3f3ef',
      })
      if (!blob) throw new Error('No blob')
      if (navigator.clipboard && 'ClipboardItem' in window) {
        await navigator.clipboard.write([new ClipboardItem({ 'image/png': blob })])
        showToast('Đã copy ảnh! Dán thẳng vào Zalo.')
      } else {
        showToast('Hãy dùng nút Tải PNG trên thiết bị này.')
      }
    } catch {
      showToast('Hãy dùng nút Tải PNG để lưu ảnh về máy.')
    } finally {
      setBusyAction(null)
    }
  }

  const handleDownloadHtml = () => {
    const html = generateStandaloneNoticeHtml(notice)
    const blob = new Blob([html], { type: 'text/html;charset=utf-8' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.download = `${exportFileBase}.html`
    a.href = url
    a.click()
    URL.revokeObjectURL(url)
    showToast('Đã tải file HTML!')
  }

  return (
    <div className="space-y-4">
      {toast && (
        <div className="fixed bottom-20 sm:bottom-6 left-1/2 -translate-x-1/2 z-50 bg-slate-900 text-white text-xs font-semibold px-4 py-2.5 rounded-full shadow-lg flex items-center gap-2 animate-toast-in">
          <Check className="w-4 h-4 text-emerald-400" />
          {toast}
        </div>
      )}

      <div
        aria-hidden="true"
        style={{ position: 'fixed', left: '-10000px', top: 0, pointerEvents: 'none' }}
      >
        <TuitionNoticeTemplate ref={captureRef} data={notice} />
      </div>

      <div className="bg-white border border-slate-200 rounded-2xl p-3.5 space-y-3">
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
          <div className="flex gap-2">
            <select
              value={selectedMonth}
              onChange={(e) => {
                const m = Number(e.target.value)
                onChangeYearMonth(selectedYear, m)
                if (sourceMode === 'manual') {
                  updateNoticeFields((prev) => ({
                    month: m,
                    transferContent: `Tiền học tháng ${m} của con ${prev.studentName}`,
                    dueDateText: formatDuePattern(template.defaultDuePattern, m, prev.year),
                  }))
                }
              }}
              className="flex-1 px-3 py-2 text-sm font-semibold border border-slate-200 rounded-xl bg-slate-50"
            >
              {Array.from({ length: 12 }, (_, i) => i + 1).map((m) => (
                <option key={m} value={m}>
                  Tháng {m}
                </option>
              ))}
            </select>
            <input
              type="number"
              value={selectedYear}
              onChange={(e) => {
                const y = Number(e.target.value) || 2026
                onChangeYearMonth(y, selectedMonth)
                if (sourceMode === 'manual') updateNoticeFields(() => ({ year: y }))
              }}
              className="w-22 px-3 py-2 text-sm font-semibold border border-slate-200 rounded-xl bg-slate-50"
            />
          </div>

          <select
            value={selectedStudent?.id ?? ''}
            onChange={(e) => {
              setSourceMode('calendar')
              onChangeStudentId(e.target.value)
            }}
            className="px-3 py-2 text-sm font-bold border border-slate-200 rounded-xl bg-white"
          >
            {students.map((st) => (
              <option key={st.id} value={st.id}>
                {st.name} ({st.subject})
              </option>
            ))}
          </select>

          <div className="flex items-center justify-between gap-2 bg-slate-50 rounded-xl px-3 py-1.5 border border-slate-200">
            <div>
              <div className="text-[10px] text-slate-500">
                {notice.countDisplay} {selectedStudent?.billingUnit === 'ca' ? 'ca' : 'buổi'}
              </div>
              <div className="text-sm font-bold text-indigo-700">
                {formatCurrency(notice.totalAmount)}đ
              </div>
            </div>
            {selectedStudent && (
              <button
                type="button"
                onClick={() =>
                  onTogglePaid(selectedStudent.id, selectedYear, selectedMonth, notice.totalAmount)
                }
                className={`inline-flex items-center gap-1 px-3 py-1.5 rounded-xl text-xs font-bold border transition cursor-pointer ${
                  isPaid
                    ? 'bg-emerald-600 text-white border-emerald-600'
                    : 'bg-white text-slate-600 border-slate-300'
                }`}
              >
                {isPaid ? (
                  <>
                    <CheckCircle2 className="w-3.5 h-3.5" /> Đã thu
                  </>
                ) : (
                  <>
                    <Circle className="w-3.5 h-3.5" /> Chưa thu
                  </>
                )}
              </button>
            )}
          </div>
        </div>

        <div className="space-y-2">
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              disabled={busyAction !== null}
              onClick={handleDownloadPng}
              className="inline-flex items-center justify-center gap-1.5 px-3 py-2.5 rounded-xl text-sm font-bold bg-indigo-600 hover:bg-indigo-700 text-white shadow-xs cursor-pointer disabled:opacity-60 whitespace-nowrap"
            >
              <Download className="w-4 h-4 shrink-0" />
              {busyAction === 'png' ? 'Đang tạo...' : 'Tải ảnh PNG'}
            </button>
            <button
              type="button"
              disabled={busyAction !== null}
              onClick={handleCopyImage}
              className="inline-flex items-center justify-center gap-1.5 px-3 py-2.5 rounded-xl text-sm font-bold bg-emerald-600 hover:bg-emerald-700 text-white shadow-xs cursor-pointer disabled:opacity-60 whitespace-nowrap"
            >
              <Copy className="w-4 h-4 shrink-0" />
              Copy ảnh
            </button>
          </div>
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              disabled={busyAction !== null}
              onClick={handleDownloadJpg}
              className="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold bg-slate-100 hover:bg-slate-200 text-slate-700 cursor-pointer whitespace-nowrap"
            >
              <FileImage className="w-3.5 h-3.5 shrink-0" /> Tải ảnh JPG
            </button>
            <button
              type="button"
              onClick={handleDownloadHtml}
              className="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold bg-slate-100 hover:bg-slate-200 text-slate-700 cursor-pointer whitespace-nowrap"
            >
              <Code2 className="w-3.5 h-3.5 shrink-0" /> Tải file HTML
            </button>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-12 gap-4 items-start">
        <div className="xl:col-span-7 space-y-3">
          <div
            ref={previewContainerRef}
            className="bg-slate-200/75 border border-slate-300 rounded-2xl p-2 flex justify-center overflow-hidden"
          >
            <div
              key={`${contextKey}-${sourceMode}-${notice.paymentDisplayMode}`}
              className="animate-notice-refresh"
              style={{
                width: `${820 * previewScale}px`,
                height: `${noticeHeight * previewScale}px`,
                position: 'relative',
              }}
            >
              <div
                ref={previewInnerRef}
                style={{
                  transform: `scale(${previewScale})`,
                  transformOrigin: 'top left',
                  width: '820px',
                }}
                className="shadow-lg rounded-xs overflow-hidden"
              >
                <TuitionNoticeTemplate data={notice} />
              </div>
            </div>
          </div>
        </div>

        <div className="xl:col-span-5 space-y-3">
          <div className="bg-white border border-slate-200 rounded-2xl p-4 space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-sm font-bold text-slate-900 inline-flex items-center gap-1.5">
                <QrCode className="w-4 h-4 text-indigo-600" />
                Thông tin chuyển khoản (QR / STK)
              </span>
            </div>

            <div className="grid grid-cols-3 gap-1.5 p-1 bg-slate-100 rounded-xl">
              {(
                [
                  { key: 'zalo_only', label: 'Chỉ Zalo' },
                  { key: 'bank_text', label: 'Số tài khoản' },
                  { key: 'qr_image', label: 'Ảnh QR' },
                ] as { key: PaymentDisplayMode; label: string }[]
              ).map((item) => (
                <button
                  key={item.key}
                  type="button"
                  onClick={() => handlePaymentModeChange(item.key)}
                  className={`py-2 rounded-lg text-xs font-bold transition cursor-pointer ${
                    notice.paymentDisplayMode === item.key
                      ? 'bg-white text-indigo-700 shadow-xs'
                      : 'text-slate-600'
                  }`}
                >
                  {item.label}
                </button>
              ))}
            </div>

            {notice.paymentDisplayMode === 'qr_image' && (
              <div className="space-y-2.5 pt-1 animate-expand-in">
                <input
                  ref={quickQrInputRef}
                  type="file"
                  accept="image/*"
                  onChange={handleQuickUploadQr}
                  className="hidden"
                />

                {qrProfiles.length > 0 && (
                  <div className="flex flex-wrap gap-1.5">
                    {qrProfiles.map((pm) => {
                      const active = notice.qrImageDataUrl === pm.qrImageDataUrl
                      return (
                        <button
                          key={pm.id}
                          type="button"
                          onClick={() =>
                            updateNoticeFields(() => ({
                              qrImageDataUrl: pm.qrImageDataUrl ?? '',
                              qrCaption: pm.qrCaption ?? 'Quét mã QR chuyển khoản',
                            }))
                          }
                          className={`px-3 py-1.5 rounded-xl text-xs font-semibold border transition cursor-pointer ${
                            active
                              ? 'bg-indigo-600 text-white border-indigo-600'
                              : 'bg-slate-50 text-slate-700 border-slate-200'
                          }`}
                        >
                          {pm.label}
                        </button>
                      )
                    })}
                  </div>
                )}

                <button
                  type="button"
                  onClick={() => quickQrInputRef.current?.click()}
                  className="w-full py-2.5 px-3 rounded-xl border border-dashed border-indigo-300 bg-indigo-50/50 text-indigo-700 text-xs font-bold inline-flex items-center justify-center gap-1.5 hover:bg-indigo-50 cursor-pointer"
                >
                  <ImagePlus className="w-4 h-4" />
                  {notice.qrImageDataUrl ? 'Chọn ảnh QR khác từ máy' : 'Tải ảnh QR từ máy lên'}
                </button>

                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="block text-[11px] font-medium text-slate-500 mb-1">
                      Chú thích dưới QR
                    </label>
                    <input
                      type="text"
                      value={notice.qrCaption}
                      onChange={(e) =>
                        updateNoticeFields(() => ({ qrCaption: e.target.value }))
                      }
                      className="w-full px-2.5 py-1.5 text-xs border border-slate-200 rounded-xl"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-medium text-slate-500 mb-1">
                      Cỡ ảnh QR
                    </label>
                    <div className="grid grid-cols-3 gap-1">
                      {(
                        [
                          { k: 'sm', l: 'Nhỏ' },
                          { k: 'md', l: 'Vừa' },
                          { k: 'lg', l: 'Lớn' },
                        ] as { k: QrSize; l: string }[]
                      ).map((sz) => (
                        <button
                          key={sz.k}
                          type="button"
                          onClick={() => updateNoticeFields(() => ({ qrSize: sz.k }))}
                          className={`py-1.5 rounded-lg text-xs font-semibold border cursor-pointer ${
                            notice.qrSize === sz.k
                              ? 'bg-slate-900 text-white border-slate-900'
                              : 'bg-white text-slate-600 border-slate-200'
                          }`}
                        >
                          {sz.l}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              </div>
            )}

            {notice.paymentDisplayMode === 'bank_text' && (
              <div className="space-y-2 pt-1 animate-expand-in">
                {bankProfiles.length > 0 && (
                  <div className="flex flex-wrap gap-1.5">
                    {bankProfiles.map((pm) => (
                      <button
                        key={pm.id}
                        type="button"
                        onClick={() =>
                          updateNoticeFields(() => ({
                            bankInfoText: formatPaymentBankText(pm),
                          }))
                        }
                        className="px-2.5 py-1 rounded-lg text-xs font-semibold bg-slate-100 hover:bg-slate-200 text-slate-700 cursor-pointer"
                      >
                        {pm.label}
                      </button>
                    ))}
                  </div>
                )}
                <input
                  type="text"
                  value={notice.bankInfoText}
                  onChange={(e) =>
                    updateNoticeFields(() => ({ bankInfoText: e.target.value }))
                  }
                  placeholder="Vd: Vietcombank – STK: 0123456789 – CTK: LE MINH PHUONG"
                  className="w-full px-3 py-2 text-xs border border-slate-200 rounded-xl"
                />
              </div>
            )}

            <label className="flex items-center gap-2 text-xs text-slate-600 pt-1 cursor-pointer">
              <input
                type="checkbox"
                checked={notice.showZaloLine}
                onChange={(e) =>
                  updateNoticeFields(() => ({ showZaloLine: e.target.checked }))
                }
                className="rounded border-slate-300"
              />
              <span>Hiển thị dòng liên hệ Zalo cuối phiếu</span>
            </label>
          </div>

          {selectedStudent && summary && (
            <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden">
              <button
                type="button"
                onClick={() => setOpenSessionsAccordion((v) => !v)}
                className="w-full px-4 py-3.5 flex items-center justify-between text-left cursor-pointer hover:bg-slate-50 transition-colors"
              >
                <div>
                  <div className="text-sm font-bold text-slate-900">
                    Các buổi học tháng {selectedMonth} ({summary.sessions.length} buổi)
                  </div>
                  <div className="text-xs text-slate-500">
                    Thêm, sửa hoặc xóa nhanh buổi học của {selectedStudent.name}
                  </div>
                </div>
                <ChevronDown
                  className={`w-4 h-4 text-slate-400 transition-transform duration-250 ${
                    openSessionsAccordion ? 'rotate-180' : ''
                  }`}
                />
              </button>

              <div className="accordion-grid" data-open={openSessionsAccordion}>
                <div>
                  <div className="px-4 pb-4 space-y-2 border-t border-slate-100 pt-3">
                    <button
                      type="button"
                      onClick={() =>
                        onAddSessionForMonth(
                          `${selectedYear}-${String(selectedMonth).padStart(2, '0')}-01`,
                        )
                      }
                      className="w-full py-2 rounded-xl text-xs font-bold bg-indigo-50 text-indigo-700 hover:bg-indigo-100 active:scale-[0.98] transition inline-flex items-center justify-center gap-1 cursor-pointer"
                    >
                      <Plus className="w-3.5 h-3.5" /> Thêm buổi vào tháng {selectedMonth}
                    </button>

                    {summary.sessions.length === 0 ? (
                      <div className="text-xs text-slate-400 text-center py-3">
                        Chưa có buổi học nào trong tháng này.
                      </div>
                    ) : (
                      <div className="divide-y divide-slate-100 max-h-60 overflow-y-auto">
                        {summary.sessions.map((s) => (
                          <div
                            key={s.id}
                            className="py-2 flex items-center justify-between gap-2 text-xs"
                          >
                            <div className="min-w-0">
                              <span
                                className={`font-bold ${
                                  s.status === 'absent'
                                    ? 'line-through text-slate-400'
                                    : 'text-slate-800'
                                }`}
                              >
                                Ngày {Number(s.date.split('-')[2])}/{selectedMonth}
                              </span>
                              <span className="text-slate-500 ml-1.5">
                                {formatMinutes(s.startMinute)} •{' '}
                                {s.status === 'absent'
                                  ? 'Nghỉ'
                                  : s.status === 'makeup'
                                    ? `Bù${s.makeupForDate ? ` ngày ${s.makeupForDate}` : ''}`
                                    : `${s.units} ca`}
                              </span>
                            </div>
                            <div className="flex items-center gap-1 shrink-0">
                              <button
                                type="button"
                                onClick={() => onEditSession(s)}
                                className="p-1.5 rounded-lg text-slate-500 hover:bg-indigo-50 hover:text-indigo-600 cursor-pointer"
                                title="Sửa buổi"
                              >
                                <Pencil className="w-3.5 h-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() => onDeleteSession(s.id)}
                                className="p-1.5 rounded-lg text-slate-500 hover:bg-rose-50 hover:text-rose-600 cursor-pointer"
                                title="Xóa buổi"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              </div>
            </div>
          )}

          <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden">
            <button
              type="button"
              onClick={() => setOpenEditAccordion((v) => !v)}
              className="w-full px-4 py-3.5 flex items-center justify-between text-left cursor-pointer hover:bg-slate-50 transition-colors"
            >
              <div>
                <div className="text-sm font-bold text-slate-900">
                  Sửa chữ trên phiếu / Điền Form tay
                </div>
                <div className="text-xs text-slate-500">
                  Đổi đơn giá, hạn đóng hoặc nhập tay không cần lịch
                </div>
              </div>
              <ChevronDown
                className={`w-4 h-4 text-slate-400 transition-transform duration-250 ${
                  openEditAccordion ? 'rotate-180' : ''
                }`}
              />
            </button>

            <div className="accordion-grid" data-open={openEditAccordion}>
              <div>
                <div className="px-4 pb-4 space-y-3 border-t border-slate-100 pt-3">
                <div className="flex items-center justify-between gap-2">
                  <div className="grid grid-cols-2 gap-1 p-1 bg-slate-100 rounded-xl flex-1">
                    <button
                      type="button"
                      onClick={() => setSourceMode('calendar')}
                      className={`py-1.5 rounded-lg text-xs font-semibold cursor-pointer ${
                        sourceMode === 'calendar'
                          ? 'bg-white text-indigo-700 shadow-xs'
                          : 'text-slate-500'
                      }`}
                    >
                      Từ lịch
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setManualNotice(notice)
                        setSourceMode('manual')
                      }}
                      className={`py-1.5 rounded-lg text-xs font-semibold cursor-pointer ${
                        sourceMode === 'manual'
                          ? 'bg-white text-indigo-700 shadow-xs'
                          : 'text-slate-500'
                      }`}
                    >
                      Điền tay
                    </button>
                  </div>
                  {sourceMode === 'calendar' && (
                    <button
                      type="button"
                      onClick={resetCurrentOverrides}
                      className="p-2 rounded-xl bg-slate-100 text-slate-600 hover:text-indigo-600 cursor-pointer"
                      title="Đồng bộ lại từ lịch"
                    >
                      <RefreshCw className="w-4 h-4" />
                    </button>
                  )}
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="block text-[11px] font-medium text-slate-500 mb-1">
                      Tên học sinh
                    </label>
                    <input
                      type="text"
                      value={notice.studentName}
                      onChange={(e) => {
                        const name = e.target.value
                        updateNoticeFields((prev) => ({
                          studentName: name,
                          transferContent: `Tiền học tháng ${prev.month} của con ${name}`,
                        }))
                      }}
                      className="w-full px-2.5 py-2 text-sm border border-slate-200 rounded-xl"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-medium text-slate-500 mb-1">
                      Đơn giá (VNĐ)
                    </label>
                    <input
                      type="number"
                      step="10000"
                      value={sourceMode === 'calendar' ? rateOverride : notice.unitPrice}
                      onChange={(e) => handleRateInputChange(e.target.value)}
                      className="w-full px-2.5 py-2 text-sm font-bold border border-slate-200 rounded-xl"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="block text-[11px] font-medium text-slate-500 mb-1">
                      Số buổi / ca
                    </label>
                    <input
                      type="text"
                      value={notice.countDisplay}
                      onChange={(e) => {
                        const val = e.target.value
                        const num = Number(val)
                        updateNoticeFields((prev) => ({
                          countDisplay: val,
                          totalAmount:
                            Number.isFinite(num) && val.trim() !== ''
                              ? Math.round(num * prev.unitPrice)
                              : prev.totalAmount,
                        }))
                      }}
                      className="w-full px-2.5 py-2 text-sm font-bold border border-slate-200 rounded-xl"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-medium text-slate-500 mb-1">
                      Tổng tiền (VNĐ)
                    </label>
                    <input
                      type="number"
                      step="10000"
                      value={notice.totalAmount}
                      onChange={(e) =>
                        updateNoticeFields(() => ({ totalAmount: Number(e.target.value) || 0 }))
                      }
                      className="w-full px-2.5 py-2 text-sm font-bold text-rose-700 border border-slate-200 rounded-xl"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-[11px] font-medium text-slate-500 mb-1">
                    Các ngày học
                  </label>
                  <input
                    type="text"
                    value={notice.datesText}
                    onChange={(e) => updateNoticeFields(() => ({ datesText: e.target.value }))}
                    className="w-full px-2.5 py-2 text-sm border border-slate-200 rounded-xl"
                  />
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="block text-[11px] font-medium text-slate-500 mb-1">
                      Nhãn đơn vị (trái)
                    </label>
                    <input
                      type="text"
                      value={notice.countLabel}
                      onChange={(e) =>
                        updateNoticeFields(() => ({ countLabel: e.target.value }))
                      }
                      className="w-full px-2.5 py-2 text-xs border border-slate-200 rounded-xl"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-medium text-slate-500 mb-1">
                      Dòng nhỏ dưới (vd: Mỗi ca 1h30&apos;)
                    </label>
                    <input
                      type="text"
                      value={notice.countSubLabel}
                      onChange={(e) =>
                        updateNoticeFields(() => ({ countSubLabel: e.target.value }))
                      }
                      className="w-full px-2.5 py-2 text-xs border border-slate-200 rounded-xl"
                    />
                  </div>
                </div>

                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label className="text-[11px] font-medium text-slate-500">
                      Hạn hoàn thành học phí
                    </label>
                    <div className="flex gap-1">
                      <button
                        type="button"
                        onClick={() =>
                          updateNoticeFields((prev) => ({
                            dueDateText: `29, 30, 31 tháng ${prev.month} năm ${prev.year}.`,
                          }))
                        }
                        className="text-[10px] px-2 py-0.5 rounded bg-slate-100 text-slate-700 font-semibold cursor-pointer"
                      >
                        29, 30, 31
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          updateNoticeFields((prev) => ({
                            dueDateText: `7 đến 10 tháng ${prev.month} năm ${prev.year}.`,
                          }))
                        }
                        className="text-[10px] px-2 py-0.5 rounded bg-slate-100 text-slate-700 font-semibold cursor-pointer"
                      >
                        7 đến 10
                      </button>
                    </div>
                  </div>
                  <input
                    type="text"
                    value={notice.dueDateText}
                    onChange={(e) =>
                      updateNoticeFields(() => ({ dueDateText: e.target.value }))
                    }
                    className="w-full px-2.5 py-2 text-sm border border-slate-200 rounded-xl"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-medium text-slate-500 mb-1">
                    Nội dung chuyển khoản
                  </label>
                  <input
                    type="text"
                    value={notice.transferContent}
                    onChange={(e) =>
                      updateNoticeFields(() => ({ transferContent: e.target.value }))
                    }
                    className="w-full px-2.5 py-2 text-sm border border-slate-200 rounded-xl"
                  />
                </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
