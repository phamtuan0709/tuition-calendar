import { toBlob, toJpeg, toPng } from 'html-to-image'
import {
  Check,
  CheckCircle2,
  Circle,
  Code2,
  Copy,
  Download,
  FileImage,
  FileText,
  RefreshCw,
  Sparkles,
} from 'lucide-react'
import { useEffect, useMemo, useRef, useState } from 'react'
import type {
  LessonSession,
  NoticeData,
  PaymentStatusRecord,
  Student,
  TemplateConfig,
} from '../types'
import { COLOR_THEMES } from '../utils/colors'
import {
  buildNoticeFromSessions,
  formatCurrency,
  formatDuePattern,
  generateStandaloneNoticeHtml,
  getPaymentKey,
  summarizeStudentMonth,
} from '../utils/tuition'
import { TuitionNoticeTemplate } from './TuitionNoticeTemplate'

interface SettlementPanelProps {
  students: Student[]
  sessions: LessonSession[]
  template: TemplateConfig
  payments: Record<string, PaymentStatusRecord>
  selectedYear: number
  selectedMonth: number
  selectedStudentId: string
  onChangeYearMonth: (year: number, month: number) => void
  onChangeStudentId: (studentId: string) => void
  onTogglePaid: (studentId: string, year: number, month: number, amount: number) => void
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
  template,
  payments,
  selectedYear,
  selectedMonth,
  selectedStudentId,
  onChangeYearMonth,
  onChangeStudentId,
  onTogglePaid,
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
    closingText: template.closingText,
  }))
  const [busyAction, setBusyAction] = useState<string | null>(null)
  const [toast, setToast] = useState<string | null>(null)

  const captureRef = useRef<HTMLDivElement>(null)
  const previewContainerRef = useRef<HTMLDivElement>(null)
  const [previewScale, setPreviewScale] = useState(0.72)

  const selectedStudent = useMemo(
    () => students.find((s) => s.id === selectedStudentId) ?? students[0],
    [students, selectedStudentId],
  )

  const contextKey = `${selectedStudent?.id ?? 'none'}_${selectedYear}_${selectedMonth}`
  const rateOverride =
    rateOverrides[contextKey] ?? String(selectedStudent?.defaultRate ?? 200000)

  useEffect(() => {
    const updateScale = () => {
      if (!previewContainerRef.current) return
      const w = previewContainerRef.current.clientWidth - 24
      if (w > 0) {
        setPreviewScale(Math.min(1, w / 820))
      }
    }
    updateScale()
    window.addEventListener('resize', updateScale)
    return () => window.removeEventListener('resize', updateScale)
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
      { rateOverride: effectiveRateNum },
    )
  }, [selectedStudent, sessions, selectedYear, selectedMonth, template, effectiveRateNum, manualNotice])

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

  const showToast = (msg: string) => {
    setToast(msg)
    window.setTimeout(() => setToast(null), 2600)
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
        return {
          unitPrice: numeric,
          totalAmount: Math.round(countNum * numeric),
        }
      })
    }
  }

  const handleUnitModeSwitch = (unitMode: 'buoi' | 'ca' | 'zoom') => {
    if (unitMode === 'ca') {
      updateNoticeFields(() => ({
        unitPriceLabel: "Học phí 1 ca (1h30')",
        countLabel: 'Số ca học',
        countSubLabel: "(Mỗi ca 1h30')",
      }))
    } else if (unitMode === 'zoom') {
      updateNoticeFields(() => ({
        unitPriceLabel: 'Học phí 1 buổi (Zoom)',
        countLabel: 'Số buổi học',
        countSubLabel: '',
      }))
    } else {
      updateNoticeFields(() => ({
        unitPriceLabel: 'Học phí 1 buổi (1,5h)',
        countLabel: 'Số buổi học',
        countSubLabel: '',
      }))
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
      showToast('Đã tải ảnh PNG độ nét cao!')
    } catch {
      showToast('Lỗi khi xuất ảnh PNG, vui lòng thử lại.')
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
      showToast('Lỗi khi xuất ảnh JPG, vui lòng thử lại.')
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
        showToast('Đã copy ảnh! Bấm Ctrl+V để dán thẳng vào Zalo.')
      } else {
        showToast('Trình duyệt không hỗ trợ copy ảnh trực tiếp, hãy dùng nút Tải PNG.')
      }
    } catch {
      showToast('Không thể copy ảnh (cần HTTPS hoặc localhost). Hãy dùng nút Tải PNG.')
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
    showToast('Đã tải file template HTML!')
  }

  return (
    <div className="space-y-4">
      {toast && (
        <div className="fixed bottom-5 right-5 z-50 bg-slate-900 text-white text-xs font-semibold px-4 py-2.5 rounded-xl shadow-lg flex items-center gap-2">
          <Check className="w-4 h-4 text-emerald-400" />
          {toast}
        </div>
      )}

      <div
        aria-hidden="true"
        style={{
          position: 'fixed',
          left: '-10000px',
          top: 0,
          pointerEvents: 'none',
          opacity: 1,
        }}
      >
        <TuitionNoticeTemplate ref={captureRef} data={notice} />
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
        <div className="xl:col-span-5 bg-white border border-slate-200 rounded-2xl shadow-xs p-4 space-y-4">
          <div className="flex items-center justify-between gap-2 border-b border-slate-100 pb-3">
            <div>
              <h2 className="text-base font-bold text-slate-900 flex items-center gap-1.5">
                <FileText className="w-4 h-4 text-indigo-600" />
                Tổng kết &amp; Tạo phiếu học phí
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Tự tổng hợp từ lịch (gồm cả lịch xếp trước) hoặc điền form tay trực tiếp.
              </p>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-1.5 p-1 bg-slate-100 rounded-xl">
            <button
              type="button"
              onClick={() => setSourceMode('calendar')}
              className={`py-2 px-3 rounded-lg text-xs font-semibold transition cursor-pointer flex items-center justify-center gap-1.5 ${
                sourceMode === 'calendar'
                  ? 'bg-white text-indigo-700 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <Sparkles className="w-3.5 h-3.5" />
              Tổng kết từ Lịch
            </button>
            <button
              type="button"
              onClick={() => {
                setManualNotice(notice)
                setSourceMode('manual')
              }}
              className={`py-2 px-3 rounded-lg text-xs font-semibold transition cursor-pointer flex items-center justify-center gap-1.5 ${
                sourceMode === 'manual'
                  ? 'bg-white text-indigo-700 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <FileText className="w-3.5 h-3.5" />
              Điền Form nhanh
            </button>
          </div>

          <div className="grid grid-cols-2 gap-2.5">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Tháng</label>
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
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg bg-white"
              >
                {Array.from({ length: 12 }, (_, i) => i + 1).map((m) => (
                  <option key={m} value={m}>
                    Tháng {m}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Năm</label>
              <input
                type="number"
                value={selectedYear}
                onChange={(e) => {
                  const y = Number(e.target.value) || 2026
                  onChangeYearMonth(y, selectedMonth)
                  if (sourceMode === 'manual') {
                    updateNoticeFields(() => ({ year: y }))
                  }
                }}
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg bg-white"
              />
            </div>
          </div>

          {sourceMode === 'calendar' && (
            <div className="space-y-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Chọn học sinh cần tổng kết
                </label>
                <div className="flex flex-wrap gap-1.5">
                  {students.map((st) => {
                    const active = st.id === selectedStudent?.id
                    const theme = COLOR_THEMES[st.color] ?? COLOR_THEMES.blue
                    const stPaid = Boolean(
                      payments[getPaymentKey(st.id, selectedYear, selectedMonth)]?.paid,
                    )
                    return (
                      <button
                        key={st.id}
                        type="button"
                        onClick={() => onChangeStudentId(st.id)}
                        style={
                          active
                            ? {
                                backgroundColor: theme.normal.bg,
                                borderColor: theme.normal.border,
                                color: theme.normal.text,
                              }
                            : undefined
                        }
                        className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold border transition cursor-pointer ${
                          active
                            ? 'ring-2 ring-offset-1 ring-slate-300'
                            : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
                        }`}
                      >
                        <span
                          className="w-2.5 h-2.5 rounded-full"
                          style={{ backgroundColor: theme.swatch }}
                        />
                        <span>{st.name}</span>
                        {stPaid && <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />}
                      </button>
                    )
                  })}
                </div>
              </div>

              {selectedStudent && summary && (
                <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 space-y-2">
                  <div className="flex items-center justify-between">
                    <div className="text-xs font-semibold text-slate-700">
                      Dữ liệu từ lịch tháng {selectedMonth}/{selectedYear}:
                    </div>
                    <button
                      type="button"
                      onClick={() =>
                        onTogglePaid(
                          selectedStudent.id,
                          selectedYear,
                          selectedMonth,
                          notice.totalAmount,
                        )
                      }
                      className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-bold border transition cursor-pointer ${
                        isPaid
                          ? 'bg-emerald-600 text-white border-emerald-600'
                          : 'bg-white text-slate-600 border-slate-300 hover:border-emerald-500 hover:text-emerald-700'
                      }`}
                    >
                      {isPaid ? (
                        <>
                          <CheckCircle2 className="w-3.5 h-3.5" /> Đã thu tiền
                        </>
                      ) : (
                        <>
                          <Circle className="w-3.5 h-3.5" /> Chưa thu
                        </>
                      )}
                    </button>
                  </div>

                  <div className="grid grid-cols-3 gap-2 text-center">
                    <div className="bg-white rounded-lg p-2 border border-slate-200">
                      <div className="text-[10px] text-slate-500">
                        Tổng {selectedStudent.billingUnit === 'ca' ? 'ca học' : 'buổi học'}
                      </div>
                      <div className="text-sm font-bold text-indigo-700">{summary.totalUnits}</div>
                    </div>
                    <div className="bg-white rounded-lg p-2 border border-slate-200">
                      <div className="text-[10px] text-slate-500">Học bù / Nghỉ</div>
                      <div className="text-sm font-bold text-slate-700">
                        {summary.makeupSessions.length} / {summary.absentSessions.length}
                      </div>
                    </div>
                    <div className="bg-white rounded-lg p-2 border border-slate-200">
                      <div className="text-[10px] text-slate-500">Thành tiền</div>
                      <div className="text-sm font-bold text-emerald-700">
                        {formatCurrency(notice.totalAmount)}đ
                      </div>
                    </div>
                  </div>
                </div>
              )}
            </div>
          )}

          <div className="border-t border-slate-100 pt-3 space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-slate-700 uppercase tracking-wide">
                Chỉnh sửa trực tiếp nội dung phiếu
              </span>
              {sourceMode === 'calendar' && (
                <button
                  type="button"
                  onClick={resetCurrentOverrides}
                  className="inline-flex items-center gap-1 text-[11px] font-semibold text-indigo-600 hover:text-indigo-800 cursor-pointer"
                >
                  <RefreshCw className="w-3 h-3" /> Đồng bộ lại từ Lịch
                </button>
              )}
            </div>

            <div className="flex flex-wrap gap-1.5">
              <span className="text-[11px] text-slate-500 self-center mr-1">Mẫu nhãn:</span>
              <button
                type="button"
                onClick={() => handleUnitModeSwitch('buoi')}
                className="px-2 py-1 text-[11px] font-semibold rounded-md bg-slate-100 hover:bg-slate-200 text-slate-700 cursor-pointer"
              >
                Buổi (1,5h)
              </button>
              <button
                type="button"
                onClick={() => handleUnitModeSwitch('ca')}
                className="px-2 py-1 text-[11px] font-semibold rounded-md bg-blue-50 hover:bg-blue-100 text-blue-700 cursor-pointer"
              >
                Ca học (Mỗi ca 1h30&apos;)
              </button>
              <button
                type="button"
                onClick={() => handleUnitModeSwitch('zoom')}
                className="px-2 py-1 text-[11px] font-semibold rounded-md bg-emerald-50 hover:bg-emerald-100 text-emerald-700 cursor-pointer"
              >
                Buổi (Zoom)
              </button>
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label className="block text-[11px] font-semibold text-slate-600 mb-1">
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
                  className="w-full px-2.5 py-1.5 text-sm border border-slate-200 rounded-lg"
                />
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                  Môn học
                </label>
                <input
                  type="text"
                  value={notice.subject}
                  onChange={(e) => updateNoticeFields(() => ({ subject: e.target.value }))}
                  className="w-full px-2.5 py-1.5 text-sm border border-slate-200 rounded-lg"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                  Giá tiền 1 buổi / ca (VNĐ)
                </label>
                <input
                  type="number"
                  step="10000"
                  min="0"
                  value={sourceMode === 'calendar' ? rateOverride : notice.unitPrice}
                  onChange={(e) => handleRateInputChange(e.target.value)}
                  className="w-full px-2.5 py-1.5 text-sm border border-slate-200 rounded-lg font-semibold text-indigo-700"
                />
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                  Số buổi / Số ca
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
                  className="w-full px-2.5 py-1.5 text-sm border border-slate-200 rounded-lg font-semibold"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                  Nhãn dòng đơn giá
                </label>
                <input
                  type="text"
                  value={notice.unitPriceLabel}
                  onChange={(e) =>
                    updateNoticeFields(() => ({ unitPriceLabel: e.target.value }))
                  }
                  className="w-full px-2.5 py-1.5 text-xs border border-slate-200 rounded-lg"
                />
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                  Nhãn dòng lịch học
                </label>
                <input
                  type="text"
                  value={notice.datesLabel}
                  onChange={(e) => updateNoticeFields(() => ({ datesLabel: e.target.value }))}
                  className="w-full px-2.5 py-1.5 text-xs border border-slate-200 rounded-lg"
                />
              </div>
            </div>

            <div>
              <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                Các ngày học hiển thị trên phiếu
              </label>
              <input
                type="text"
                value={notice.datesText}
                onChange={(e) => updateNoticeFields(() => ({ datesText: e.target.value }))}
                placeholder="Vd: 2-5-6 (1 ca/ngày); 10-12-19-24-26 (2 ca/ngày)"
                className="w-full px-2.5 py-1.5 text-sm border border-slate-200 rounded-lg"
              />
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                  Nhãn tổng số (trái)
                </label>
                <input
                  type="text"
                  value={notice.countLabel}
                  onChange={(e) => updateNoticeFields(() => ({ countLabel: e.target.value }))}
                  className="w-full px-2.5 py-1.5 text-xs border border-slate-200 rounded-lg"
                />
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                  Ghi chú nhỏ bên dưới (vd: Mỗi ca 1h30&apos;)
                </label>
                <input
                  type="text"
                  value={notice.countSubLabel}
                  onChange={(e) =>
                    updateNoticeFields(() => ({ countSubLabel: e.target.value }))
                  }
                  placeholder="(Mỗi ca 1h30')"
                  className="w-full px-2.5 py-1.5 text-xs border border-slate-200 rounded-lg"
                />
              </div>
            </div>

            <div>
              <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                Tổng tiền học (VNĐ)
              </label>
              <input
                type="number"
                step="10000"
                min="0"
                value={notice.totalAmount}
                onChange={(e) =>
                  updateNoticeFields(() => ({ totalAmount: Number(e.target.value) || 0 }))
                }
                className="w-full px-2.5 py-1.5 text-sm border border-slate-200 rounded-lg font-bold text-rose-700"
              />
            </div>

            <div>
              <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                Nội dung chuyển khoản (chữ đỏ)
              </label>
              <input
                type="text"
                value={notice.transferContent}
                onChange={(e) =>
                  updateNoticeFields(() => ({ transferContent: e.target.value }))
                }
                className="w-full px-2.5 py-1.5 text-sm border border-slate-200 rounded-lg"
              />
            </div>

            <div>
              <div className="flex items-center justify-between mb-1">
                <label className="text-[11px] font-semibold text-slate-600">
                  Hạn hoàn thành học phí (chữ đỏ)
                </label>
                <div className="flex gap-1">
                  <button
                    type="button"
                    onClick={() =>
                      updateNoticeFields((prev) => ({
                        dueDateText: `29, 30, 31 tháng ${prev.month} năm ${prev.year}.`,
                      }))
                    }
                    className="text-[10px] px-1.5 py-0.5 rounded bg-slate-100 hover:bg-slate-200 text-slate-700 font-medium cursor-pointer"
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
                    className="text-[10px] px-1.5 py-0.5 rounded bg-slate-100 hover:bg-slate-200 text-slate-700 font-medium cursor-pointer"
                  >
                    7 đến 10
                  </button>
                </div>
              </div>
              <input
                type="text"
                value={notice.dueDateText}
                onChange={(e) => updateNoticeFields(() => ({ dueDateText: e.target.value }))}
                className="w-full px-2.5 py-1.5 text-sm border border-slate-200 rounded-lg"
              />
            </div>
          </div>
        </div>

        <div className="xl:col-span-7 space-y-3">
          <div className="bg-white border border-slate-200 rounded-2xl shadow-xs p-3.5 flex flex-wrap items-center justify-between gap-2">
            <div className="text-xs font-semibold text-slate-600">
              Xem trước Template HTML (tải ảnh 2× siêu nét)
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                disabled={busyAction !== null}
                onClick={handleDownloadPng}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold bg-indigo-600 hover:bg-indigo-700 text-white shadow-xs transition cursor-pointer disabled:opacity-60"
              >
                <Download className="w-4 h-4" />
                {busyAction === 'png' ? 'Đang xuất...' : 'Tải ảnh PNG'}
              </button>
              <button
                type="button"
                disabled={busyAction !== null}
                onClick={handleDownloadJpg}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold bg-slate-800 hover:bg-slate-900 text-white shadow-xs transition cursor-pointer disabled:opacity-60"
              >
                <FileImage className="w-4 h-4" />
                {busyAction === 'jpg' ? 'Đang xuất...' : 'Tải JPG'}
              </button>
              <button
                type="button"
                disabled={busyAction !== null}
                onClick={handleCopyImage}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold bg-emerald-600 hover:bg-emerald-700 text-white shadow-xs transition cursor-pointer disabled:opacity-60"
              >
                <Copy className="w-4 h-4" />
                {busyAction === 'copy' ? 'Đang copy...' : 'Copy ảnh (Zalo)'}
              </button>
              <button
                type="button"
                onClick={handleDownloadHtml}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold bg-slate-100 hover:bg-slate-200 text-slate-700 transition cursor-pointer"
                title="Tải file HTML thuần"
              >
                <Code2 className="w-4 h-4" />
                HTML
              </button>
            </div>
          </div>

          <div
            ref={previewContainerRef}
            className="bg-slate-200/70 border border-slate-300 rounded-2xl p-3 flex justify-center overflow-hidden"
          >
            <div
              style={{
                width: `${820 * previewScale}px`,
                height: `${790 * previewScale}px`,
                position: 'relative',
              }}
            >
              <div
                style={{
                  transform: `scale(${previewScale})`,
                  transformOrigin: 'top left',
                  width: '820px',
                }}
                className="shadow-xl rounded-xs overflow-hidden"
              >
                <TuitionNoticeTemplate data={notice} />
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
