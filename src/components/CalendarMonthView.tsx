import { MapPin, Plus } from 'lucide-react'
import { useMemo, useState } from 'react'
import type { LessonSession, Student } from '../types'
import { COLOR_THEMES, getSessionTone } from '../utils/colors'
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

const WEEKDAY_LABELS = ['T2', 'T3', 'T4', 'T5', 'T6', 'T7', 'CN']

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
  const monthKey = `${year}-${String(month).padStart(2, '0')}`
  const [selectedByMonth, setSelectedByMonth] = useState<Record<string, string>>({})
  const defaultISO = todayISO.startsWith(`${monthKey}-`) ? todayISO : `${monthKey}-01`
  const selectedISO = selectedByMonth[monthKey] ?? defaultISO
  const setSelectedISO = (iso: string) => {
    setSelectedByMonth((prev) => ({ ...prev, [monthKey]: iso }))
  }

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

  const selectedDaySessions = sessionsByDate.get(selectedISO) ?? []
  const selectedDayNum = Number(selectedISO.split('-')[2])
  const selectedMonthNum = Number(selectedISO.split('-')[1])

  return (
    <div className="space-y-3">
      <div className="bg-white border border-slate-200 rounded-2xl shadow-xs overflow-hidden">
        <div className="grid grid-cols-7 border-b border-slate-100 bg-slate-50">
          {WEEKDAY_LABELS.map((label) => (
            <div
              key={label}
              className="py-2 text-center text-xs font-semibold text-slate-500"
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
            const isSelected = iso === selectedISO
            const daySessions = sessionsByDate.get(iso) ?? []

            return (
              <div
                key={iso}
                onClick={() => setSelectedISO(iso)}
                className={`min-h-[62px] sm:min-h-[106px] p-1 sm:p-1.5 border-r border-b border-slate-100 flex flex-col gap-1 transition cursor-pointer group ${
                  isCurrentMonth ? 'bg-white' : 'bg-slate-50/50'
                } ${isSelected ? 'bg-indigo-50/60 ring-2 ring-inset ring-indigo-500/70' : ''}`}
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
                    onClick={(e) => {
                      e.stopPropagation()
                      onAddForDate(iso)
                    }}
                    className="hidden sm:inline-flex opacity-0 group-hover:opacity-100 p-0.5 rounded hover:bg-indigo-100 text-slate-400 hover:text-indigo-700 cursor-pointer"
                    title="Thêm lịch"
                  >
                    <Plus className="w-3.5 h-3.5" />
                  </button>
                </div>

                <div className="flex sm:hidden flex-wrap gap-1 px-0.5">
                  {daySessions.slice(0, 6).map((session) => {
                    const st = studentsMap.get(session.studentId)
                    if (!st) return null
                    const theme = COLOR_THEMES[st.color] ?? COLOR_THEMES.blue
                    const bg =
                      session.status === 'absent'
                        ? theme.absent.border
                        : session.status === 'makeup'
                          ? theme.makeup.border
                          : session.units >= 2
                            ? theme.double.bg
                            : theme.swatch
                    return (
                      <span
                        key={session.id}
                        className="w-2 h-2 rounded-full"
                        style={{ backgroundColor: bg }}
                      />
                    )
                  })}
                </div>

                <div className="hidden sm:block space-y-1 flex-1">
                  {daySessions.map((session) => {
                    const student = studentsMap.get(session.studentId)
                    if (!student) return null
                    const tone = getSessionTone(student.color, session)

                    return (
                      <button
                        key={session.id}
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation()
                          onSessionClick(session)
                        }}
                        style={{
                          backgroundColor: tone.bg,
                          borderColor: tone.border,
                          borderStyle: tone.borderStyle,
                          color: tone.text,
                        }}
                        className="w-full text-left px-1.5 py-0.5 rounded-md border text-[11px] leading-tight hover:brightness-95 transition cursor-pointer flex items-center justify-between gap-1"
                      >
                        <span
                          className={`font-semibold truncate ${
                            tone.lineThrough ? 'line-through' : ''
                          }`}
                        >
                          {student.name}
                        </span>
                        <span className="text-[9px] font-bold shrink-0 opacity-85">
                          {session.status === 'absent'
                            ? 'Nghỉ'
                            : session.status === 'makeup'
                              ? 'Bù'
                              : session.units >= 2
                                ? `${session.units}c`
                                : formatMinutes(session.startMinute)}
                        </span>
                      </button>
                    )
                  })}
                </div>
              </div>
            )
          })}
        </div>
      </div>

      <div
        key={selectedISO}
        className="bg-white border border-slate-200 rounded-2xl p-3.5 space-y-2.5 sm:hidden animate-tab-enter"
      >
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-bold text-slate-900">
            Lịch ngày {selectedDayNum}/{selectedMonthNum}
          </h3>
          <button
            type="button"
            onClick={() => onAddForDate(selectedISO)}
            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl text-xs font-bold bg-indigo-600 text-white cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" /> Thêm buổi
          </button>
        </div>

        {selectedDaySessions.length === 0 ? (
          <p className="text-xs text-slate-400 py-3 text-center">
            Chưa có lịch dạy ngày này.
          </p>
        ) : (
          <div className="space-y-2">
            {selectedDaySessions.map((session) => {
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
                  className="w-full text-left px-3.5 py-2.5 rounded-xl border-[1.5px] flex items-center justify-between gap-2 cursor-pointer"
                >
                  <div className="min-w-0">
                    <div
                      className={`text-sm font-bold truncate ${
                        tone.lineThrough ? 'line-through' : ''
                      }`}
                    >
                      {student.name} • {student.subject}
                    </div>
                    <div
                      style={{ color: tone.subText }}
                      className="text-xs mt-0.5 flex items-center gap-2"
                    >
                      <span>
                        {formatMinutes(session.startMinute)}–
                        {formatMinutes(session.startMinute + session.durationMinutes)}
                      </span>
                      {loc && (
                        <span className="inline-flex items-center gap-0.5 truncate">
                          <MapPin className="w-3 h-3 shrink-0" /> {loc}
                        </span>
                      )}
                    </div>
                  </div>
                  <span
                    style={{ backgroundColor: tone.badgeBg, color: tone.badgeText }}
                    className="text-[11px] font-bold px-2 py-0.5 rounded-full shrink-0"
                  >
                    {session.status === 'absent'
                      ? 'Nghỉ'
                      : session.status === 'makeup'
                        ? `Bù${session.makeupForDate ? ` ${session.makeupForDate}` : ''}`
                        : session.units >= 2
                          ? `${session.units} ca`
                          : '1 ca'}
                  </span>
                </button>
              )
            })}
          </div>
        )}
      </div>
    </div>
  )
}
