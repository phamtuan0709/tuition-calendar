import { CalendarPlus, Clock, MapPin, Plus, Repeat, Trash2, X } from 'lucide-react'
import { useMemo, useState } from 'react'
import type { LessonSession, SessionStatus, Student } from '../types'
import { COLOR_THEMES, getSessionTone } from '../utils/colors'
import {
  CALENDAR_END_MINUTE,
  CALENDAR_START_MINUTE,
  formatCurrency,
  formatMinutes,
  getDatesInMonthByWeekdays,
} from '../utils/tuition'

interface SessionModalProps {
  isOpen: boolean
  editingSession: LessonSession | null
  initialDate: string
  initialStartMinute: number
  students: Student[]
  locations: string[]
  onAddLocation: (loc: string) => void
  onSaveSingle: (session: Omit<LessonSession, 'id'>, existingId?: string) => void
  onSaveBatch: (sessions: Omit<LessonSession, 'id'>[]) => void
  onDelete: (sessionId: string) => void
  onClose: () => void
}

const WEEKDAY_BTNS = [
  { day: 1, label: 'T2' },
  { day: 2, label: 'T3' },
  { day: 3, label: 'T4' },
  { day: 4, label: 'T5' },
  { day: 5, label: 'T6' },
  { day: 6, label: 'T7' },
  { day: 0, label: 'CN' },
]

const DURATION_OPTIONS = [
  { minutes: 60, label: '1 giờ' },
  { minutes: 90, label: "1h30' (1 ca)" },
  { minutes: 120, label: '2 giờ' },
  { minutes: 150, label: "2h30'" },
  { minutes: 180, label: '3 giờ (2 ca)' },
  { minutes: 210, label: "3h30'" },
  { minutes: 240, label: '4 giờ' },
]

const START_TIME_OPTIONS: number[] = []
for (let m = CALENDAR_START_MINUTE; m <= CALENDAR_END_MINUTE - 30; m += 30) {
  START_TIME_OPTIONS.push(m)
}

export function SessionModal(props: SessionModalProps) {
  if (!props.isOpen) return null
  const modalKey = `${props.editingSession?.id ?? 'new'}-${props.initialDate}-${props.initialStartMinute}`
  return <SessionModalInner key={modalKey} {...props} />
}

function SessionModalInner({
  editingSession,
  initialDate,
  initialStartMinute,
  students,
  locations,
  onAddLocation,
  onSaveSingle,
  onSaveBatch,
  onDelete,
  onClose,
}: SessionModalProps) {
  const [mode, setMode] = useState<'single' | 'recurring'>('single')

  const initialStudent = editingSession
    ? students.find((s) => s.id === editingSession.studentId) ?? students[0]
    : students[0]
  const [studentId, setStudentId] = useState(
    editingSession?.studentId ?? initialStudent?.id ?? '',
  )
  const [date, setDate] = useState(editingSession?.date ?? initialDate)
  const [startMinute, setStartMinute] = useState(() => {
    if (editingSession) return editingSession.startMinute
    return Math.max(CALENDAR_START_MINUTE, Math.min(initialStartMinute, CALENDAR_END_MINUTE - 90))
  })
  const [durationMinutes, setDurationMinutes] = useState(editingSession?.durationMinutes ?? 90)
  const [units, setUnits] = useState(editingSession?.units ?? 1)
  const [status, setStatus] = useState<SessionStatus>(editingSession?.status ?? 'normal')
  const [location, setLocation] = useState(
    editingSession?.location ?? initialStudent?.defaultLocation ?? locations[0] ?? '',
  )
  const [newLocationInput, setNewLocationInput] = useState('')
  const [showNewLoc, setShowNewLoc] = useState(false)
  const [rateInput, setRateInput] = useState<string>(
    editingSession?.rateOverride !== undefined ? String(editingSession.rateOverride) : '',
  )
  const [makeupForDate, setMakeupForDate] = useState(editingSession?.makeupForDate ?? '')
  const [note, setNote] = useState(editingSession?.note ?? '')

  const [batchYear, setBatchYear] = useState(() => Number(initialDate.split('-')[0]) || 2026)
  const [batchMonth, setBatchMonth] = useState(() => Number(initialDate.split('-')[1]) || 12)
  const [batchWeekdays, setBatchWeekdays] = useState<number[]>([1, 3])

  const selectedStudent = useMemo(
    () => students.find((s) => s.id === studentId),
    [students, studentId],
  )

  const handleStudentChange = (nextId: string) => {
    setStudentId(nextId)
    const st = students.find((s) => s.id === nextId)
    if (st && !editingSession) {
      setLocation(st.defaultLocation ?? '')
    }
  }

  const applyQuickShift = (shiftCount: 1 | 2) => {
    const targetDur = shiftCount === 2 ? 180 : 90
    setUnits(shiftCount)
    setDurationMinutes(targetDur)
    if (startMinute + targetDur > CALENDAR_END_MINUTE) {
      setStartMinute(CALENDAR_END_MINUTE - targetDur)
    }
  }

  const handleStartMinuteChange = (nextStart: number) => {
    setStartMinute(nextStart)
    if (nextStart + durationMinutes > CALENDAR_END_MINUTE) {
      const maxDur = Math.max(30, CALENDAR_END_MINUTE - nextStart)
      setDurationMinutes(maxDur)
    }
  }

  const handleDurationChange = (nextDur: number) => {
    setDurationMinutes(nextDur)
    if (startMinute + nextDur > CALENDAR_END_MINUTE) {
      setStartMinute(Math.max(CALENDAR_START_MINUTE, CALENDAR_END_MINUTE - nextDur))
    }
  }

  const handleAddInlineLocation = () => {
    const trimmed = newLocationInput.trim()
    if (!trimmed) return
    onAddLocation(trimmed)
    setLocation(trimmed)
    setNewLocationInput('')
    setShowNewLoc(false)
  }

  const previewDates = useMemo(
    () => getDatesInMonthByWeekdays(batchYear, batchMonth, batchWeekdays),
    [batchYear, batchMonth, batchWeekdays],
  )

  const endMinute = startMinute + durationMinutes
  const effectiveRate = rateInput.trim()
    ? Number(rateInput)
    : (selectedStudent?.defaultRate ?? 200000)
  const previewTone = getSessionTone(selectedStudent?.color ?? 'blue', { status, units })
  const theme = COLOR_THEMES[selectedStudent?.color ?? 'blue'] ?? COLOR_THEMES.blue

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    if (!studentId) return

    const parsedRate = rateInput.trim() ? Number(rateInput) : undefined
    const safeStart = Math.min(startMinute, CALENDAR_END_MINUTE - 30)
    const safeDuration = Math.min(durationMinutes, CALENDAR_END_MINUTE - safeStart)

    if (mode === 'single') {
      onSaveSingle(
        {
          studentId,
          date,
          startMinute: safeStart,
          durationMinutes: safeDuration,
          units: Math.max(0.5, units),
          status,
          location: location.trim() || undefined,
          rateOverride:
            parsedRate !== undefined && Number.isFinite(parsedRate) ? parsedRate : undefined,
          makeupForDate: status === 'makeup' ? makeupForDate.trim() || undefined : undefined,
          note: note.trim() || undefined,
        },
        editingSession?.id,
      )
    } else {
      if (previewDates.length === 0) return
      const batch: Omit<LessonSession, 'id'>[] = previewDates.map((d) => ({
        studentId,
        date: d,
        startMinute: safeStart,
        durationMinutes: safeDuration,
        units: Math.max(0.5, units),
        status,
        location: location.trim() || undefined,
        rateOverride:
          parsedRate !== undefined && Number.isFinite(parsedRate) ? parsedRate : undefined,
        note: note.trim() || undefined,
      }))
      onSaveBatch(batch)
    }
    onClose()
  }

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-[1px] flex items-center justify-center p-3">
      <div className="bg-white rounded-2xl shadow-xl border border-slate-200 w-full max-w-xl max-h-[92vh] overflow-y-auto">
        <div className="flex items-center justify-between px-5 py-3.5 border-b border-slate-200 sticky top-0 bg-white z-10">
          <div className="flex items-center gap-2">
            <CalendarPlus className="w-5 h-5 text-indigo-600" />
            <h2 className="text-base font-bold text-slate-900">
              {editingSession ? 'Chỉnh sửa buổi học' : 'Thêm lịch học mới'}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {!editingSession && (
          <div className="px-5 pt-3 flex gap-2">
            <button
              type="button"
              onClick={() => setMode('single')}
              className={`flex-1 py-2 px-3 rounded-lg text-xs font-semibold border transition cursor-pointer flex items-center justify-center gap-1.5 ${
                mode === 'single'
                  ? 'bg-indigo-600 text-white border-indigo-600'
                  : 'bg-slate-50 text-slate-600 border-slate-200 hover:bg-slate-100'
              }`}
            >
              <Clock className="w-3.5 h-3.5" />
              Thêm 1 buổi cụ thể
            </button>
            <button
              type="button"
              onClick={() => setMode('recurring')}
              className={`flex-1 py-2 px-3 rounded-lg text-xs font-semibold border transition cursor-pointer flex items-center justify-center gap-1.5 ${
                mode === 'recurring'
                  ? 'bg-indigo-600 text-white border-indigo-600'
                  : 'bg-slate-50 text-slate-600 border-slate-200 hover:bg-slate-100'
              }`}
            >
              <Repeat className="w-3.5 h-3.5" />
              Xếp lịch lặp cả tháng
            </button>
          </div>
        )}

        <form onSubmit={handleSubmit} className="p-5 space-y-4">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">
              Chọn học sinh
            </label>
            <div className="flex flex-wrap gap-1.5">
              {students.map((st) => {
                const stTheme = COLOR_THEMES[st.color] ?? COLOR_THEMES.blue
                const selected = st.id === studentId
                return (
                  <button
                    key={st.id}
                    type="button"
                    onClick={() => handleStudentChange(st.id)}
                    style={
                      selected
                        ? {
                            backgroundColor: stTheme.normal.bg,
                            borderColor: stTheme.normal.border,
                            color: stTheme.normal.text,
                          }
                        : undefined
                    }
                    className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold border transition cursor-pointer ${
                      selected
                        ? 'ring-2 ring-offset-1 ring-slate-300'
                        : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
                    }`}
                  >
                    <span
                      className="w-2.5 h-2.5 rounded-full"
                      style={{ backgroundColor: stTheme.swatch }}
                    />
                    <span>{st.name}</span>
                    <span className="text-[10px] opacity-75">
                      • {formatCurrency(st.defaultRate)}đ/{st.billingUnit === 'ca' ? 'ca' : 'buổi'}
                    </span>
                  </button>
                )
              })}
            </div>
          </div>

          {mode === 'single' ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Ngày dạy (xếp trước thoải mái)
                </label>
                <input
                  type="date"
                  required
                  value={date}
                  onChange={(e) => setDate(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500/30 focus:border-indigo-500"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Giờ bắt đầu (kết thúc muộn nhất 22:30)
                </label>
                <select
                  value={startMinute}
                  onChange={(e) => handleStartMinuteChange(Number(e.target.value))}
                  className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500/30 focus:border-indigo-500 bg-white"
                >
                  {START_TIME_OPTIONS.map((m) => (
                    <option key={m} value={m}>
                      {formatMinutes(m)}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          ) : (
            <div className="p-3 bg-slate-50 rounded-xl border border-slate-200 space-y-3">
              <div className="grid grid-cols-3 gap-2">
                <div>
                  <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                    Tháng
                  </label>
                  <select
                    value={batchMonth}
                    onChange={(e) => setBatchMonth(Number(e.target.value))}
                    className="w-full px-2.5 py-1.5 text-sm border border-slate-200 rounded-lg bg-white"
                  >
                    {Array.from({ length: 12 }, (_, i) => i + 1).map((m) => (
                      <option key={m} value={m}>
                        Tháng {m}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                    Năm
                  </label>
                  <input
                    type="number"
                    value={batchYear}
                    onChange={(e) => setBatchYear(Number(e.target.value) || 2026)}
                    className="w-full px-2.5 py-1.5 text-sm border border-slate-200 rounded-lg bg-white"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                    Giờ bắt đầu
                  </label>
                  <select
                    value={startMinute}
                    onChange={(e) => handleStartMinuteChange(Number(e.target.value))}
                    className="w-full px-2.5 py-1.5 text-sm border border-slate-200 rounded-lg bg-white"
                  >
                    {START_TIME_OPTIONS.map((m) => (
                      <option key={m} value={m}>
                        {formatMinutes(m)}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-slate-600 mb-1.5">
                  Lặp vào các thứ:
                </label>
                <div className="flex flex-wrap gap-1.5">
                  {WEEKDAY_BTNS.map((btn) => {
                    const active = batchWeekdays.includes(btn.day)
                    return (
                      <button
                        key={btn.day}
                        type="button"
                        onClick={() =>
                          setBatchWeekdays((prev) =>
                            prev.includes(btn.day)
                              ? prev.filter((x) => x !== btn.day)
                              : [...prev, btn.day],
                          )
                        }
                        className={`px-3 py-1 rounded-lg text-xs font-bold border transition cursor-pointer ${
                          active
                            ? 'bg-indigo-600 text-white border-indigo-600'
                            : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-100'
                        }`}
                      >
                        {btn.label}
                      </button>
                    )
                  })}
                </div>
              </div>

              <div className="text-xs text-slate-600 bg-white border border-slate-200 rounded-lg px-3 py-2">
                Sẽ tạo <strong>{previewDates.length} buổi</strong>:{' '}
                <span className="text-indigo-700 font-medium">
                  {previewDates.map((d) => Number(d.split('-')[2])).join(' - ') || 'Chưa chọn thứ'}
                </span>
              </div>
            </div>
          )}

          <div className="p-3 bg-slate-50 rounded-xl border border-slate-200 space-y-2.5">
            <div className="flex items-center justify-between">
              <label className="text-xs font-semibold text-slate-700">
                Chọn nhanh ca học &amp; Thời lượng
              </label>
              <span className="text-xs font-semibold text-indigo-700">
                {formatMinutes(startMinute)} – {formatMinutes(endMinute)}
                {endMinute >= CALENDAR_END_MINUTE && (
                  <span className="ml-1 text-[10px] text-rose-600">(tối đa 22:30)</span>
                )}
              </span>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => applyQuickShift(1)}
                style={
                  units === 1 && durationMinutes === 90
                    ? {
                        backgroundColor: theme.normal.bg,
                        borderColor: theme.normal.border,
                        color: theme.normal.text,
                      }
                    : undefined
                }
                className={`py-2 px-3 rounded-lg border text-xs font-bold transition cursor-pointer ${
                  units === 1 && durationMinutes === 90
                    ? 'shadow-xs'
                    : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-100'
                }`}
              >
                ⚡ 1 ca (1h30&apos;)
              </button>
              <button
                type="button"
                onClick={() => applyQuickShift(2)}
                style={
                  units === 2 && durationMinutes === 180
                    ? {
                        backgroundColor: theme.double.bg,
                        borderColor: theme.double.border,
                        color: theme.double.text,
                      }
                    : undefined
                }
                className={`py-2 px-3 rounded-lg border text-xs font-bold transition cursor-pointer ${
                  units === 2 && durationMinutes === 180
                    ? 'shadow-xs'
                    : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-100'
                }`}
              >
                ⚡⚡ 2 ca gộp (3h)
              </button>
            </div>

            <div className="grid grid-cols-2 gap-2.5 pt-1">
              <div>
                <label className="block text-[11px] font-medium text-slate-600 mb-1">
                  Số ca / buổi tính tiền
                </label>
                <input
                  type="number"
                  step="0.5"
                  min="0.5"
                  max="6"
                  value={units}
                  onChange={(e) => setUnits(Math.max(0.5, Number(e.target.value) || 1))}
                  className="w-full px-2.5 py-1.5 text-sm border border-slate-200 rounded-lg bg-white"
                />
              </div>
              <div>
                <label className="block text-[11px] font-medium text-slate-600 mb-1">
                  Thời lượng trên lịch
                </label>
                <select
                  value={durationMinutes}
                  onChange={(e) => handleDurationChange(Number(e.target.value))}
                  className="w-full px-2.5 py-1.5 text-sm border border-slate-200 rounded-lg bg-white"
                >
                  {DURATION_OPTIONS.map((opt) => (
                    <option key={opt.minutes} value={opt.minutes}>
                      {opt.label}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">
              Trạng thái buổi học (cùng tông màu {theme.label}, đổi đậm/nhạt)
            </label>
            <div className="grid grid-cols-3 gap-2">
              {(
                [
                  { key: 'normal', label: 'Học chính thức', tone: units >= 2 ? theme.double : theme.normal },
                  { key: 'makeup', label: 'Học bù', tone: theme.makeup },
                  { key: 'absent', label: 'Nghỉ (0đ)', tone: theme.absent },
                ] as const
              ).map((item) => {
                const active = status === item.key
                return (
                  <button
                    key={item.key}
                    type="button"
                    onClick={() => setStatus(item.key)}
                    style={{
                      backgroundColor: active ? item.tone.bg : '#ffffff',
                      borderColor: active ? item.tone.border : '#e2e8f0',
                      borderStyle: active ? item.tone.borderStyle : 'solid',
                      color: active ? item.tone.text : '#475569',
                    }}
                    className={`py-2 px-2 rounded-lg border-[1.5px] text-xs font-bold transition cursor-pointer ${
                      active ? 'ring-2 ring-offset-1 ring-slate-300' : 'hover:bg-slate-50'
                    }`}
                  >
                    {item.label}
                  </button>
                )
              })}
            </div>

            {status === 'makeup' && (
              <div className="mt-2">
                <label className="block text-[11px] font-medium text-slate-600 mb-1">
                  Học bù cho ngày nghỉ nào? (vd: 14)
                </label>
                <input
                  type="text"
                  value={makeupForDate}
                  onChange={(e) => setMakeupForDate(e.target.value)}
                  placeholder="Nhập số ngày, vd: 14"
                  className="w-full px-3 py-1.5 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500/30 focus:border-indigo-500"
                />
              </div>
            )}
          </div>

          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label className="text-xs font-semibold text-slate-700 inline-flex items-center gap-1">
                <MapPin className="w-3.5 h-3.5 text-teal-600" />
                Vị trí dạy (chọn nhanh từ danh sách đặt sẵn)
              </label>
              <button
                type="button"
                onClick={() => setShowNewLoc((v) => !v)}
                className="text-[11px] font-semibold text-indigo-600 hover:text-indigo-800 inline-flex items-center gap-0.5 cursor-pointer"
              >
                <Plus className="w-3 h-3" /> Thêm vị trí mới
              </button>
            </div>

            <div className="flex flex-wrap gap-1.5">
              {locations.map((loc) => {
                const active = location === loc
                return (
                  <button
                    key={loc}
                    type="button"
                    onClick={() => setLocation(active ? '' : loc)}
                    className={`px-2.5 py-1 rounded-lg text-xs font-medium border transition cursor-pointer ${
                      active
                        ? 'bg-teal-600 text-white border-teal-600'
                        : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'
                    }`}
                  >
                    {loc}
                  </button>
                )
              })}
            </div>

            {showNewLoc && (
              <div className="mt-2 flex gap-1.5">
                <input
                  type="text"
                  value={newLocationInput}
                  onChange={(e) => setNewLocationInput(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault()
                      handleAddInlineLocation()
                    }
                  }}
                  placeholder="Nhập tên vị trí mới (vd: Phòng 3, Nhà chị Lan...)"
                  className="flex-1 px-2.5 py-1.5 text-xs border border-slate-200 rounded-lg focus:outline-none focus:border-teal-500"
                />
                <button
                  type="button"
                  onClick={handleAddInlineLocation}
                  className="px-3 py-1.5 text-xs font-semibold bg-teal-600 text-white rounded-lg hover:bg-teal-700 cursor-pointer"
                >
                  Lưu vị trí
                </button>
              </div>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Đơn giá riêng buổi này (để trống = mặc định{' '}
                {formatCurrency(selectedStudent?.defaultRate ?? 200000)}đ)
              </label>
              <input
                type="number"
                step="10000"
                min="0"
                value={rateInput}
                onChange={(e) => setRateInput(e.target.value)}
                placeholder={String(selectedStudent?.defaultRate ?? 200000)}
                className="w-full px-3 py-1.5 text-sm border border-slate-200 rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Ghi chú</label>
              <input
                type="text"
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder="Vd: Học gộp 2 ca, kiểm tra giữa kỳ..."
                className="w-full px-3 py-1.5 text-sm border border-slate-200 rounded-lg"
              />
            </div>
          </div>

          <div
            style={{
              backgroundColor: previewTone.bg,
              borderColor: previewTone.border,
              borderStyle: previewTone.borderStyle,
              color: previewTone.text,
            }}
            className="rounded-xl border-[1.5px] px-3.5 py-2.5 flex items-center justify-between text-xs"
          >
            <div>
              <div className={`font-bold ${previewTone.lineThrough ? 'line-through' : ''}`}>
                Xem trước: {selectedStudent?.name ?? 'Học sinh'} •{' '}
                {formatMinutes(startMinute)}–{formatMinutes(endMinute)}
                {location ? ` • ${location}` : ''}
              </div>
              <div style={{ color: previewTone.subText }} className="text-[11px] mt-0.5">
                {status === 'absent'
                  ? 'Buổi nghỉ — không tính vào tổng tiền tháng'
                  : `${units} ${selectedStudent?.billingUnit === 'ca' ? 'ca' : 'buổi'} × ${formatCurrency(effectiveRate)}đ = ${formatCurrency(units * effectiveRate)} đồng`}
              </div>
            </div>
          </div>

          <div className="flex items-center justify-between pt-2 border-t border-slate-100">
            {editingSession ? (
              <button
                type="button"
                onClick={() => {
                  onDelete(editingSession.id)
                  onClose()
                }}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-semibold text-rose-600 bg-rose-50 hover:bg-rose-100 border border-rose-200 cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" />
                Xóa buổi này
              </button>
            ) : (
              <div />
            )}

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 rounded-lg text-xs font-semibold text-slate-600 bg-slate-100 hover:bg-slate-200 cursor-pointer"
              >
                Hủy
              </button>
              <button
                type="submit"
                className="px-5 py-2 rounded-lg text-xs font-semibold text-white bg-indigo-600 hover:bg-indigo-700 shadow-xs cursor-pointer"
              >
                {editingSession
                  ? 'Lưu thay đổi'
                  : mode === 'recurring'
                    ? `Tạo ${previewDates.length} buổi`
                    : 'Thêm vào lịch'}
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  )
}
