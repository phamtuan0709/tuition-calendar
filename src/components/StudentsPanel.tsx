import {
  BookOpen,
  Check,
  CheckCircle2,
  Circle,
  CreditCard,
  ImagePlus,
  MapPin,
  Pencil,
  Plus,
  QrCode,
  Receipt,
  Star,
  Trash2,
  UserPlus,
  Users,
  Video,
  X,
} from 'lucide-react'
import { useRef, useState } from 'react'
import type {
  BillingUnit,
  ColorKey,
  DeliveryMode,
  LessonSession,
  PaymentMethodProfile,
  PaymentStatusRecord,
  Student,
  TemplateConfig,
} from '../types'
import { COLOR_LIST, COLOR_THEMES } from '../utils/colors'
import { readAndCompressImage } from '../utils/image'
import {
  formatCurrency,
  formatPaymentBankText,
  getPaymentKey,
  summarizeStudentMonth,
} from '../utils/tuition'

interface StudentsPanelProps {
  students: Student[]
  sessions: LessonSession[]
  locations: string[]
  subjects: string[]
  paymentMethods: PaymentMethodProfile[]
  template: TemplateConfig
  payments: Record<string, PaymentStatusRecord>
  year: number
  month: number
  onChangeYearMonth: (year: number, month: number) => void
  onSaveStudent: (student: Omit<Student, 'id'>, existingId?: string) => void
  onDeleteStudent: (studentId: string) => void
  onAddLocation: (loc: string) => void
  onRenameLocation: (oldName: string, newName: string) => void
  onRemoveLocation: (loc: string) => void
  onAddSubject: (sub: string) => void
  onRenameSubject: (oldName: string, newName: string) => void
  onRemoveSubject: (sub: string) => void
  onSavePaymentMethod: (pm: Omit<PaymentMethodProfile, 'id'>, existingId?: string) => void
  onDeletePaymentMethod: (id: string) => void
  onSetDefaultPaymentMethod: (pm: PaymentMethodProfile) => void
  onTogglePaid: (studentId: string, year: number, month: number, amount: number) => void
  onOpenSettlement: (studentId: string) => void
}

type ManageSubTab = 'students' | 'locations' | 'subjects' | 'qr'

const SUBTAB_ORDER: Record<ManageSubTab, number> = {
  students: 0,
  locations: 1,
  subjects: 2,
  qr: 3,
}

export function StudentsPanel({
  students,
  sessions,
  locations,
  subjects,
  paymentMethods,
  template,
  payments,
  year,
  month,
  onChangeYearMonth,
  onSaveStudent,
  onDeleteStudent,
  onAddLocation,
  onRenameLocation,
  onRemoveLocation,
  onAddSubject,
  onRenameSubject,
  onRemoveSubject,
  onSavePaymentMethod,
  onDeletePaymentMethod,
  onSetDefaultPaymentMethod,
  onTogglePaid,
  onOpenSettlement,
}: StudentsPanelProps) {
  const [subTab, setSubTab] = useState<ManageSubTab>('students')
  const [subDir, setSubDir] = useState<'forward' | 'backward' | 'none'>('none')

  const switchSubTab = (next: ManageSubTab) => {
    if (next === subTab) return
    setSubDir(SUBTAB_ORDER[next] > SUBTAB_ORDER[subTab] ? 'forward' : 'backward')
    setSubTab(next)
  }

  const subAnimClass =
    subDir === 'forward'
      ? 'animate-page-forward'
      : subDir === 'backward'
        ? 'animate-page-backward'
        : 'animate-tab-enter'

  const [editingStudent, setEditingStudent] = useState<Student | null>(null)
  const [showStudentModal, setShowStudentModal] = useState(false)
  const [stName, setStName] = useState('')
  const [stSubject, setStSubject] = useState(subjects[0] ?? 'Toán')
  const [stMode, setStMode] = useState<DeliveryMode>('offline')
  const [stUnit, setStUnit] = useState<BillingUnit>('buoi')
  const [stRate, setStRate] = useState(200000)
  const [stScheduleLabel, setStScheduleLabel] = useState('Các ngày học')
  const [stLocation, setStLocation] = useState(locations[0] ?? '')
  const [stColor, setStColor] = useState<ColorKey>('violet')
  const [stNotes, setStNotes] = useState('')

  const [newLoc, setNewLoc] = useState('')
  const [editingLocOld, setEditingLocOld] = useState<string | null>(null)
  const [editingLocVal, setEditingLocVal] = useState('')

  const [newSub, setNewSub] = useState('')
  const [editingSubOld, setEditingSubOld] = useState<string | null>(null)
  const [editingSubVal, setEditingSubVal] = useState('')

  const [showPmModal, setShowPmModal] = useState(false)
  const [editingPm, setEditingPm] = useState<PaymentMethodProfile | null>(null)
  const [pmType, setPmType] = useState<'qr_image' | 'bank_text'>('qr_image')
  const [pmLabel, setPmLabel] = useState('')
  const [pmBankName, setPmBankName] = useState('')
  const [pmAccountNumber, setPmAccountNumber] = useState('')
  const [pmAccountHolder, setPmAccountHolder] = useState('')
  const [pmQrDataUrl, setPmQrDataUrl] = useState('')
  const [pmQrCaption, setPmQrCaption] = useState('Quét mã QR để chuyển khoản')
  const qrFileInputRef = useRef<HTMLInputElement>(null)

  const openAddStudent = () => {
    setEditingStudent(null)
    setStName('')
    setStSubject(subjects[0] ?? 'Toán')
    setStMode('offline')
    setStUnit('buoi')
    setStRate(200000)
    setStScheduleLabel('Các ngày học')
    setStLocation(locations[0] ?? '')
    const usedColors = new Set(students.map((s) => s.color))
    setStColor(COLOR_LIST.find((c) => !usedColors.has(c.key))?.key ?? 'violet')
    setStNotes('')
    setShowStudentModal(true)
  }

  const openEditStudent = (st: Student) => {
    setEditingStudent(st)
    setStName(st.name)
    setStSubject(st.subject)
    setStMode(st.deliveryMode)
    setStUnit(st.billingUnit)
    setStRate(st.defaultRate)
    setStScheduleLabel(st.defaultScheduleLabel)
    setStLocation(st.defaultLocation ?? '')
    setStColor(st.color)
    setStNotes(st.notes ?? '')
    setShowStudentModal(true)
  }

  const handleSubmitStudent = (e: React.FormEvent) => {
    e.preventDefault()
    if (!stName.trim()) return
    onSaveStudent(
      {
        name: stName.trim(),
        subject: stSubject.trim() || 'Toán',
        deliveryMode: stMode,
        billingUnit: stUnit,
        defaultRate: Math.max(0, stRate),
        defaultScheduleLabel: stScheduleLabel.trim() || 'Các ngày học',
        defaultLocation: stLocation.trim() || undefined,
        color: stColor,
        notes: stNotes.trim() || undefined,
      },
      editingStudent?.id,
    )
    setShowStudentModal(false)
  }

  const openAddPm = (type: 'qr_image' | 'bank_text') => {
    setEditingPm(null)
    setPmType(type)
    setPmLabel('')
    setPmBankName('')
    setPmAccountNumber('')
    setPmAccountHolder('')
    setPmQrDataUrl('')
    setPmQrCaption('Quét mã QR để chuyển khoản')
    setShowPmModal(true)
  }

  const openEditPm = (pm: PaymentMethodProfile) => {
    setEditingPm(pm)
    setPmType(pm.type)
    setPmLabel(pm.label)
    setPmBankName(pm.bankName ?? '')
    setPmAccountNumber(pm.accountNumber ?? '')
    setPmAccountHolder(pm.accountHolder ?? '')
    setPmQrDataUrl(pm.qrImageDataUrl ?? '')
    setPmQrCaption(pm.qrCaption ?? 'Quét mã QR để chuyển khoản')
    setShowPmModal(true)
  }

  const handleQrFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return
    try {
      const dataUrl = await readAndCompressImage(file, 640)
      setPmQrDataUrl(dataUrl)
    } catch {
      window.alert('Không thể đọc ảnh QR. Vui lòng chọn file ảnh khác.')
    }
    e.target.value = ''
  }

  const handleSubmitPm = (e: React.FormEvent) => {
    e.preventDefault()
    if (!pmLabel.trim()) return
    if (pmType === 'qr_image' && !pmQrDataUrl) {
      window.alert('Vui lòng chọn ảnh QR trước khi lưu.')
      return
    }
    onSavePaymentMethod(
      {
        label: pmLabel.trim(),
        type: pmType,
        bankName: pmType === 'bank_text' ? pmBankName.trim() : undefined,
        accountNumber: pmType === 'bank_text' ? pmAccountNumber.trim() : undefined,
        accountHolder: pmType === 'bank_text' ? pmAccountHolder.trim() : undefined,
        qrImageDataUrl: pmType === 'qr_image' ? pmQrDataUrl : undefined,
        qrCaption: pmType === 'qr_image' ? pmQrCaption.trim() : undefined,
      },
      editingPm?.id,
    )
    setShowPmModal(false)
  }

  const summaries = students.map((st) => {
    const sum = summarizeStudentMonth(st, sessions, year, month)
    const paid = Boolean(payments[getPaymentKey(st.id, year, month)]?.paid)
    return { student: st, summary: sum, paid }
  })

  const totalExpected = summaries.reduce((acc, x) => acc + x.summary.totalAmount, 0)
  const totalCollected = summaries
    .filter((x) => x.paid)
    .reduce((acc, x) => acc + x.summary.totalAmount, 0)

  const subTabs: { key: ManageSubTab; label: string; icon: React.ReactNode; count: number }[] = [
    { key: 'students', label: 'Học sinh', icon: <Users className="w-3.5 h-3.5" />, count: students.length },
    { key: 'locations', label: 'Vị trí', icon: <MapPin className="w-3.5 h-3.5" />, count: locations.length },
    { key: 'subjects', label: 'Môn học', icon: <BookOpen className="w-3.5 h-3.5" />, count: subjects.length },
    { key: 'qr', label: 'QR & STK', icon: <QrCode className="w-3.5 h-3.5" />, count: paymentMethods.length },
  ]

  return (
    <div className="space-y-4">
      <div className="relative grid grid-cols-4 p-1 bg-slate-200/75 rounded-2xl">
        <div
          aria-hidden="true"
          style={{
            transform: `translateX(${SUBTAB_ORDER[subTab] * 100}%)`,
          }}
          className="absolute top-1 bottom-1 left-1 w-[calc((100%-8px)/4)] bg-white rounded-xl shadow-xs transition-transform duration-250 ease-out pointer-events-none"
        />
        {subTabs.map((t) => (
          <button
            key={t.key}
            type="button"
            onClick={() => switchSubTab(t.key)}
            className={`relative z-10 py-2 px-1.5 rounded-xl text-xs font-semibold transition-colors duration-200 active:scale-95 cursor-pointer flex flex-col sm:flex-row items-center justify-center gap-1 ${
              subTab === t.key ? 'text-indigo-700' : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            {t.icon}
            <span>{t.label}</span>
            <span className="hidden sm:inline text-[10px] opacity-60">({t.count})</span>
          </button>
        ))}
      </div>

      {subTab === 'students' && (
        <div key="sub-students" className={`space-y-4 ${subAnimClass}`}>
          <div className="bg-white border border-slate-200 rounded-2xl p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <select
                  value={month}
                  onChange={(e) => onChangeYearMonth(year, Number(e.target.value))}
                  className="px-2.5 py-1.5 text-xs font-bold border border-slate-200 rounded-xl bg-slate-50"
                >
                  {Array.from({ length: 12 }, (_, i) => i + 1).map((m) => (
                    <option key={m} value={m}>
                      Tháng {m}
                    </option>
                  ))}
                </select>
                <input
                  type="number"
                  value={year}
                  onChange={(e) => onChangeYearMonth(Number(e.target.value) || 2026, month)}
                  className="w-20 px-2.5 py-1.5 text-xs font-bold border border-slate-200 rounded-xl bg-slate-50"
                />
              </div>

              <button
                type="button"
                onClick={openAddStudent}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold bg-indigo-600 hover:bg-indigo-700 text-white shadow-xs cursor-pointer"
              >
                <UserPlus className="w-4 h-4" />
                Thêm học sinh
              </button>
            </div>

            <div className="grid grid-cols-3 gap-2 text-center">
              <div className="bg-slate-50 rounded-xl p-2.5">
                <div className="text-[11px] text-slate-500">Tổng dự thu</div>
                <div className="text-sm sm:text-base font-bold text-slate-900 mt-0.5">
                  {formatCurrency(totalExpected)}đ
                </div>
              </div>
              <div className="bg-emerald-50 rounded-xl p-2.5">
                <div className="text-[11px] text-emerald-700">Đã thu</div>
                <div className="text-sm sm:text-base font-bold text-emerald-700 mt-0.5">
                  {formatCurrency(totalCollected)}đ
                </div>
              </div>
              <div className="bg-amber-50 rounded-xl p-2.5">
                <div className="text-[11px] text-amber-700">Còn thiếu</div>
                <div className="text-sm sm:text-base font-bold text-amber-700 mt-0.5">
                  {formatCurrency(totalExpected - totalCollected)}đ
                </div>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3">
            {summaries.map(({ student: st, summary, paid }, idx) => {
              const theme = COLOR_THEMES[st.color] ?? COLOR_THEMES.blue
              return (
                <div
                  key={st.id}
                  style={{ animationDelay: `${Math.min(idx * 45, 240)}ms` }}
                  className="bg-white border border-slate-200 rounded-2xl p-4 shadow-xs hover:shadow-md hover:-translate-y-0.5 transition-all duration-200 space-y-3 animate-stagger-in"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-3 min-w-0">
                      <div
                        className="w-10 h-10 rounded-xl flex items-center justify-center font-bold text-sm shrink-0 border"
                        style={{
                          backgroundColor: theme.normal.bg,
                          borderColor: theme.normal.border,
                          color: theme.normal.text,
                        }}
                      >
                        {st.name.slice(0, 2).toUpperCase()}
                      </div>
                      <div className="min-w-0">
                        <div className="font-bold text-slate-900 text-sm truncate">
                          {st.name}
                        </div>
                        <div className="text-xs text-slate-500 flex flex-wrap items-center gap-1.5 mt-0.5">
                          <span>{st.subject}</span>
                          <span>•</span>
                          <span>
                            {formatCurrency(st.defaultRate)}đ/
                            {st.billingUnit === 'ca' ? 'ca' : 'buổi'}
                          </span>
                          {st.deliveryMode === 'zoom' && (
                            <span className="inline-flex items-center gap-0.5 text-sky-600 font-medium">
                              <Video className="w-3 h-3" /> Zoom
                            </span>
                          )}
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => openEditStudent(st)}
                        className="p-2 rounded-xl text-slate-500 hover:text-indigo-600 hover:bg-indigo-50 cursor-pointer"
                        title="Sửa học sinh"
                      >
                        <Pencil className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          if (window.confirm(`Xóa học sinh "${st.name}" và toàn bộ lịch?`)) {
                            onDeleteStudent(st.id)
                          }
                        }}
                        className="p-2 rounded-xl text-slate-500 hover:text-rose-600 hover:bg-rose-50 cursor-pointer"
                        title="Xóa học sinh"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>

                  {st.defaultLocation && (
                    <div className="text-xs text-slate-500 flex items-center gap-1">
                      <MapPin className="w-3.5 h-3.5 text-teal-600 shrink-0" />
                      <span className="truncate">{st.defaultLocation}</span>
                    </div>
                  )}

                  <div className="flex items-center justify-between pt-2 border-t border-slate-100">
                    <div>
                      <div className="text-xs text-slate-500">
                        T{month}: <strong>{summary.totalUnits}</strong>{' '}
                        {st.billingUnit === 'ca' ? 'ca' : 'buổi'}
                      </div>
                      <div className="text-sm font-bold text-indigo-700">
                        {formatCurrency(summary.totalAmount)}đ
                      </div>
                    </div>

                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => onTogglePaid(st.id, year, month, summary.totalAmount)}
                        className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl text-xs font-bold border transition cursor-pointer ${
                          paid
                            ? 'bg-emerald-600 text-white border-emerald-600'
                            : 'bg-slate-50 text-slate-600 border-slate-200 hover:border-emerald-500'
                        }`}
                      >
                        {paid ? (
                          <>
                            <CheckCircle2 className="w-3.5 h-3.5" /> Đã thu
                          </>
                        ) : (
                          <>
                            <Circle className="w-3.5 h-3.5" /> Chưa thu
                          </>
                        )}
                      </button>
                      <button
                        type="button"
                        onClick={() => onOpenSettlement(st.id)}
                        className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl text-xs font-bold bg-slate-900 hover:bg-indigo-600 text-white transition cursor-pointer"
                      >
                        <Receipt className="w-3.5 h-3.5" /> Phiếu
                      </button>
                    </div>
                  </div>
                </div>
              )
            })}
          </div>
        </div>
      )}

      {subTab === 'locations' && (
        <div key="sub-locations" className={`bg-white border border-slate-200 rounded-2xl p-4 space-y-4 ${subAnimClass}`}>
          <div>
            <h3 className="text-sm font-bold text-slate-900">Vị trí dạy</h3>
            <p className="text-xs text-slate-500 mt-0.5">
              Thêm, sửa tên (tự cập nhật toàn bộ lịch &amp; học sinh) hoặc xóa vị trí.
            </p>
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault()
              if (!newLoc.trim()) return
              onAddLocation(newLoc.trim())
              setNewLoc('')
            }}
            className="flex gap-2"
          >
            <input
              type="text"
              value={newLoc}
              onChange={(e) => setNewLoc(e.target.value)}
              placeholder="Thêm vị trí mới (vd: Cơ sở 2, Phòng 3...)"
              className="flex-1 px-3.5 py-2.5 text-sm border border-slate-200 rounded-xl"
            />
            <button
              type="submit"
              className="px-4 py-2.5 rounded-xl text-sm font-bold bg-teal-600 hover:bg-teal-700 text-white inline-flex items-center gap-1 cursor-pointer shrink-0"
            >
              <Plus className="w-4 h-4" /> Thêm
            </button>
          </form>

          <div className="divide-y divide-slate-100">
            {locations.map((loc) => {
              const isEditing = editingLocOld === loc
              const usageCount = sessions.filter((s) => s.location === loc).length
              return (
                <div key={loc} className="py-2.5 flex items-center justify-between gap-2">
                  {isEditing ? (
                    <div className="flex-1 flex items-center gap-2">
                      <input
                        type="text"
                        autoFocus
                        value={editingLocVal}
                        onChange={(e) => setEditingLocVal(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') {
                            e.preventDefault()
                            if (editingLocVal.trim()) {
                              onRenameLocation(loc, editingLocVal.trim())
                            }
                            setEditingLocOld(null)
                          }
                          if (e.key === 'Escape') setEditingLocOld(null)
                        }}
                        className="flex-1 px-3 py-1.5 text-sm border border-teal-400 rounded-xl focus:outline-none"
                      />
                      <button
                        type="button"
                        onClick={() => {
                          if (editingLocVal.trim()) {
                            onRenameLocation(loc, editingLocVal.trim())
                          }
                          setEditingLocOld(null)
                        }}
                        className="p-2 rounded-xl bg-teal-600 text-white cursor-pointer"
                        title="Lưu"
                      >
                        <Check className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setEditingLocOld(null)}
                        className="p-2 rounded-xl bg-slate-100 text-slate-600 cursor-pointer"
                        title="Hủy"
                      >
                        <X className="w-4 h-4" />
                      </button>
                    </div>
                  ) : (
                    <>
                      <div className="flex items-center gap-2.5 min-w-0">
                        <MapPin className="w-4 h-4 text-teal-600 shrink-0" />
                        <span className="text-sm font-semibold text-slate-800 truncate">{loc}</span>
                        <span className="text-xs text-slate-400 shrink-0">({usageCount} buổi)</span>
                      </div>
                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          onClick={() => {
                            setEditingLocOld(loc)
                            setEditingLocVal(loc)
                          }}
                          className="p-2 rounded-xl text-slate-500 hover:text-indigo-600 hover:bg-indigo-50 cursor-pointer"
                          title="Sửa tên vị trí"
                        >
                          <Pencil className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            if (window.confirm(`Xóa vị trí "${loc}" khỏi danh sách đặt sẵn?`)) {
                              onRemoveLocation(loc)
                            }
                          }}
                          className="p-2 rounded-xl text-slate-500 hover:text-rose-600 hover:bg-rose-50 cursor-pointer"
                          title="Xóa vị trí"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </>
                  )}
                </div>
              )
            })}
          </div>
        </div>
      )}

      {subTab === 'subjects' && (
        <div key="sub-subjects" className={`bg-white border border-slate-200 rounded-2xl p-4 space-y-4 ${subAnimClass}`}>
          <div>
            <h3 className="text-sm font-bold text-slate-900">Danh mục môn học</h3>
            <p className="text-xs text-slate-500 mt-0.5">
              Thêm, sửa tên (tự cập nhật học sinh đang học môn đó) hoặc xóa môn học.
            </p>
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault()
              if (!newSub.trim()) return
              onAddSubject(newSub.trim())
              setNewSub('')
            }}
            className="flex gap-2"
          >
            <input
              type="text"
              value={newSub}
              onChange={(e) => setNewSub(e.target.value)}
              placeholder="Thêm môn học mới (vd: Sinh học, Tin học...)"
              className="flex-1 px-3.5 py-2.5 text-sm border border-slate-200 rounded-xl"
            />
            <button
              type="submit"
              className="px-4 py-2.5 rounded-xl text-sm font-bold bg-indigo-600 hover:bg-indigo-700 text-white inline-flex items-center gap-1 cursor-pointer shrink-0"
            >
              <Plus className="w-4 h-4" /> Thêm
            </button>
          </form>

          <div className="divide-y divide-slate-100">
            {subjects.map((sub) => {
              const isEditing = editingSubOld === sub
              const studentCount = students.filter((s) => s.subject === sub).length
              return (
                <div key={sub} className="py-2.5 flex items-center justify-between gap-2">
                  {isEditing ? (
                    <div className="flex-1 flex items-center gap-2">
                      <input
                        type="text"
                        autoFocus
                        value={editingSubVal}
                        onChange={(e) => setEditingSubVal(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') {
                            e.preventDefault()
                            if (editingSubVal.trim()) {
                              onRenameSubject(sub, editingSubVal.trim())
                            }
                            setEditingSubOld(null)
                          }
                          if (e.key === 'Escape') setEditingSubOld(null)
                        }}
                        className="flex-1 px-3 py-1.5 text-sm border border-indigo-400 rounded-xl focus:outline-none"
                      />
                      <button
                        type="button"
                        onClick={() => {
                          if (editingSubVal.trim()) {
                            onRenameSubject(sub, editingSubVal.trim())
                          }
                          setEditingSubOld(null)
                        }}
                        className="p-2 rounded-xl bg-indigo-600 text-white cursor-pointer"
                      >
                        <Check className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setEditingSubOld(null)}
                        className="p-2 rounded-xl bg-slate-100 text-slate-600 cursor-pointer"
                      >
                        <X className="w-4 h-4" />
                      </button>
                    </div>
                  ) : (
                    <>
                      <div className="flex items-center gap-2.5 min-w-0">
                        <BookOpen className="w-4 h-4 text-indigo-600 shrink-0" />
                        <span className="text-sm font-semibold text-slate-800 truncate">{sub}</span>
                        <span className="text-xs text-slate-400 shrink-0">
                          ({studentCount} học sinh)
                        </span>
                      </div>
                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          onClick={() => {
                            setEditingSubOld(sub)
                            setEditingSubVal(sub)
                          }}
                          className="p-2 rounded-xl text-slate-500 hover:text-indigo-600 hover:bg-indigo-50 cursor-pointer"
                          title="Sửa tên môn"
                        >
                          <Pencil className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            if (window.confirm(`Xóa môn "${sub}" khỏi danh mục?`)) {
                              onRemoveSubject(sub)
                            }
                          }}
                          className="p-2 rounded-xl text-slate-500 hover:text-rose-600 hover:bg-rose-50 cursor-pointer"
                          title="Xóa môn"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </>
                  )}
                </div>
              )
            })}
          </div>
        </div>
      )}

      {subTab === 'qr' && (
        <div key="sub-qr" className={`bg-white border border-slate-200 rounded-2xl p-4 space-y-4 ${subAnimClass}`}>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="text-sm font-bold text-slate-900">Ảnh QR &amp; Số tài khoản</h3>
              <p className="text-xs text-slate-500 mt-0.5">
                Tải sẵn ảnh QR để hiển thị thay cho số tài khoản trên phiếu học phí.
              </p>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => openAddPm('qr_image')}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold bg-indigo-600 hover:bg-indigo-700 text-white cursor-pointer"
              >
                <ImagePlus className="w-4 h-4" /> Thêm Ảnh QR
              </button>
              <button
                type="button"
                onClick={() => openAddPm('bank_text')}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold bg-slate-100 hover:bg-slate-200 text-slate-700 cursor-pointer"
              >
                <CreditCard className="w-4 h-4" /> Thêm STK
              </button>
            </div>
          </div>

          {paymentMethods.length === 0 ? (
            <div className="text-center py-8 text-xs text-slate-400">
              Chưa có ảnh QR hay số tài khoản nào. Bấm &ldquo;Thêm Ảnh QR&rdquo; ở trên để tải lên.
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {paymentMethods.map((pm) => {
                const isDefault = template.defaultPaymentMethodId === pm.id
                return (
                  <div
                    key={pm.id}
                    className={`border rounded-2xl p-3.5 flex gap-3 items-start ${
                      isDefault
                        ? 'border-indigo-400 bg-indigo-50/40'
                        : 'border-slate-200 bg-white'
                    }`}
                  >
                    {pm.type === 'qr_image' && pm.qrImageDataUrl ? (
                      <img
                        src={pm.qrImageDataUrl}
                        alt={pm.label}
                        className="w-16 h-16 rounded-xl object-contain bg-white border border-slate-200 p-1 shrink-0"
                      />
                    ) : (
                      <div className="w-12 h-12 rounded-xl bg-slate-100 text-slate-600 flex items-center justify-center shrink-0">
                        <CreditCard className="w-5 h-5" />
                      </div>
                    )}

                    <div className="flex-1 min-w-0 space-y-1">
                      <div className="flex items-center gap-1.5">
                        <span className="text-sm font-bold text-slate-900 truncate">
                          {pm.label}
                        </span>
                        {isDefault && (
                          <span className="text-[10px] font-bold px-1.5 py-0.5 rounded-full bg-indigo-600 text-white shrink-0">
                            Mặc định
                          </span>
                        )}
                      </div>
                      <div className="text-xs text-slate-500 break-words">
                        {pm.type === 'qr_image'
                          ? pm.qrCaption || 'Ảnh QR chuyển khoản'
                          : formatPaymentBankText(pm) || 'Chưa nhập thông tin STK'}
                      </div>
                      <div className="flex items-center gap-1.5 pt-1.5">
                        {!isDefault && (
                          <button
                            type="button"
                            onClick={() => onSetDefaultPaymentMethod(pm)}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-semibold bg-indigo-50 text-indigo-700 hover:bg-indigo-100 cursor-pointer"
                          >
                            <Star className="w-3 h-3" /> Dùng mặc định
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => openEditPm(pm)}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-semibold bg-slate-100 text-slate-700 hover:bg-slate-200 cursor-pointer"
                        >
                          <Pencil className="w-3 h-3" /> Sửa
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            if (window.confirm(`Xóa "${pm.label}"?`)) {
                              onDeletePaymentMethod(pm.id)
                            }
                          }}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-semibold bg-rose-50 text-rose-600 hover:bg-rose-100 cursor-pointer"
                        >
                          <Trash2 className="w-3 h-3" /> Xóa
                        </button>
                      </div>
                    </div>
                  </div>
                )
              })}
            </div>
          )}
        </div>
      )}

      {showStudentModal && (
        <div
          className="fixed inset-0 z-50 bg-slate-900/45 backdrop-blur-[1px] flex items-end sm:items-center justify-center animate-backdrop-in"
          onClick={() => setShowStudentModal(false)}
        >
          <div
            className="bg-white rounded-t-3xl sm:rounded-2xl shadow-2xl w-full sm:max-w-md max-h-[90dvh] flex flex-col overflow-hidden animate-sheet-up"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="sm:hidden flex justify-center pt-2.5 pb-0.5 shrink-0">
              <div className="w-10 h-1 rounded-full bg-slate-300" />
            </div>
            <div className="flex items-center justify-between px-5 py-3.5 border-b border-slate-100 shrink-0">
              <h3 className="text-base font-bold text-slate-900">
                {editingStudent ? 'Sửa học sinh' : 'Thêm học sinh'}
              </h3>
              <button
                type="button"
                onClick={() => setShowStudentModal(false)}
                className="p-1.5 rounded-full text-slate-400 hover:bg-slate-100 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form
              id="student-modal-form"
              onSubmit={handleSubmitStudent}
              className="flex-1 p-5 overflow-y-auto space-y-4"
            >
              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">
                    Tên học sinh *
                  </label>
                  <input
                    type="text"
                    required
                    value={stName}
                    onChange={(e) => setStName(e.target.value)}
                    placeholder="Vd: Minh Anh"
                    className="w-full px-3 py-2.5 text-sm border border-slate-200 rounded-xl"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">
                    Môn học
                  </label>
                  <select
                    value={subjects.includes(stSubject) ? stSubject : '__custom'}
                    onChange={(e) => {
                      if (e.target.value !== '__custom') setStSubject(e.target.value)
                    }}
                    className="w-full px-3 py-2.5 text-sm border border-slate-200 rounded-xl bg-white"
                  >
                    {subjects.map((sub) => (
                      <option key={sub} value={sub}>
                        {sub}
                      </option>
                    ))}
                    {!subjects.includes(stSubject) && (
                      <option value="__custom">{stSubject}</option>
                    )}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">
                    Hình thức
                  </label>
                  <select
                    value={stMode}
                    onChange={(e) => setStMode(e.target.value as DeliveryMode)}
                    className="w-full px-3 py-2.5 text-sm border border-slate-200 rounded-xl bg-white"
                  >
                    <option value="offline">Trực tiếp</option>
                    <option value="zoom">Zoom</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">
                    Cách tính phí
                  </label>
                  <select
                    value={stUnit}
                    onChange={(e) => setStUnit(e.target.value as BillingUnit)}
                    className="w-full px-3 py-2.5 text-sm border border-slate-200 rounded-xl bg-white"
                  >
                    <option value="buoi">Theo buổi</option>
                    <option value="ca">Theo ca (1h30&apos;)</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">
                    Giá / {stUnit === 'ca' ? 'ca' : 'buổi'} (VNĐ)
                  </label>
                  <input
                    type="number"
                    step="10000"
                    min="0"
                    value={stRate}
                    onChange={(e) => setStRate(Number(e.target.value) || 0)}
                    className="w-full px-3 py-2.5 text-sm font-bold border border-slate-200 rounded-xl"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">
                    Vị trí mặc định
                  </label>
                  <select
                    value={stLocation}
                    onChange={(e) => setStLocation(e.target.value)}
                    className="w-full px-3 py-2.5 text-sm border border-slate-200 rounded-xl bg-white"
                  >
                    <option value="">— Chọn sau —</option>
                    {locations.map((loc) => (
                      <option key={loc} value={loc}>
                        {loc}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">
                  Nhãn dòng ngày học trên phiếu
                </label>
                <input
                  type="text"
                  value={stScheduleLabel}
                  onChange={(e) => setStScheduleLabel(e.target.value)}
                  placeholder="Vd: Thứ 2 và thứ 4 các ngày"
                  className="w-full px-3 py-2.5 text-sm border border-slate-200 rounded-xl"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1.5">
                  Tông màu đại diện
                </label>
                <div className="grid grid-cols-4 gap-2">
                  {COLOR_LIST.map((theme) => (
                    <button
                      key={theme.key}
                      type="button"
                      onClick={() => setStColor(theme.key)}
                      className={`p-2 rounded-xl border transition cursor-pointer ${
                        stColor === theme.key
                          ? 'ring-2 ring-indigo-500 border-indigo-500 bg-slate-50'
                          : 'border-slate-200'
                      }`}
                    >
                      <div className="flex gap-0.5 mb-1">
                        <span
                          className="h-3 flex-1 rounded-l"
                          style={{ backgroundColor: theme.double.bg }}
                        />
                        <span
                          className="h-3 flex-1"
                          style={{ backgroundColor: theme.normal.bg }}
                        />
                        <span
                          className="h-3 flex-1 rounded-r"
                          style={{ backgroundColor: theme.makeup.bg }}
                        />
                      </div>
                      <div className="text-[10px] font-semibold text-slate-700 truncate">
                        {theme.label}
                      </div>
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">Ghi chú</label>
                <input
                  type="text"
                  value={stNotes}
                  onChange={(e) => setStNotes(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-slate-200 rounded-xl"
                />
              </div>
            </form>

            <div className="px-5 py-3.5 border-t border-slate-100 bg-white flex gap-2.5 shrink-0 safe-bottom-nav">
              <button
                type="button"
                onClick={() => setShowStudentModal(false)}
                className="px-4 py-2.5 rounded-xl text-sm font-semibold bg-slate-100 text-slate-700 cursor-pointer"
              >
                Hủy
              </button>
              <button
                type="submit"
                form="student-modal-form"
                className="flex-1 py-2.5 rounded-xl text-sm font-bold bg-indigo-600 text-white hover:bg-indigo-700 cursor-pointer"
              >
                {editingStudent ? 'Lưu thay đổi' : 'Thêm học sinh'}
              </button>
            </div>
          </div>
        </div>
      )}

      {showPmModal && (
        <div
          className="fixed inset-0 z-50 bg-slate-900/45 backdrop-blur-[1px] flex items-end sm:items-center justify-center animate-backdrop-in"
          onClick={() => setShowPmModal(false)}
        >
          <div
            className="bg-white rounded-t-3xl sm:rounded-2xl shadow-2xl w-full sm:max-w-md max-h-[90dvh] flex flex-col overflow-hidden animate-sheet-up"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="sm:hidden flex justify-center pt-2.5 pb-0.5 shrink-0">
              <div className="w-10 h-1 rounded-full bg-slate-300" />
            </div>
            <div className="flex items-center justify-between px-5 py-3.5 border-b border-slate-100 shrink-0">
              <h3 className="text-base font-bold text-slate-900">
                {editingPm ? 'Sửa phương thức thanh toán' : 'Thêm Ảnh QR / Số tài khoản'}
              </h3>
              <button
                type="button"
                onClick={() => setShowPmModal(false)}
                className="p-1.5 rounded-full text-slate-400 hover:bg-slate-100 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form
              id="pm-modal-form"
              onSubmit={handleSubmitPm}
              className="flex-1 p-5 overflow-y-auto space-y-4"
            >
              <div className="grid grid-cols-2 gap-1 p-1 bg-slate-100 rounded-xl">
                <button
                  type="button"
                  onClick={() => setPmType('qr_image')}
                  className={`py-2 rounded-lg text-xs font-bold transition cursor-pointer ${
                    pmType === 'qr_image' ? 'bg-white text-indigo-700 shadow-xs' : 'text-slate-500'
                  }`}
                >
                  Ảnh QR chuyển khoản
                </button>
                <button
                  type="button"
                  onClick={() => setPmType('bank_text')}
                  className={`py-2 rounded-lg text-xs font-bold transition cursor-pointer ${
                    pmType === 'bank_text' ? 'bg-white text-indigo-700 shadow-xs' : 'text-slate-500'
                  }`}
                >
                  Số tài khoản (chữ)
                </button>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">
                  Tên gợi nhớ *
                </label>
                <input
                  type="text"
                  required
                  value={pmLabel}
                  onChange={(e) => setPmLabel(e.target.value)}
                  placeholder="Vd: QR Vietcombank Cô Phương"
                  className="w-full px-3 py-2.5 text-sm border border-slate-200 rounded-xl"
                />
              </div>

              {pmType === 'qr_image' ? (
                <div className="space-y-3">
                  <div>
                    <label className="block text-xs font-semibold text-slate-600 mb-1.5">
                      Ảnh mã QR *
                    </label>
                    <input
                      ref={qrFileInputRef}
                      type="file"
                      accept="image/*"
                      onChange={handleQrFileChange}
                      className="hidden"
                    />
                    {pmQrDataUrl ? (
                      <div className="flex flex-col items-center gap-2 p-3 border border-slate-200 rounded-2xl bg-slate-50">
                        <img
                          src={pmQrDataUrl}
                          alt="QR Preview"
                          className="w-40 h-40 object-contain bg-white rounded-xl border border-slate-200 p-1.5"
                        />
                        <button
                          type="button"
                          onClick={() => qrFileInputRef.current?.click()}
                          className="text-xs font-semibold text-indigo-600 hover:underline cursor-pointer"
                        >
                          Đổi ảnh QR khác
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => qrFileInputRef.current?.click()}
                        className="w-full py-8 border-2 border-dashed border-slate-300 rounded-2xl flex flex-col items-center justify-center gap-2 text-slate-500 hover:border-indigo-400 hover:text-indigo-600 transition cursor-pointer"
                      >
                        <ImagePlus className="w-7 h-7" />
                        <span className="text-sm font-semibold">Chạm để chọn ảnh QR từ máy</span>
                      </button>
                    )}
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-600 mb-1">
                      Chú thích nhỏ dưới ảnh QR
                    </label>
                    <input
                      type="text"
                      value={pmQrCaption}
                      onChange={(e) => setPmQrCaption(e.target.value)}
                      placeholder="Quét mã QR để chuyển khoản"
                      className="w-full px-3 py-2.5 text-sm border border-slate-200 rounded-xl"
                    />
                  </div>
                </div>
              ) : (
                <div className="space-y-3">
                  <div>
                    <label className="block text-xs font-semibold text-slate-600 mb-1">
                      Ngân hàng
                    </label>
                    <input
                      type="text"
                      value={pmBankName}
                      onChange={(e) => setPmBankName(e.target.value)}
                      placeholder="Vd: Vietcombank"
                      className="w-full px-3 py-2.5 text-sm border border-slate-200 rounded-xl"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-600 mb-1">
                      Số tài khoản
                    </label>
                    <input
                      type="text"
                      value={pmAccountNumber}
                      onChange={(e) => setPmAccountNumber(e.target.value)}
                      placeholder="Vd: 0123456789"
                      className="w-full px-3 py-2.5 text-sm border border-slate-200 rounded-xl"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-600 mb-1">
                      Chủ tài khoản
                    </label>
                    <input
                      type="text"
                      value={pmAccountHolder}
                      onChange={(e) => setPmAccountHolder(e.target.value)}
                      placeholder="Vd: LE MINH PHUONG"
                      className="w-full px-3 py-2.5 text-sm border border-slate-200 rounded-xl"
                    />
                  </div>
                </div>
              )}
            </form>

            <div className="px-5 py-3.5 border-t border-slate-100 bg-white flex gap-2.5 shrink-0 safe-bottom-nav">
              <button
                type="button"
                onClick={() => setShowPmModal(false)}
                className="px-4 py-2.5 rounded-xl text-sm font-semibold bg-slate-100 text-slate-700 cursor-pointer"
              >
                Hủy
              </button>
              <button
                type="submit"
                form="pm-modal-form"
                className="flex-1 py-2.5 rounded-xl text-sm font-bold bg-indigo-600 text-white hover:bg-indigo-700 cursor-pointer"
              >
                {editingPm ? 'Lưu thay đổi' : 'Lưu lại'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
