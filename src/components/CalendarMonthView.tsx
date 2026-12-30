import { MapPin, Plus } from 'lucide-react'
import { useMemo } from 'react'
import type { LessonSession, Student } from '../types'
import { getSessionTone } from '../utils/colors'
import { formatDateISO, formatMinutes, getMonthDaysGrid } from '../utils/tuition'

interface CalendarMonthViewProps {
  year: number
  month: number
  sessions: LessonSession[]
  studentsMap: Map<string, Student>
  todayISO: string
  onAddForDate: (dateISO: string) => void
  onSessionClick: (session: LessonSession) => void
}

const WEEKDAY_LABELS = ['Thứ 2', 'Thứ 3', 'Thứ 4', 'Thứ 5', 'Thứ 6', 'Thứ 7', 'Chủ nhật']

export function CalendarMonthView({
  year,
  month,
  sessions,
  studentsMap,
  todayISO,
  onAddForDate,
  onSessionClick,
}: CalendarMonthViewProps) {
  const days = useMemo(() => getMonthDaysGrid(year, month), [year, month])

  const sessionsByDate = useMemo(() => {
    const map = new Map<string, LessonSession[]>()
    for (const s of sessions) {
      const list = map.get(s.date) ?? []
      list.push(s)
      map.set(s.date, list)
    }
    for (const list of map.values()) {
      list.sort((a, b) => a.startMinute - b.startMinute)
    }
    return map
  }, [sessions])

  const monthPrefix = `${year}-${String(month).padStart(2, '0')}-`
  const monthSessions = useMemo(
    () => sessions.filter((s) => s.date.startsWith(monthPrefix)),
    [sessions, monthPrefix],
  )
  const billableCount = monthSessions.filter((s) => s.status !== 'absent').length
  const totalUnits = monthSessions
    .filter((s) => s.status !== 'absent')
    .reduce((sum, s) => sum + s.units, 0)
  const absentCount = monthSessions.filter((s) => s.status === 'absent').length

  return (
    <div className="bg-white border border-slate-200 rounded-xl shadow-xs overflow-hidden">
      <div className="px-4 py-2.5 bg-slate-50 border-b border-slate-200 flex flex-wrap items-center justify-between gap-2 text-xs">
        <div className="flex flex-wrap items-center gap-3">
          <span className="font-semibold text-slate-700">
            Thống kê tháng {month}/{year} (theo bộ lọc):
          </span>
          <span className="px-2 py-0.5 rounded-full bg-indigo-50 text-indigo-700 font-semibold">
            {billableCount} buổi dạy
          </span>
          <span className="px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 font-semibold">
            {totalUnits} ca / đơn vị tính phí
          </span>
          {absentCount > 0 && (
            <span className="px-2 py-0.5 rounded-full bg-slate-100 text-slate-500 font-medium">
              {absentCount} buổi nghỉ
            </span>
          )}
        </div>
        <span className="text-slate-400">Bấm dấu + ở từng ngày để thêm lịch (kể cả ngày tương lai)</span>
      </div>

      <div className="grid grid-cols-7 border-b border-slate-200 bg-slate-50/70">
        {WEEKDAY_LABELS.map((label) => (
          <div
            key={label}
            className="py-2 text-center text-xs font-semibold text-slate-600 border-r last:border-r-0 border-slate-200"
          >
            {label}
          </div>
        ))}
      </div>

      <div className="grid grid-cols-7">
        {days.map((date) => {
          const iso = formatDateISO(date)
          const isCurrentMonth = date.getMonth() + 1 === month
          const isToday = iso === todayISO
          const daySessions = sessionsByDate.get(iso) ?? []

          return (
            <div
              key={iso}
              className={`min-h-[118px] p-1.5 border-r border-b border-slate-200 flex flex-col gap-1 transition group ${
                isCurrentMonth ? 'bg-white' : 'bg-slate-50/60'
              } ${isToday ? 'ring-2 ring-inset ring-indigo-400/70 bg-indigo-50/20' : ''}`}
            >
              <div className="flex items-center justify-between">
                <span
                  className={`inline-flex items-center justify-center w-6 h-6 rounded-full text-xs font-bold ${
                    isToday
                      ? 'bg-indigo-600 text-white'
                      : isCurrentMonth
                        ? 'text-slate-800'
                        : 'text-slate-400'
                  }`}
                >
                  {date.getDate()}
                </span>
                <button
                  type="button"
                  onClick={() => onAddForDate(iso)}
                  title={`Thêm buổi học ngày ${date.getDate()}/${date.getMonth() + 1}`}
                  className="opacity-60 group-hover:opacity-100 p-0.5 rounded hover:bg-indigo-100 text-slate-500 hover:text-indigo-700 transition cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                </button>
              </div>

              <div className="space-y-1 flex-1">
                {daySessions.map((session) => {
                  const student = studentsMap.get(session.studentId)
                  if (!student) return null
                  const tone = getSessionTone(student.color, session)
                  const loc = session.location || student.defaultLocation

                  return (
                    <button
                      key={session.id}
                      type="button"
                      onClick={() => onSessionClick(session)}
                      style={{
                        backgroundColor: tone.bg,
                        borderColor: tone.border,
                        borderStyle: tone.borderStyle,
                        color: tone.text,
                      }}
                      className="w-full text-left px-1.5 py-1 rounded-md border text-[11px] leading-tight hover:brightness-95 transition cursor-pointer"
                    >
                      <div className="flex items-center justify-between gap-1">
                        <span
                          className={`font-bold truncate ${
                            tone.lineThrough ? 'line-through' : ''
                          }`}
                        >
                          {student.name}
                        </span>
                        <span
                          style={{
                            backgroundColor: tone.badgeBg,
                            color: tone.badgeText,
                          }}
                          className="text-[9px] font-bold px-1 rounded shrink-0"
                        >
                          {session.status === 'absent'
                            ? 'Nghỉ'
                            : session.status === 'makeup'
                              ? `Bù${session.makeupForDate ? ` ${session.makeupForDate}` : ''}`
                              : session.units >= 2
                                ? `${session.units} ca`
                                : '1 ca'}
                        </span>
                      </div>
                      <div
                        style={{ color: tone.subText }}
                        className="text-[10px] truncate flex items-center justify-between gap-1 mt-0.5"
                      >
                        <span>
                          {formatMinutes(session.startMinute)}–
                          {formatMinutes(session.startMinute + session.durationMinutes)}
                        </span>
                        {loc && (
                          <span className="inline-flex items-center gap-0.5 truncate max-w-[80px] opacity-85">
                            <MapPin className="w-2.5 h-2.5 shrink-0" />
                            <span className="truncate">{loc}</span>
                          </span>
                        )}
                      </div>
                    </button>
                  )
                })}
              </div>
            </div>
          )
        })}
      </div>
    </div>
  )
}
