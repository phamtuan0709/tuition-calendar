import { MapPin, Video } from 'lucide-react'
import { useEffect, useMemo, useRef, useState } from 'react'
import type { LessonSession, Student } from '../types'
import { getSessionTone } from '../utils/colors'
import {
  addDays,
  CALENDAR_END_MINUTE,
  CALENDAR_START_MINUTE,
  formatDateISO,
  formatMinutes,
} from '../utils/tuition'

interface CalendarWeekViewProps {
  weekStart: Date
  sessions: LessonSession[]
  studentsMap: Map<string, Student>
  todayISO: string
  onSlotClick: (dateISO: string, startMinute: number) => void
  onSessionClick: (session: LessonSession) => void
}

const SLOT_MINUTES = 30
const SLOT_HEIGHT = 34
const TOTAL_SLOTS = (CALENDAR_END_MINUTE - CALENDAR_START_MINUTE) / SLOT_MINUTES
const DAY_NAMES = ['T2', 'T3', 'T4', 'T5', 'T6', 'T7', 'CN']

interface PositionedSession {
  session: LessonSession
  col: number
  totalCols: number
}

function layoutDaySessions(daySessions: LessonSession[]): PositionedSession[] {
  const sorted = [...daySessions].sort(
    (a, b) => a.startMinute - b.startMinute || b.durationMinutes - a.durationMinutes,
  )

  const placed: { session: LessonSession; col: number; endMinute: number }[] = []
  const clusters: { items: typeof placed; maxCol: number }[] = []

  for (const session of sorted) {
    const endMinute = session.startMinute + session.durationMinutes
    let cluster = clusters[clusters.length - 1]
    const overlapsCluster =
      cluster && cluster.items.some((item) => item.endMinute > session.startMinute)

    if (!overlapsCluster) {
      cluster = { items: [], maxCol: 0 }
      clusters.push(cluster)
    }

    const usedCols = new Set(
      cluster.items
        .filter((item) => item.endMinute > session.startMinute)
        .map((item) => item.col),
    )
    let col = 0
    while (usedCols.has(col)) col += 1

    const entry = { session, col, endMinute }
    cluster.items.push(entry)
    cluster.maxCol = Math.max(cluster.maxCol, col + 1)
    placed.push(entry)
  }

  const results: PositionedSession[] = []
  for (const cluster of clusters) {
    for (const item of cluster.items) {
      results.push({
        session: item.session,
        col: item.col,
        totalCols: cluster.maxCol,
      })
    }
  }
  return results
}

export function CalendarWeekView({
  weekStart,
  sessions,
  studentsMap,
  todayISO,
  onSlotClick,
  onSessionClick,
}: CalendarWeekViewProps) {
  const scrollRef = useRef<HTMLDivElement>(null)
  const [nowMinute, setNowMinute] = useState(() => {
    const now = new Date()
    return now.getHours() * 60 + now.getMinutes()
  })

  useEffect(() => {
    const timer = window.setInterval(() => {
      const now = new Date()
      setNowMinute(now.getHours() * 60 + now.getMinutes())
    }, 60_000)
    return () => window.clearInterval(timer)
  }, [])

  const weekDays = useMemo(
    () => Array.from({ length: 7 }, (_, i) => addDays(weekStart, i)),
    [weekStart],
  )

  const timeSlots = useMemo(
    () =>
      Array.from(
        { length: TOTAL_SLOTS },
        (_, i) => CALENDAR_START_MINUTE + i * SLOT_MINUTES,
      ),
    [],
  )

  const sessionsByDay = useMemo(() => {
    const map = new Map<string, PositionedSession[]>()
    for (const d of weekDays) {
      const iso = formatDateISO(d)
      const list = sessions.filter((s) => s.date === iso)
      map.set(iso, layoutDaySessions(list))
    }
    return map
  }, [weekDays, sessions])

  const weekStartISO = formatDateISO(weekStart)
  useEffect(() => {
    const el = scrollRef.current
    if (!el) return
    let earliest: number | null = null
    for (const list of sessionsByDay.values()) {
      for (const item of list) {
        if (earliest === null || item.session.startMinute < earliest) {
          earliest = item.session.startMinute
        }
      }
    }
    const targetMin =
      earliest !== null ? Math.max(CALENDAR_START_MINUTE, earliest - 60) : 13 * 60 + 30
    const targetTop = ((targetMin - CALENDAR_START_MINUTE) / SLOT_MINUTES) * SLOT_HEIGHT
    el.scrollTo({ top: Math.max(0, targetTop), behavior: 'smooth' })
  }, [weekStartISO, sessionsByDay])

  const totalGridHeight = TOTAL_SLOTS * SLOT_HEIGHT
  const showNowLineInRange =
    nowMinute >= CALENDAR_START_MINUTE && nowMinute <= CALENDAR_END_MINUTE
  const nowTopPx = ((nowMinute - CALENDAR_START_MINUTE) / SLOT_MINUTES) * SLOT_HEIGHT

  return (
    <div className="bg-white border border-slate-200 rounded-xl shadow-xs overflow-hidden flex flex-col">
      <div className="overflow-x-auto calendar-scroll">
        <div className="min-w-[820px]">
          <div className="grid grid-cols-[68px_repeat(7,minmax(0,1fr))] border-b border-slate-200 bg-slate-50/90 sticky top-0 z-20">
            <div className="py-2.5 px-2 text-[11px] font-semibold text-slate-400 text-center border-r border-slate-200 flex flex-col justify-center">
              <span>30p/ô</span>
              <span className="text-[10px] font-normal">đến 22:30</span>
            </div>
            {weekDays.map((day, idx) => {
              const iso = formatDateISO(day)
              const isToday = iso === todayISO
              const isFuture = iso > todayISO
              const dayCount = (sessionsByDay.get(iso) ?? []).filter(
                (p) => p.session.status !== 'absent',
              ).length
              return (
                <div
                  key={iso}
                  className={`py-2 px-2 text-center border-r last:border-r-0 border-slate-200 ${
                    isToday ? 'bg-indigo-50/70' : ''
                  }`}
                >
                  <div className="flex items-center justify-center gap-1 text-xs font-semibold text-slate-500">
                    <span>{DAY_NAMES[idx]}</span>
                    {isFuture && (
                      <span className="text-[9px] px-1 py-0.2 rounded bg-amber-100 text-amber-700 font-medium">
                        Sắp tới
                      </span>
                    )}
                  </div>
                  <div className="mt-0.5 flex items-center justify-center gap-1.5">
                    <span
                      className={`inline-flex items-center justify-center w-7 h-7 rounded-full text-sm font-bold ${
                        isToday
                          ? 'bg-indigo-600 text-white'
                          : 'text-slate-800'
                      }`}
                    >
                      {day.getDate()}
                    </span>
                    <span className="text-[11px] text-slate-400">
                      /{day.getMonth() + 1}
                    </span>
                  </div>
                  {dayCount > 0 && (
                    <div className="text-[10px] text-slate-500 mt-0.5">
                      {dayCount} buổi
                    </div>
                  )}
                </div>
              )
            })}
          </div>

          <div ref={scrollRef} className="max-h-[68vh] overflow-y-auto calendar-scroll pb-10">
            <div
              className="grid grid-cols-[68px_repeat(7,minmax(0,1fr))] relative"
              style={{ height: `${totalGridHeight}px` }}
            >
              <div className="border-r border-slate-200 bg-slate-50/40 relative">
                {timeSlots.map((minute, idx) => {
                  const isHour = minute % 60 === 0
                  return (
                    <div
                      key={minute}
                      style={{ height: `${SLOT_HEIGHT}px` }}
                      className={`pr-2 text-right leading-none flex items-start justify-end pt-1 ${
                        isHour
                          ? 'text-[11px] font-semibold text-slate-600 border-t border-slate-200'
                          : 'text-[10px] text-slate-400 border-t border-dashed border-slate-100'
                      } ${idx === 0 ? 'border-t-0' : ''}`}
                    >
                      {formatMinutes(minute)}
                    </div>
                  )
                })}
                <div className="absolute bottom-0.5 right-2 text-[10px] font-semibold text-rose-500">
                  22:30
                </div>
              </div>

              {weekDays.map((day) => {
                const iso = formatDateISO(day)
                const isToday = iso === todayISO
                const positioned = sessionsByDay.get(iso) ?? []

                return (
                  <div
                    key={iso}
                    className={`relative border-r last:border-r-0 border-slate-200 ${
                      isToday ? 'bg-indigo-50/20' : 'bg-white'
                    }`}
                  >
                    {timeSlots.map((minute, idx) => {
                      const isHour = minute % 60 === 0
                      return (
                        <button
                          key={minute}
                          type="button"
                          onClick={() => onSlotClick(iso, minute)}
                          style={{ height: `${SLOT_HEIGHT}px` }}
                          title={`Thêm lịch lúc ${formatMinutes(minute)} ngày ${day.getDate()}/${day.getMonth() + 1}`}
                          className={`w-full block text-left transition hover:bg-indigo-50/70 focus:outline-none cursor-pointer ${
                            isHour
                              ? 'border-t border-slate-200'
                              : 'border-t border-dashed border-slate-100'
                          } ${idx === 0 ? 'border-t-0' : ''}`}
                        />
                      )
                    })}

                    {isToday && showNowLineInRange && (
                      <div
                        style={{ top: `${nowTopPx}px` }}
                        className="absolute inset-x-0 z-20 pointer-events-none flex items-center"
                      >
                        <span className="w-2 h-2 rounded-full bg-rose-500 -ml-1" />
                        <div className="h-[2px] flex-1 bg-rose-500" />
                      </div>
                    )}

                    {positioned.map(({ session, col, totalCols }) => {
                      const student = studentsMap.get(session.studentId)
                      if (!student) return null
                      const tone = getSessionTone(student.color, session)

                      const clampedStart = Math.max(CALENDAR_START_MINUTE, session.startMinute)
                      const clampedEnd = Math.min(
                        CALENDAR_END_MINUTE,
                        session.startMinute + session.durationMinutes,
                      )
                      const topPx =
                        ((clampedStart - CALENDAR_START_MINUTE) / SLOT_MINUTES) * SLOT_HEIGHT + 1
                      const heightPx = Math.max(
                        SLOT_HEIGHT - 2,
                        ((clampedEnd - clampedStart) / SLOT_MINUTES) * SLOT_HEIGHT - 2,
                      )

                      const widthPct = 100 / totalCols
                      const leftPct = col * widthPct
                      const loc = session.location || student.defaultLocation

                      return (
                        <button
                          key={session.id}
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation()
                            onSessionClick(session)
                          }}
                          style={{
                            top: `${topPx}px`,
                            height: `${heightPx}px`,
                            left: `calc(${leftPct}% + 2px)`,
                            width: `calc(${widthPct}% - 4px)`,
                            backgroundColor: tone.bg,
                            borderColor: tone.border,
                            borderStyle: tone.borderStyle,
                            color: tone.text,
                          }}
                          className="absolute z-10 rounded-lg border-[1.5px] px-1.5 py-1 text-left overflow-hidden shadow-xs hover:brightness-95 transition cursor-pointer flex flex-col justify-between"
                        >
                          <div className="min-w-0">
                            <div className="flex items-center justify-between gap-1">
                              <span
                                className={`text-xs font-bold truncate ${
                                  tone.lineThrough ? 'line-through' : ''
                                }`}
                              >
                                {student.name}
                              </span>
                              <div className="flex items-center gap-0.5 shrink-0">
                                {session.status === 'absent' && (
                                  <span
                                    style={{
                                      backgroundColor: tone.badgeBg,
                                      color: tone.badgeText,
                                    }}
                                    className="text-[9px] font-bold px-1 py-0.2 rounded"
                                  >
                                    Nghỉ
                                  </span>
                                )}
                                {session.status === 'makeup' && (
                                  <span
                                    style={{
                                      backgroundColor: tone.badgeBg,
                                      color: tone.badgeText,
                                    }}
                                    className="text-[9px] font-bold px-1 py-0.2 rounded"
                                  >
                                    Bù{session.makeupForDate ? ` ${session.makeupForDate}` : ''}
                                  </span>
                                )}
                                {session.status !== 'absent' && session.units >= 2 && (
                                  <span
                                    style={{
                                      backgroundColor: tone.badgeBg,
                                      color: tone.badgeText,
                                    }}
                                    className="text-[9px] font-bold px-1 py-0.2 rounded"
                                  >
                                    {session.units} ca
                                  </span>
                                )}
                              </div>
                            </div>

                            <div
                              style={{ color: tone.subText }}
                              className={`text-[10px] font-medium truncate mt-0.5 ${
                                tone.lineThrough ? 'line-through' : ''
                              }`}
                            >
                              {formatMinutes(session.startMinute)}–
                              {formatMinutes(session.startMinute + session.durationMinutes)}
                              {student.subject ? ` • ${student.subject}` : ''}
                            </div>
                          </div>

                          {heightPx >= 54 && (
                            <div
                              style={{ color: tone.subText }}
                              className="flex items-center gap-1 text-[10px] truncate opacity-90"
                            >
                              {student.deliveryMode === 'zoom' ? (
                                <Video className="w-2.5 h-2.5 shrink-0" />
                              ) : (
                                <MapPin className="w-2.5 h-2.5 shrink-0" />
                              )}
                              <span className="truncate">
                                {loc || (student.deliveryMode === 'zoom' ? 'Zoom' : 'Trực tiếp')}
                              </span>
                            </div>
                          )}
                        </button>
                      )
                    })}
                  </div>
                )
              })}
            </div>
          </div>
        </div>
      </div>

      <div className="px-3 py-2 bg-slate-50 border-t border-slate-200 flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-600">
        <div className="flex flex-wrap items-center gap-3">
          <span className="font-semibold text-slate-700">Quy ước cùng tông màu:</span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-3.5 h-3.5 rounded bg-blue-700 border border-blue-900" />
            Đậm = 2 ca gộp
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-3.5 h-3.5 rounded bg-blue-100 border border-blue-500" />
            Vừa = 1 ca thường
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-3.5 h-3.5 rounded bg-blue-50 border border-dashed border-blue-300" />
            Nhạt nét đứt = Học bù
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-3.5 h-3.5 rounded bg-blue-50/50 border border-dotted border-blue-200" />
            Mờ gạch ngang = Nghỉ (0đ)
          </span>
        </div>
        <span className="text-slate-400">Click ô giờ bất kỳ (07:00 – 22:30) để thêm lịch</span>
      </div>
    </div>
  )
}
