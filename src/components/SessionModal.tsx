import {
  Bell,
  ChevronDown,
  Clock,
  CopyPlus,
  MapPin,
  Plus,
  Repeat,
  Trash2,
  X,
} from 'lucide-react'
import { useMemo, useState } from 'react'
import type { LessonSession, NotificationSettings, SessionStatus, Student } from '../types'
import { COLOR_THEMES } from '../utils/colors'
import {
  addDays,
  CALENDAR_END_MINUTE,
  CALENDAR_START_MINUTE,
  formatCurrency,
  formatDateISO,
  formatMinutes,
  getDatesInMonthByWeekdays,
  parseDateISO,
} from '../utils/tuition'

interface SessionModalProps {
  isOpen: boolean
  editingSession: LessonSession | null
  initialDate: string
  initialStartMinute: number
  students: Student[]
  locations: string[]
  notificationSettings: NotificationSettings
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

const START_TIME_OPTIONS: number[] = []
for (let m = CALENDAR_START_MINUTE; m <= CALENDAR_END_MINUTE - 30; m += 30) {
  START_TIME_OPTIONS.push(m)
}

function formatDurationLabel(minutes: number): string {
  const h = Math.floor(minutes / 60)
  const m = minutes % 60
  if (h === 0) return `${m}p`
  if (m === 0) return `${h}h`
  return `${h}h${m}'`
}

function suggestUnitsFromDuration(durationMinutes: number): number {
  const raw = durationMinutes / 90
  return Math.max(0.5, Math.round(raw * 2) / 2)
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
  notificationSettings,
  onAddLocation,
  onSaveSingle,
  onSaveBatch,
  onDelete,
  onClose,
}: SessionModalProps) {
  const [mode, setMode] = useState<'single' | 'recurring'>('single')
  const [showAdvanced, setShowAdvanced] = useState(
    Boolean(
      editingSession &&
        (editingSession.rateOverride !== undefined ||
          editingSession.note ||
          editingSession.reminderMinutesOverride !== undefined),
    ),
  )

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
  const [reminderChoice, setReminderChoice] = useState<string>(() => {
    if (editingSession?.reminderMinutesOverride === 'off') return 'off'
    if (typeof editingSession?.reminderMinutesOverride === 'number') {
      return String(editingSession.reminderMinutesOverride)
    }
    return 'default'
  })

  const [batchYear, setBatchYear] = useState(() => Number(initialDate.split('-')[0]) || 2026)
  const [batchMonth, setBatchMonth] = useState(() => Number(initialDate.split('-')[1]) || 12)
  const [batchWeekdays, setBatchWeekdays] = useState<number[]>([1, 3])

  const selectedStudent = useMemo(
    () => students.find((s) => s.id === studentId),
    [students, studentId],
  )

  const endMinute = Math.min(CALENDAR_END_MINUTE, startMinute + durationMinutes)

  const endTimeOptions = useMemo(() => {
    const opts: number[] = []
    for (let m = startMinute + 30; m <= CALENDAR_END_MINUTE; m += 30) {
      opts.push(m)
    }
    return opts
  }, [startMinute])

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
      const clampedDur = Math.max(30, CALENDAR_END_MINUTE - nextStart)
      setDurationMinutes(clampedDur)
      setUnits(suggestUnitsFromDuration(clampedDur))
    }
  }

  const handleEndMinuteChange = (nextEnd: number) => {
    const safeEnd = Math.min(CALENDAR_END_MINUTE, Math.max(startMinute + 30, nextEnd))
    const nextDur = safeEnd - startMinute
    setDurationMinutes(nextDur)
    setUnits(suggestUnitsFromDuration(nextDur))
  }

  const handleAddInlineLocation = () => {
    const trimmed = newLocationInput.trim()
    if (!trimmed) return
    onAddLocation(trimmed)
    setLocation(trimmed)
    setNewLocationInput('')
    setShowNewLoc(false)
  }

  const parseReminderOverride = (): number | 'off' | undefined => {
    if (reminderChoice === 'default') return undefined
    if (reminderChoice === 'off') return 'off'
    const n = Number(reminderChoice)
    return Number.isFinite(n) ? Math.max(0, n) : undefined
  }

  const previewDates = useMemo(
    () => getDatesInMonthByWeekdays(batchYear, batchMonth, batchWeekdays),
    [batchYear, batchMonth, batchWeekdays],
  )

  const theme = COLOR_THEMES[selectedStudent?.color ?? 'blue'] ?? COLOR_THEMES.blue

  const buildSinglePayload = (overrideDate?: string): Omit<LessonSession, 'id'> => {
    const parsedRate = rateInput.trim() ? Number(rateInput) : undefined
    const safeStart = Math.min(startMinute, CALENDAR_END_MINUTE - 30)
    const safeDuration = Math.min(durationMinutes, CALENDAR_END_MINUTE - safeStart)
    return {
      studentId,
      date: overrideDate ?? date,
      startMinute: safeStart,
      durationMinutes: safeDuration,
      units: Math.max(0.5, units),
      status,
      location: location.trim() || undefined,
      rateOverride:
        parsedRate !== undefined && Number.isFinite(parsedRate) ? parsedRate : undefined,
      makeupForDate: status === 'makeup' ? makeupForDate.trim() || undefined : undefined,
      note: note.trim() || undefined,
      reminderMinutesOverride: parseReminderOverride(),
    }
  }

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    if (!studentId) return

    if (mode === 'single') {
      onSaveSingle(buildSinglePayload(), editingSession?.id)
    } else {
      if (previewDates.length === 0) return
      const parsedRate = rateInput.trim() ? Number(rateInput) : undefined
      const safeStart = Math.min(startMinute, CALENDAR_END_MINUTE - 30)
      const safeDuration = Math.min(durationMinutes, CALENDAR_END_MINUTE - safeStart)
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
        reminderMinutesOverride: parseReminderOverride(),
      }))
      onSaveBatch(batch)
    }
    onClose()
  }

  const handleDuplicateNextWeek = () => {
    if (!studentId) return
    const nextDate = formatDateISO(addDays(parseDateISO(date), 7))
    onSaveSingle(buildSinglePayload(nextDate))
    onClose()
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
            <h2 className="text-base font-bold text-slate-900">
              {editingSession ? 'Sửa buổi học' : 'Thêm buổi học'}
            </h2>
            <span className="text-xs font-semibold px-2 py-0.5 rounded-full bg-indigo-50 text-indigo-700">
              {formatDurationLabel(endMinute - startMinute)} • {units}{' '}
              {selectedStudent?.billingUnit === 'ca' ? 'ca' : 'buổi'}
            </span>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-full text-slate-400 hover:bg-slate-100 hover:text-slate-700 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {students.length === 0 ? (
          <div className="p-6 text-center space-y-3">
            <p className="text-sm text-slate-600">
              Chưa có học sinh nào. Hãy sang tab <strong>Quản lý → Học sinh</strong> để thêm học
              sinh trước khi xếp lịch.
            </p>
            <button
              type="button"
              onClick={onClose}
              className="px-5 py-2.5 rounded-xl text-sm font-bold bg-indigo-600 text-white cursor-pointer"
            >
              Đã hiểu
            </button>
          </div>
        ) : (
          <>
            <form
              id="session-modal-form"
              onSubmit={handleSubmit}
              className="flex-1 overflow-y-auto px-5 py-4 space-y-4"
            >
              {!editingSession && (
                <div className="grid grid-cols-2 gap-1 p-1 bg-slate-100 rounded-xl">
                  <button
                    type="button"
                    onClick={() => setMode('single')}
                    className={`py-2 rounded-lg text-xs font-semibold transition cursor-pointer ${
                      mode === 'single' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-500'
                    }`}
                  >
                    1 buổi
                  </button>
                  <button
                    type="button"
                    onClick={() => setMode('recurring')}
                    className={`py-2 rounded-lg text-xs font-semibold transition cursor-pointer inline-flex items-center justify-center gap-1 ${
                      mode === 'recurring'
                        ? 'bg-white text-slate-900 shadow-xs'
                        : 'text-slate-500'
                    }`}
                  >
                    <Repeat className="w-3.5 h-3.5" /> Lặp cả tháng
                  </button>
                </div>
              )}

              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1.5">
                  Học sinh
                </label>
                <select
                  value={studentId}
                  onChange={(e) => handleStudentChange(e.target.value)}
                  className="w-full px-3.5 py-2.5 text-sm font-semibold border border-slate-200 rounded-xl bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500/25 focus:border-indigo-500"
                >
                  {students.map((st) => (
                    <option key={st.id} value={st.id}>
                      {st.name} — {st.subject} ({formatCurrency(st.defaultRate)}đ/
                      {st.billingUnit === 'ca' ? 'ca' : 'buổi'})
                    </option>
                  ))}
                </select>
              </div>

              {mode === 'single' ? (
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1.5">
                    Ngày học
                  </label>
                  <input
                    type="date"
                    required
                    value={date}
                    onChange={(e) => setDate(e.target.value)}
                    className="w-full min-w-0 px-3 py-2.5 text-sm font-medium border border-slate-200 rounded-xl bg-white"
                  />
                </div>
              ) : (
                <div className="p-3.5 bg-slate-50 rounded-2xl border border-slate-200 space-y-3">
                  <div className="grid grid-cols-2 gap-2">
                    <div className="min-w-0">
                      <label className="block text-[10px] font-semibold text-slate-500 mb-1">
                        Tháng
                      </label>
                      <select
                        value={batchMonth}
                        onChange={(e) => setBatchMonth(Number(e.target.value))}
                        className="w-full min-w-0 px-2.5 py-2 text-sm border border-slate-200 rounded-xl bg-white"
                      >
                        {Array.from({ length: 12 }, (_, i) => i + 1).map((m) => (
                          <option key={m} value={m}>
                            Tháng {m}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div className="min-w-0">
                      <label className="block text-[10px] font-semibold text-slate-500 mb-1">
                        Năm
                      </label>
                      <input
                        type="number"
                        value={batchYear}
                        onChange={(e) => setBatchYear(Number(e.target.value) || 2026)}
                        className="w-full min-w-0 px-2.5 py-2 text-sm border border-slate-200 rounded-xl bg-white"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-7 gap-1">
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
                          className={`py-2 rounded-xl text-xs font-bold border transition cursor-pointer ${
                            active
                              ? 'bg-indigo-600 text-white border-indigo-600'
                              : 'bg-white text-slate-600 border-slate-200'
                          }`}
                        >
                          {btn.label}
                        </button>
                      )
                    })}
                  </div>

                  <div className="text-xs text-slate-600">
                    Sẽ tạo <strong>{previewDates.length} buổi</strong>:{' '}
                    <span className="text-indigo-700 font-semibold">
                      {previewDates.map((d) => Number(d.split('-')[2])).join(', ') ||
                        'Chưa chọn thứ'}
                    </span>
                  </div>
                </div>
              )}

              <div className="p-3.5 bg-slate-50 rounded-2xl border border-slate-200 space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-slate-700 inline-flex items-center gap-1.5">
                    <Clock className="w-3.5 h-3.5 text-indigo-600" />
                    Khung giờ học (tối đa 22:30)
                  </span>
                  <span className="text-xs font-semibold text-indigo-700">
                    {formatMinutes(startMinute)} → {formatMinutes(endMinute)}
                  </span>
                </div>

                <div className="grid grid-cols-2 gap-2.5">
                  <div className="min-w-0">
                    <label className="block text-[11px] font-semibold text-slate-500 mb-1">
                      Giờ bắt đầu
                    </label>
                    <select
                      value={startMinute}
                      onChange={(e) => handleStartMinuteChange(Number(e.target.value))}
                      className="w-full min-w-0 px-2.5 py-2.5 text-sm font-bold border border-slate-200 rounded-xl bg-white"
                    >
                      {START_TIME_OPTIONS.map((m) => (
                        <option key={m} value={m}>
                          {formatMinutes(m)}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="min-w-0">
                    <label className="block text-[11px] font-semibold text-slate-500 mb-1">
                      Giờ kết thúc
                    </label>
                    <select
                      value={endMinute}
                      onChange={(e) => handleEndMinuteChange(Number(e.target.value))}
                      className="w-full min-w-0 px-2.5 py-2.5 text-sm font-bold border border-slate-200 rounded-xl bg-white"
                    >
                      {endTimeOptions.map((m) => (
                        <option key={m} value={m}>
                          {formatMinutes(m)} ({formatDurationLabel(m - startMinute)})
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div>
                  <div className="text-[11px] font-medium text-slate-500 mb-1.5">
                    Chọn nhanh theo ca:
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
                      className={`py-2 px-3 rounded-xl border-[1.5px] text-xs font-bold transition active:scale-95 cursor-pointer ${
                        units === 1 && durationMinutes === 90
                          ? ''
                          : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-100'
                      }`}
                    >
                      1 ca (1h30&apos;)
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
                      className={`py-2 px-3 rounded-xl border-[1.5px] text-xs font-bold transition active:scale-95 cursor-pointer ${
                        units === 2 && durationMinutes === 180
                          ? ''
                          : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-100'
                      }`}
                    >
                      2 ca gộp (3h)
                    </button>
                  </div>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1.5">
                  Trạng thái
                </label>
                <div className="grid grid-cols-3 gap-2">
                  {(
                    [
                      {
                        key: 'normal',
                        label: 'Học',
                        tone: units >= 2 ? theme.double : theme.normal,
                      },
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
                        className="py-2.5 rounded-xl border-[1.5px] text-xs font-bold transition cursor-pointer"
                      >
                        {item.label}
                      </button>
                    )
                  })}
                </div>

                {status === 'makeup' && (
                  <input
                    type="text"
                    value={makeupForDate}
                    onChange={(e) => setMakeupForDate(e.target.value)}
                    placeholder="Học bù cho ngày nghỉ nào? (vd: 14)"
                    className="mt-2 w-full px-3 py-2 text-sm border border-slate-200 rounded-xl"
                  />
                )}
              </div>

              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label className="text-xs font-semibold text-slate-600 inline-flex items-center gap-1">
                    <MapPin className="w-3.5 h-3.5 text-teal-600" /> Vị trí dạy
                  </label>
                  <button
                    type="button"
                    onClick={() => setShowNewLoc((v) => !v)}
                    className="text-xs font-semibold text-indigo-600 inline-flex items-center gap-0.5 cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" /> Thêm nhanh
                  </button>
                </div>
                <select
                  value={location}
                  onChange={(e) => setLocation(e.target.value)}
                  className="w-full px-3.5 py-2.5 text-sm border border-slate-200 rounded-xl bg-white"
                >
                  <option value="">— Không chọn —</option>
                  {locations.map((loc) => (
                    <option key={loc} value={loc}>
                      {loc}
                    </option>
                  ))}
                </select>

                {showNewLoc && (
                  <div className="mt-2 flex gap-2">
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
                      placeholder="Tên vị trí mới..."
                      className="flex-1 min-w-0 px-3 py-2 text-sm border border-slate-200 rounded-xl"
                    />
                    <button
                      type="button"
                      onClick={handleAddInlineLocation}
                      className="px-3.5 py-2 text-xs font-bold bg-teal-600 text-white rounded-xl cursor-pointer shrink-0"
                    >
                      Lưu
                    </button>
                  </div>
                )}
              </div>

              {editingSession && (
                <button
                  type="button"
                  onClick={handleDuplicateNextWeek}
                  className="w-full py-2 px-3 rounded-xl text-xs font-semibold bg-slate-50 hover:bg-slate-100 text-slate-700 border border-slate-200 inline-flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <CopyPlus className="w-4 h-4 text-indigo-600" />
                  Nhân bản buổi này sang tuần sau (+7 ngày)
                </button>
              )}

              <div className="border-t border-slate-100 pt-2">
                <button
                  type="button"
                  onClick={() => setShowAdvanced((v) => !v)}
                  className="w-full flex items-center justify-between py-1.5 text-xs font-semibold text-slate-500 hover:text-slate-800 cursor-pointer"
                >
                  <span>Tùy chọn thêm (số ca tính tiền, giá, báo nhắc, ghi chú)</span>
                  <ChevronDown
                    className={`w-4 h-4 transition-transform duration-250 ${
                      showAdvanced ? 'rotate-180' : ''
                    }`}
                  />
                </button>

                <div className="accordion-grid" data-open={showAdvanced}>
                  <div>
                    <div className="mt-2.5 space-y-3 pb-1">
                      <div className="grid grid-cols-2 gap-2.5">
                        <div className="min-w-0">
                          <label className="block text-[11px] font-medium text-slate-500 mb-1">
                            Số ca / buổi tính tiền
                          </label>
                          <input
                            type="number"
                            step="0.5"
                            min="0.5"
                            max="6"
                            value={units}
                            onChange={(e) => setUnits(Math.max(0.5, Number(e.target.value) || 1))}
                            className="w-full min-w-0 px-3 py-2 text-sm border border-slate-200 rounded-xl"
                          />
                        </div>
                        <div className="min-w-0">
                          <label className="block text-[11px] font-medium text-slate-500 mb-1">
                            Giá riêng (mặc định {formatCurrency(selectedStudent?.defaultRate ?? 200000)}đ)
                          </label>
                          <input
                            type="number"
                            step="10000"
                            min="0"
                            value={rateInput}
                            onChange={(e) => setRateInput(e.target.value)}
                            placeholder={String(selectedStudent?.defaultRate ?? 200000)}
                            className="w-full min-w-0 px-3 py-2 text-sm border border-slate-200 rounded-xl"
                          />
                        </div>
                      </div>

                      <div>
                        <label className="block text-[11px] font-medium text-slate-500 mb-1 inline-flex items-center gap-1">
                          <Bell className="w-3 h-3 text-indigo-500" /> Nhắc giờ cho riêng buổi này
                        </label>
                        <select
                          value={reminderChoice}
                          onChange={(e) => setReminderChoice(e.target.value)}
                          className="w-full px-3 py-2 text-sm border border-slate-200 rounded-xl bg-white"
                        >
                          <option value="default">
                            Theo mặc định (
                            {notificationSettings.minutesBefore === 0
                              ? 'Đúng giờ vào ca'
                              : `Trước ${notificationSettings.minutesBefore} phút`}
                            )
                          </option>
                          <option value="0">Đúng giờ vào ca (0 phút)</option>
                          <option value="5">Trước 5 phút</option>
                          <option value="10">Trước 10 phút</option>
                          <option value="15">Trước 15 phút</option>
                          <option value="30">Trước 30 phút</option>
                          <option value="off">Tắt thông báo buổi này</option>
                        </select>
                      </div>

                      <div>
                        <label className="block text-[11px] font-medium text-slate-500 mb-1">
                          Ghi chú
                        </label>
                        <input
                          type="text"
                          value={note}
                          onChange={(e) => setNote(e.target.value)}
                          placeholder="Ghi chú buổi học..."
                          className="w-full px-3 py-2 text-sm border border-slate-200 rounded-xl"
                        />
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </form>

            <div className="px-5 py-3.5 border-t border-slate-100 bg-white flex items-center gap-2.5 shrink-0 safe-bottom-nav">
              {editingSession && (
                <button
                  type="button"
                  onClick={() => {
                    onDelete(editingSession.id)
                    onClose()
                  }}
                  className="inline-flex items-center justify-center gap-1 px-3.5 py-2.5 rounded-xl text-sm font-semibold text-rose-600 bg-rose-50 hover:bg-rose-100 cursor-pointer shrink-0"
                >
                  <Trash2 className="w-4 h-4" />
                  Xóa
                </button>
              )}
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2.5 rounded-xl text-sm font-semibold text-slate-600 bg-slate-100 hover:bg-slate-200 cursor-pointer shrink-0"
              >
                Hủy
              </button>
              <button
                type="submit"
                form="session-modal-form"
                className="flex-1 py-2.5 rounded-xl text-sm font-bold text-white bg-indigo-600 hover:bg-indigo-700 shadow-xs cursor-pointer"
              >
                {editingSession
                  ? 'Lưu thay đổi'
                  : mode === 'recurring'
                    ? `Tạo ${previewDates.length} buổi`
                    : 'Lưu lịch'}
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  )
}
