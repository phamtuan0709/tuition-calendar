import {
  CheckCircle2,
  Circle,
  Edit3,
  MapPin,
  Plus,
  Receipt,
  Trash2,
  UserPlus,
  Video,
  X,
} from 'lucide-react'
import { useState } from 'react'
import type {
  BillingUnit,
  ColorKey,
  DeliveryMode,
  LessonSession,
  PaymentStatusRecord,
  Student,
} from '../types'
import { COLOR_LIST, COLOR_THEMES } from '../utils/colors'
import { formatCurrency, getPaymentKey, summarizeStudentMonth } from '../utils/tuition'

interface StudentsPanelProps {
  students: Student[]
  sessions: LessonSession[]
  locations: string[]
  payments: Record<string, PaymentStatusRecord>
  year: number
  month: number
  onChangeYearMonth: (year: number, month: number) => void
  onSaveStudent: (student: Omit<Student, 'id'>, existingId?: string) => void
  onDeleteStudent: (studentId: string) => void
  onAddLocation: (loc: string) => void
  onRemoveLocation: (loc: string) => void
  onTogglePaid: (studentId: string, year: number, month: number, amount: number) => void
  onOpenSettlement: (studentId: string) => void
}

const SUBJECT_PRESETS = ['Toán', 'Vật Lý', 'Hóa Học', 'Tiếng Anh', 'Ngữ Văn']

export function StudentsPanel({
  students,
  sessions,
  locations,
  payments,
  year,
  month,
  onChangeYearMonth,
  onSaveStudent,
  onDeleteStudent,
  onAddLocation,
  onRemoveLocation,
  onTogglePaid,
  onOpenSettlement,
}: StudentsPanelProps) {
  const [editing, setEditing] = useState<Student | null>(null)
  const [showForm, setShowForm] = useState(false)

  const [name, setName] = useState('')
  const [subject, setSubject] = useState('Toán')
  const [deliveryMode, setDeliveryMode] = useState<DeliveryMode>('offline')
  const [billingUnit, setBillingUnit] = useState<BillingUnit>('buoi')
  const [defaultRate, setDefaultRate] = useState(200000)
  const [defaultScheduleLabel, setDefaultScheduleLabel] = useState('Các ngày học')
  const [defaultLocation, setDefaultLocation] = useState(locations[0] ?? '')
  const [color, setColor] = useState<ColorKey>('violet')
  const [notes, setNotes] = useState('')

  const [newLocationText, setNewLocationText] = useState('')

  const openAdd = () => {
    setEditing(null)
    setName('')
    setSubject('Toán')
    setDeliveryMode('offline')
    setBillingUnit('buoi')
    setDefaultRate(200000)
    setDefaultScheduleLabel('Các ngày học')
    setDefaultLocation(locations[0] ?? '')
    const usedColors = new Set(students.map((s) => s.color))
    const nextColor = COLOR_LIST.find((c) => !usedColors.has(c.key))?.key ?? 'violet'
    setColor(nextColor)
    setNotes('')
    setShowForm(true)
  }

  const openEdit = (st: Student) => {
    setEditing(st)
    setName(st.name)
    setSubject(st.subject)
    setDeliveryMode(st.deliveryMode)
    setBillingUnit(st.billingUnit)
    setDefaultRate(st.defaultRate)
    setDefaultScheduleLabel(st.defaultScheduleLabel)
    setDefaultLocation(st.defaultLocation ?? '')
    setColor(st.color)
    setNotes(st.notes ?? '')
    setShowForm(true)
  }

  const handleSubmitStudent = (e: React.FormEvent) => {
    e.preventDefault()
    if (!name.trim()) return
    onSaveStudent(
      {
        name: name.trim(),
        subject: subject.trim() || 'Toán',
        deliveryMode,
        billingUnit,
        defaultRate: Math.max(0, defaultRate),
        defaultScheduleLabel: defaultScheduleLabel.trim() || 'Các ngày học',
        defaultLocation: defaultLocation.trim() || undefined,
        color,
        notes: notes.trim() || undefined,
      },
      editing?.id,
    )
    setShowForm(false)
  }

  const handleAddLoc = (e: React.FormEvent) => {
    e.preventDefault()
    const trimmed = newLocationText.trim()
    if (!trimmed) return
    onAddLocation(trimmed)
    setNewLocationText('')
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
  const totalPending = totalExpected - totalCollected

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <h2 className="text-base font-bold text-slate-900">
            Học sinh, Doanh thu tháng &amp; Vị trí dạy
          </h2>
          <select
            value={month}
            onChange={(e) => onChangeYearMonth(year, Number(e.target.value))}
            className="px-2.5 py-1 text-xs font-semibold border border-slate-200 rounded-lg bg-white"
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
            className="w-20 px-2.5 py-1 text-xs font-semibold border border-slate-200 rounded-lg bg-white"
          />
        </div>

        <button
          type="button"
          onClick={openAdd}
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold bg-indigo-600 hover:bg-indigo-700 text-white shadow-xs cursor-pointer"
        >
          <UserPlus className="w-4 h-4" />
          Thêm học sinh
        </button>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <div className="bg-white border border-slate-200 rounded-2xl p-4">
          <div className="text-xs font-semibold text-slate-500">
            Tổng học phí tháng {month}/{year}
          </div>
          <div className="text-xl font-bold text-slate-900 mt-1">
            {formatCurrency(totalExpected)} đồng
          </div>
        </div>
        <div className="bg-emerald-50/70 border border-emerald-200 rounded-2xl p-4">
          <div className="text-xs font-semibold text-emerald-700">Đã thu</div>
          <div className="text-xl font-bold text-emerald-700 mt-1">
            {formatCurrency(totalCollected)} đồng
          </div>
        </div>
        <div className="bg-amber-50/70 border border-amber-200 rounded-2xl p-4">
          <div className="text-xs font-semibold text-amber-700">Còn chưa thu</div>
          <div className="text-xl font-bold text-amber-700 mt-1">
            {formatCurrency(totalPending)} đồng
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
        {summaries.map(({ student: st, summary, paid }) => {
          const theme = COLOR_THEMES[st.color] ?? COLOR_THEMES.blue
          return (
            <div
              key={st.id}
              className="bg-white border border-slate-200 rounded-2xl p-4 shadow-xs flex flex-col justify-between gap-3"
            >
              <div className="space-y-2.5">
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-2.5">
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
                    <div>
                      <div className="font-bold text-slate-900 text-sm flex items-center gap-1.5">
                        <span>{st.name}</span>
                        <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded bg-slate-100 text-slate-600">
                          {st.subject}
                        </span>
                      </div>
                      <div className="text-xs text-slate-500 flex items-center gap-2 mt-0.5">
                        <span>
                          {formatCurrency(st.defaultRate)}đ / {st.billingUnit === 'ca' ? 'ca' : 'buổi'}
                        </span>
                        <span>•</span>
                        <span className="inline-flex items-center gap-0.5">
                          {st.deliveryMode === 'zoom' ? (
                            <>
                              <Video className="w-3 h-3 text-sky-600" /> Zoom
                            </>
                          ) : (
                            'Trực tiếp'
                          )}
                        </span>
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => openEdit(st)}
                      className="p-1.5 rounded-lg text-slate-400 hover:text-indigo-600 hover:bg-indigo-50 cursor-pointer"
                      title="Sửa học sinh"
                    >
                      <Edit3 className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        if (window.confirm(`Xóa học sinh "${st.name}" và toàn bộ lịch của em này?`)) {
                          onDeleteStudent(st.id)
                        }
                      }}
                      className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 cursor-pointer"
                      title="Xóa học sinh"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>

                {st.defaultLocation && (
                  <div className="text-xs text-teal-700 bg-teal-50/70 border border-teal-100 rounded-lg px-2.5 py-1 inline-flex items-center gap-1">
                    <MapPin className="w-3 h-3" />
                    <span>Vị trí mặc định: {st.defaultLocation}</span>
                  </div>
                )}

                <div className="flex items-center gap-1.5 text-[10px]">
                  <span className="text-slate-400">Tông màu:</span>
                  <span
                    className="px-1.5 py-0.5 rounded font-semibold"
                    style={{ backgroundColor: theme.double.bg, color: theme.double.text }}
                  >
                    2 ca
                  </span>
                  <span
                    className="px-1.5 py-0.5 rounded font-semibold border"
                    style={{
                      backgroundColor: theme.normal.bg,
                      borderColor: theme.normal.border,
                      color: theme.normal.text,
                    }}
                  >
                    1 ca
                  </span>
                  <span
                    className="px-1.5 py-0.5 rounded font-semibold border border-dashed"
                    style={{
                      backgroundColor: theme.makeup.bg,
                      borderColor: theme.makeup.border,
                      color: theme.makeup.text,
                    }}
                  >
                    Bù
                  </span>
                  <span
                    className="px-1.5 py-0.5 rounded font-semibold border border-dotted line-through"
                    style={{
                      backgroundColor: theme.absent.bg,
                      borderColor: theme.absent.border,
                      color: theme.absent.text,
                    }}
                  >
                    Nghỉ
                  </span>
                </div>

                <div className="bg-slate-50 border border-slate-200 rounded-xl p-2.5 flex items-center justify-between text-xs">
                  <div>
                    <div className="text-slate-500">
                      Tháng {month}/{year}:{' '}
                      <strong className="text-slate-800">
                        {summary.totalUnits} {st.billingUnit === 'ca' ? 'ca' : 'buổi'}
                      </strong>
                      {summary.absentSessions.length > 0 && (
                        <span className="text-slate-400">
                          {' '}
                          ({summary.absentSessions.length} nghỉ)
                        </span>
                      )}
                    </div>
                    <div className="text-sm font-bold text-indigo-700 mt-0.5">
                      {formatCurrency(summary.totalAmount)} đồng
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => onTogglePaid(st.id, year, month, summary.totalAmount)}
                    className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-[11px] font-bold border transition cursor-pointer ${
                      paid
                        ? 'bg-emerald-600 text-white border-emerald-600'
                        : 'bg-white text-slate-600 border-slate-300 hover:border-emerald-500 hover:text-emerald-700'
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
                </div>
              </div>

              <button
                type="button"
                onClick={() => onOpenSettlement(st.id)}
                className="w-full py-2 px-3 rounded-xl text-xs font-bold bg-slate-900 hover:bg-indigo-600 text-white transition cursor-pointer flex items-center justify-center gap-1.5"
              >
                <Receipt className="w-3.5 h-3.5" />
                Tổng kết &amp; Xuất phiếu tháng {month}
              </button>
            </div>
          )
        })}
      </div>

      <div className="bg-white border border-slate-200 rounded-2xl p-4 space-y-3">
        <div>
          <h3 className="text-sm font-bold text-slate-900 flex items-center gap-1.5">
            <MapPin className="w-4 h-4 text-teal-600" />
            Danh sách Vị trí dạy đặt sẵn (chọn nhanh khi tạo lịch &amp; lọc lịch)
          </h3>
          <p className="text-xs text-slate-500 mt-0.5">
            Thiết lập trước các cơ sở, phòng học, Zoom hoặc nhà học sinh để chọn nhanh chỉ bằng 1 click.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          {locations.map((loc) => (
            <span
              key={loc}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-teal-50 border border-teal-200 text-teal-800 text-xs font-semibold"
            >
              <MapPin className="w-3.5 h-3.5" />
              {loc}
              <button
                type="button"
                onClick={() => onRemoveLocation(loc)}
                className="text-teal-500 hover:text-rose-600 ml-0.5 cursor-pointer"
                title="Xóa vị trí"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </span>
          ))}
        </div>

        <form onSubmit={handleAddLoc} className="flex gap-2 max-w-md">
          <input
            type="text"
            value={newLocationText}
            onChange={(e) => setNewLocationText(e.target.value)}
            placeholder="Nhập vị trí mới (vd: Cơ sở 2, Phòng 301, Nhà Phúc...)"
            className="flex-1 px-3 py-2 text-xs border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-teal-500/30 focus:border-teal-500"
          />
          <button
            type="submit"
            className="inline-flex items-center gap-1 px-3.5 py-2 rounded-xl text-xs font-bold bg-teal-600 hover:bg-teal-700 text-white cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" /> Thêm vị trí
          </button>
        </form>
      </div>

      {showForm && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-[1px] flex items-center justify-center p-3">
          <div className="bg-white rounded-2xl shadow-xl border border-slate-200 w-full max-w-lg max-h-[92vh] overflow-y-auto">
            <div className="flex items-center justify-between px-5 py-3.5 border-b border-slate-200">
              <h3 className="text-base font-bold text-slate-900">
                {editing ? 'Chỉnh sửa học sinh' : 'Thêm học sinh mới'}
              </h3>
              <button
                type="button"
                onClick={() => setShowForm(false)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSubmitStudent} className="p-5 space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Tên học sinh *
                  </label>
                  <input
                    type="text"
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="Vd: Minh Anh"
                    className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Môn học
                  </label>
                  <input
                    type="text"
                    value={subject}
                    onChange={(e) => setSubject(e.target.value)}
                    placeholder="Vd: Toán"
                    className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
                  />
                  <div className="flex flex-wrap gap-1 mt-1">
                    {SUBJECT_PRESETS.map((sub) => (
                      <button
                        key={sub}
                        type="button"
                        onClick={() => setSubject(sub)}
                        className="text-[10px] px-1.5 py-0.5 rounded bg-slate-100 hover:bg-slate-200 text-slate-600 cursor-pointer"
                      >
                        {sub}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Hình thức dạy
                  </label>
                  <select
                    value={deliveryMode}
                    onChange={(e) => setDeliveryMode(e.target.value as DeliveryMode)}
                    className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg bg-white"
                  >
                    <option value="offline">Trực tiếp</option>
                    <option value="zoom">Zoom (Online)</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Đơn vị tính học phí
                  </label>
                  <select
                    value={billingUnit}
                    onChange={(e) => setBillingUnit(e.target.value as BillingUnit)}
                    className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg bg-white"
                  >
                    <option value="buoi">Theo buổi học</option>
                    <option value="ca">Theo ca học (Mỗi ca 1h30&apos;)</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Học phí mặc định / {billingUnit === 'ca' ? 'ca' : 'buổi'} (VNĐ)
                  </label>
                  <input
                    type="number"
                    step="10000"
                    min="0"
                    value={defaultRate}
                    onChange={(e) => setDefaultRate(Number(e.target.value) || 0)}
                    className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg font-semibold"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Vị trí dạy mặc định
                  </label>
                  <select
                    value={defaultLocation}
                    onChange={(e) => setDefaultLocation(e.target.value)}
                    className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg bg-white"
                  >
                    <option value="">— Chọn sau trên lịch —</option>
                    {locations.map((loc) => (
                      <option key={loc} value={loc}>
                        {loc}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Nhãn dòng ngày học trên phiếu
                </label>
                <input
                  type="text"
                  value={defaultScheduleLabel}
                  onChange={(e) => setDefaultScheduleLabel(e.target.value)}
                  placeholder="Vd: Thứ 2 và thứ 4 các ngày / Các ngày học"
                  className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Tông màu đại diện (học chính / gộp ca / học bù / nghỉ đều cùng tông)
                </label>
                <div className="grid grid-cols-4 gap-2">
                  {COLOR_LIST.map((theme) => {
                    const active = color === theme.key
                    return (
                      <button
                        key={theme.key}
                        type="button"
                        onClick={() => setColor(theme.key)}
                        className={`p-2 rounded-xl border text-left transition cursor-pointer ${
                          active
                            ? 'ring-2 ring-indigo-500 border-indigo-500 bg-slate-50'
                            : 'border-slate-200 hover:bg-slate-50'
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
                    )
                  })}
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Ghi chú thêm
                </label>
                <input
                  type="text"
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setShowForm(false)}
                  className="px-4 py-2 rounded-lg text-xs font-semibold bg-slate-100 text-slate-700 hover:bg-slate-200 cursor-pointer"
                >
                  Hủy
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 rounded-lg text-xs font-bold bg-indigo-600 text-white hover:bg-indigo-700 cursor-pointer"
                >
                  {editing ? 'Lưu học sinh' : 'Thêm học sinh'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  )
}
