import { ArrowUpDown, GripVertical, MapPin, Video } from 'lucide-react'
import { useEffect, useMemo, useRef, useState } from 'react'
import type { LessonSession, Student } from '../types'
import { COLOR_THEMES, getSessionTone } from '../utils/colors'
import {
  addDays,
  CALENDAR_END_MINUTE,
  CALENDAR_START_MINUTE,
  formatDateISO,
  formatMinutes,
  getStartOfWeekMonday,
} from '../utils/tuition'

interface CalendarDayViewProps {
  selectedDate: Date
  onSelectDate: (date: Date) => void
  sessions: LessonSession[]
  studentsMap: Map<string, Student>
  todayISO: string
  onSlotClick: (dateISO: string, startMinute: number) => void
  onSessionClick: (session: LessonSession) => void
  onQuickUpdateSessionTime: (
    sessionId: string,
    startMinute: number,
    durationMinutes: number,
    units: number,
  ) => void
}

const SLOT_MINUTES = 30
const SLOT_HEIGHT = 40
const TOTAL_SLOTS = (CALENDAR_END_MINUTE - CALENDAR_START_MINUTE) / SLOT_MINUTES
const DAY_SHORT = ['T2', 'T3', 'T4', 'T5', 'T6', 'T7', 'CN']

function getCurrentMinuteOfDay(): number {
  const now = new Date()
  return now.getHours() * 60 + now.getMinutes()
}

function formatDurationCompact(minutes: number): string {
  const h = Math.floor(minutes / 60)
  const m = minutes % 60
  if (h === 0) return `${m}p`
  if (m === 0) return `${h}h`
  return `${h}h${m}'`
}

interface ActiveDragState {
  sessionId: string
  mode: 'move' | 'resize'
  originY: number
  origStart: number
  origDuration: number
  origUnits: number
  currentStart: number
  currentDuration: number
  currentUnits: number
  moved: boolean
}

export function CalendarDayView({
  selectedDate,
  onSelectDate,
  sessions,
  studentsMap,
  todayISO,
  onSlotClick,
  onSessionClick,
  onQuickUpdateSessionTime,
}: CalendarDayViewProps) {
  const scrollRef = useRef<HTMLDivElement>(null)
  const touchStartRef = useRef<{ x: number; y: number } | null>(null)
  const suppressClickRef = useRef(false)
  const [nowMinute, setNowMinute] = useState(getCurrentMinuteOfDay)
  const [drag, setDrag] = useState<ActiveDragState | null>(null)

  useEffect(() => {
    const timer = window.setInterval(() => setNowMinute(getCurrentMinuteOfDay()), 60_000)
    return () => window.clearInterval(timer)
  }, [])

  const selectedISO = formatDateISO(selectedDate)
  const weekStart = useMemo(() => getStartOfWeekMonday(selectedDate), [selectedDate])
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

  const daySessions = useMemo(
    () =>
      sessions
        .filter((s) => s.date === selectedISO)
        .sort((a, b) => a.startMinute - b.startMinute),
    [sessions, selectedISO],
  )

  const activeDaySessions = useMemo(
    () => daySessions.filter((s) => s.status !== 'absent'),
    [daySessions],
  )

  const firstStartMinute = daySessions[0]?.startMinute ?? null

  useEffect(() => {
    const el = scrollRef.current
    if (!el) return
    const earliest =
      firstStartMinute !== null
        ? Math.max(CALENDAR_START_MINUTE, firstStartMinute - 60)
        : 13 * 60 + 30
    const targetTop = ((earliest - CALENDAR_START_MINUTE) / SLOT_MINUTES) * SLOT_HEIGHT
    el.scrollTo({ top: Math.max(0, targetTop), behavior: 'smooth' })
  }, [selectedISO, firstStartMinute])

  const positioned = useMemo(() => {
    const placed: { session: LessonSession; col: number; endMinute: number }[] = []
    const clusters: { items: typeof placed; maxCol: number }[] = []
    for (const s of daySessions) {
      const endMinute = s.startMinute + s.durationMinutes
      let cluster = clusters[clusters.length - 1]
      const overlaps =
        cluster && cluster.items.some((it) => it.endMinute > s.startMinute)
      if (!overlaps) {
        cluster = { items: [], maxCol: 0 }
        clusters.push(cluster)
      }
      const used = new Set(
        cluster.items
          .filter((it) => it.endMinute > s.startMinute)
          .map((it) => it.col),
      )
      let col = 0
      while (used.has(col)) col += 1
      const entry = { session: s, col, endMinute }
      cluster.items.push(entry)
      cluster.maxCol = Math.max(cluster.maxCol, col + 1)
      placed.push(entry)
    }
    return clusters.flatMap((c) =>
      c.items.map((it) => ({ session: it.session, col: it.col, totalCols: c.maxCol })),
    )
  }, [daySessions])

  const startDrag = (
    e: React.PointerEvent<HTMLElement>,
    session: LessonSession,
    mode: 'move' | 'resize',
  ) => {
    e.stopPropagation()
    e.preventDefault()
    try {
      e.currentTarget.setPointerCapture(e.pointerId)
    } catch {
      // Ignore pointer capture errors
    }
    setDrag({
      sessionId: session.id,
      mode,
      originY: e.clientY,
      origStart: session.startMinute,
      origDuration: session.durationMinutes,
      origUnits: session.units,
      currentStart: session.startMinute,
      currentDuration: session.durationMinutes,
      currentUnits: session.units,
      moved: false,
    })
  }

  const moveDrag = (e: React.PointerEvent<HTMLElement>) => {
    if (!drag) return
    e.stopPropagation()
    const deltaY = e.clientY - drag.originY
    const deltaSlots = Math.round(deltaY / SLOT_HEIGHT)

    if (drag.mode === 'move') {
      const maxStart = CALENDAR_END_MINUTE - drag.origDuration
      const nextStart = Math.max(
        CALENDAR_START_MINUTE,
        Math.min(maxStart, drag.origStart + deltaSlots * SLOT_MINUTES),
      )
      setDrag((prev) =>
        prev
          ? {
              ...prev,
              currentStart: nextStart,
              moved: prev.moved || Math.abs(deltaY) > 5 || nextStart !== prev.origStart,
            }
          : null,
      )
    } else {
      const maxDur = CALENDAR_END_MINUTE - drag.origStart
      const nextDur = Math.max(
        30,
        Math.min(maxDur, drag.origDuration + deltaSlots * SLOT_MINUTES),
      )
      const nextUnits = Math.max(0.5, Math.round((nextDur / 90) * 2) / 2)
      setDrag((prev) =>
        prev
          ? {
              ...prev,
              currentDuration: nextDur,
              currentUnits: nextUnits,
              moved: prev.moved || Math.abs(deltaY) > 5 || nextDur !== prev.origDuration,
            }
          : null,
      )
    }
  }

  const endDrag = (e: React.PointerEvent<HTMLElement>) => {
    if (!drag) return
    e.stopPropagation()
    try {
      if (e.currentTarget.hasPointerCapture(e.pointerId)) {
        e.currentTarget.releasePointerCapture(e.pointerId)
      }
    } catch {
      // Ignore
    }
    const finalDrag = drag
    setDrag(null)

    if (
      finalDrag.currentStart !== finalDrag.origStart ||
      finalDrag.currentDuration !== finalDrag.origDuration
    ) {
      suppressClickRef.current = true
      window.setTimeout(() => {
        suppressClickRef.current = false
      }, 150)
      onQuickUpdateSessionTime(
        finalDrag.sessionId,
        finalDrag.currentStart,
        finalDrag.currentDuration,
        finalDrag.currentUnits,
      )
    }
  }

  const handleTouchStart = (e: React.TouchEvent) => {
    if (drag) return
    const t = e.touches[0]
    if (!t) return
    touchStartRef.current = { x: t.clientX, y: t.clientY }
  }

  const handleTouchEnd = (e: React.TouchEvent) => {
    if (drag) return
    const start = touchStartRef.current
    touchStartRef.current = null
    const t = e.changedTouches[0]
    if (!start || !t) return
    const dx = t.clientX - start.x
    const dy = t.clientY - start.y
    if (Math.abs(dx) >= 60 && Math.abs(dy) <= 45) {
      onSelectDate(addDays(selectedDate, dx < 0 ? 1 : -1))
    }
  }

  const totalHeight = TOTAL_SLOTS * SLOT_HEIGHT
  const showNowLine =
    selectedISO === todayISO &&
    nowMinute >= CALENDAR_START_MINUTE &&
    nowMinute <= CALENDAR_END_MINUTE
  const nowTopPx = ((nowMinute - CALENDAR_START_MINUTE) / SLOT_MINUTES) * SLOT_HEIGHT

  return (
    <div
      onTouchStart={handleTouchStart}
      onTouchEnd={handleTouchEnd}
      className="bg-white border border-slate-200 rounded-2xl shadow-xs overflow-hidden"
    >
      <div className="grid grid-cols-7 gap-1 p-2 bg-slate-50 border-b border-slate-200">
        {weekDays.map((day, idx) => {
          const iso = formatDateISO(day)
          const isSelected = iso === selectedISO
          const isToday = iso === todayISO
          const dots = sessions
            .filter((s) => s.date === iso && s.status !== 'absent')
            .slice(0, 3)

          return (
            <button
              key={iso}
              type="button"
              onClick={() => onSelectDate(day)}
              className={`py-2 rounded-xl flex flex-col items-center gap-0.5 transition cursor-pointer ${
                isSelected
                  ? 'bg-indigo-600 text-white shadow-xs'
                  : isToday
                    ? 'bg-indigo-50 text-indigo-700'
                    : 'text-slate-700 hover:bg-white'
              }`}
            >
              <span className="text-[11px] font-medium opacity-80">{DAY_SHORT[idx]}</span>
              <span className="text-sm font-bold">{day.getDate()}</span>
              <div className="flex items-center gap-0.5 h-1.5">
                {dots.map((s) => {
                  const st = studentsMap.get(s.studentId)
                  const swatch = COLOR_THEMES[st?.color ?? 'blue']?.swatch ?? '#2563eb'
                  return (
                    <span
                      key={s.id}
                      className="w-1.5 h-1.5 rounded-full"
                      style={{
                        backgroundColor: isSelected ? '#ffffff' : swatch,
                      }}
                    />
                  )
                })}
              </div>
            </button>
          )
        })}
      </div>

      <div className="px-3 py-2 bg-indigo-50/40 border-b border-slate-100 space-y-1.5">
        <div className="flex items-center gap-2 overflow-x-auto text-xs">
          {activeDaySessions.length === 0 ? (
            <span className="text-slate-500">
              Ngày {selectedDate.getDate()}/{selectedDate.getMonth() + 1}: trống lịch • chạm ô giờ
              để thêm
            </span>
          ) : (
            <>
              <span className="font-bold text-indigo-700 shrink-0">
                {selectedISO === todayISO
                  ? 'Hôm nay'
                  : `${selectedDate.getDate()}/${selectedDate.getMonth() + 1}`}
                : {activeDaySessions.length} buổi
              </span>
              {activeDaySessions.map((s) => {
                const st = studentsMap.get(s.studentId)
                if (!st) return null
                const theme = COLOR_THEMES[st.color] ?? COLOR_THEMES.blue
                return (
                  <button
                    key={s.id}
                    type="button"
                    onClick={() => onSessionClick(s)}
                    className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-white border border-slate-200 text-slate-700 font-medium shrink-0 hover:border-indigo-300 cursor-pointer"
                  >
                    <span
                      className="w-2 h-2 rounded-full"
                      style={{ backgroundColor: theme.swatch }}
                    />
                    <span>{formatMinutes(s.startMinute)}</span>
                    <span className="font-bold">{st.name}</span>
                  </button>
                )
              })}
            </>
          )}
        </div>

        {daySessions.length > 0 && (
          <div className="flex items-center gap-1.5 text-[11px] text-indigo-700/90 font-medium">
            <ArrowUpDown className="w-3.5 h-3.5 shrink-0" />
            <span>
              Kéo nút <strong>⋮⋮</strong> để dời giờ • Kéo <strong>vạch đáy thẻ</strong> để chỉnh
              giờ kết thúc
            </span>
          </div>
        )}
      </div>

      <div ref={scrollRef} className="max-h-[60vh] overflow-y-auto calendar-scroll pb-16">
        <div
          className="grid grid-cols-[58px_1fr] relative"
          style={{ height: `${totalHeight}px` }}
        >
          <div className="border-r border-slate-100 bg-slate-50/50 relative">
            {timeSlots.map((minute, idx) => {
              const isHour = minute % 60 === 0
              return (
                <div
                  key={minute}
                  style={{ height: `${SLOT_HEIGHT}px` }}
                  className={`pr-2 text-right leading-none flex items-start justify-end pt-1 ${
                    isHour
                      ? 'text-xs font-semibold text-slate-600 border-t border-slate-200'
                      : 'text-[10px] text-slate-400 border-t border-dashed border-slate-100'
                  } ${idx === 0 ? 'border-t-0' : ''}`}
                >
                  {formatMinutes(minute)}
                </div>
              )
            })}
            <div className="absolute bottom-1 right-2 text-[10px] font-bold text-rose-500">
              22:30
            </div>
            {showNowLine && (
              <div
                style={{ top: `${nowTopPx}px` }}
                className="absolute right-1 -translate-y-1/2 z-20 pointer-events-none"
              >
                <span className="text-[10px] font-bold bg-rose-500 text-white px-1.5 py-0.5 rounded-md shadow-xs">
                  {formatMinutes(nowMinute)}
                </span>
              </div>
            )}
          </div>

          <div className="relative bg-white">
            {timeSlots.map((minute, idx) => {
              const isHour = minute % 60 === 0
              return (
                <button
                  key={minute}
                  type="button"
                  onClick={() => onSlotClick(selectedISO, minute)}
                  style={{ height: `${SLOT_HEIGHT}px` }}
                  className={`w-full block text-left active:bg-indigo-50 hover:bg-indigo-50/60 transition cursor-pointer ${
                    isHour
                      ? 'border-t border-slate-200'
                      : 'border-t border-dashed border-slate-100'
                  } ${idx === 0 ? 'border-t-0' : ''}`}
                />
              )
            })}

            {showNowLine && (
              <div
                style={{ top: `${nowTopPx}px` }}
                className="absolute inset-x-0 z-20 pointer-events-none flex items-center"
              >
                <span className="w-2.5 h-2.5 rounded-full bg-rose-500 -ml-1.5 shadow-xs" />
                <div className="h-[2px] flex-1 bg-rose-500/80" />
              </div>
            )}

            {positioned.map(({ session, col, totalCols }) => {
              const student = studentsMap.get(session.studentId)
              if (!student) return null

              const isDraggingThis = drag?.sessionId === session.id
              const liveStart = isDraggingThis ? drag.currentStart : session.startMinute
              const liveDuration = isDraggingThis ? drag.currentDuration : session.durationMinutes
              const liveUnits = isDraggingThis ? drag.currentUnits : session.units

              const tone = getSessionTone(student.color, {
                status: session.status,
                units: liveUnits,
              })
              const start = Math.max(CALENDAR_START_MINUTE, liveStart)
              const end = Math.min(CALENDAR_END_MINUTE, liveStart + liveDuration)
              const topPx = ((start - CALENDAR_START_MINUTE) / SLOT_MINUTES) * SLOT_HEIGHT + 2
              const heightPx = Math.max(
                SLOT_HEIGHT - 4,
                ((end - start) / SLOT_MINUTES) * SLOT_HEIGHT - 4,
              )
              const widthPct = 100 / totalCols
              const leftPct = col * widthPct
              const loc = session.location || student.defaultLocation

              return (
                <div
                  key={session.id}
                  onClick={() => {
                    if (suppressClickRef.current) return
                    onSessionClick(session)
                  }}
                  role="button"
                  tabIndex={0}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault()
                      onSessionClick(session)
                    }
                  }}
                  style={{
                    top: `${topPx}px`,
                    height: `${heightPx}px`,
                    left: `calc(${leftPct}% + 6px)`,
                    width: `calc(${widthPct}% - 12px)`,
                    backgroundColor: tone.bg,
                    borderColor: isDraggingThis ? '#4f46e5' : tone.border,
                    borderStyle: tone.borderStyle,
                    color: tone.text,
                  }}
                  className={`absolute rounded-xl border-[1.5px] pl-3 pr-1.5 pt-1.5 pb-4 text-left flex flex-col justify-between select-none cursor-pointer ${
                    isDraggingThis
                      ? 'z-30 shadow-xl ring-2 ring-indigo-500/70 opacity-95'
                      : 'z-10 shadow-xs hover:brightness-95 transition-[filter,box-shadow]'
                  }`}
                >
                  {isDraggingThis && (
                    <div className="absolute -top-7 left-1/2 -translate-x-1/2 px-2.5 py-0.5 rounded-full bg-slate-900 text-white text-[11px] font-bold shadow-md whitespace-nowrap pointer-events-none z-40">
                      {formatMinutes(liveStart)} – {formatMinutes(liveStart + liveDuration)} •{' '}
                      {formatDurationCompact(liveDuration)} ({liveUnits}{' '}
                      {student.billingUnit === 'ca' ? 'ca' : 'buổi'})
                    </div>
                  )}

                  <div className="flex items-start justify-between gap-1.5 min-w-0">
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <span
                          className={`text-sm font-bold truncate ${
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
                          className="text-[10px] font-bold px-1.5 py-0.5 rounded-full shrink-0"
                        >
                          {session.status === 'absent'
                            ? 'Nghỉ'
                            : session.status === 'makeup'
                              ? `Học bù${session.makeupForDate ? ` ngày ${session.makeupForDate}` : ''}`
                              : liveUnits >= 2
                                ? `${liveUnits} ca gộp`
                                : `${liveUnits} ca`}
                        </span>
                      </div>
                      <div
                        style={{ color: tone.subText }}
                        className={`text-xs font-medium mt-0.5 truncate ${
                          tone.lineThrough ? 'line-through' : ''
                        }`}
                      >
                        {formatMinutes(liveStart)} – {formatMinutes(liveStart + liveDuration)} •{' '}
                        {student.subject}
                      </div>
                    </div>

                    <div
                      onPointerDown={(e) => startDrag(e, session, 'move')}
                      onPointerMove={moveDrag}
                      onPointerUp={endDrag}
                      onPointerCancel={endDrag}
                      onClick={(e) => e.stopPropagation()}
                      title="Giữ và kéo lên/xuống để dời giờ"
                      style={{
                        backgroundColor: tone.badgeBg,
                        color: tone.badgeText,
                      }}
                      className="touch-none cursor-grab active:cursor-grabbing px-1.5 py-1.5 rounded-lg flex items-center gap-0.5 shrink-0 opacity-90 hover:opacity-100"
                    >
                      <GripVertical className="w-4 h-4" />
                      <span className="text-[10px] font-bold hidden sm:inline">Dời</span>
                    </div>
                  </div>

                  {heightPx >= 78 && (
                    <div
                      style={{ color: tone.subText }}
                      className="flex items-center gap-1.5 text-xs opacity-90 truncate pr-2"
                    >
                      {student.deliveryMode === 'zoom' ? (
                        <Video className="w-3.5 h-3.5 shrink-0" />
                      ) : (
                        <MapPin className="w-3.5 h-3.5 shrink-0" />
                      )}
                      <span className="truncate">
                        {loc || (student.deliveryMode === 'zoom' ? 'Zoom' : 'Trực tiếp')}
                      </span>
                    </div>
                  )}

                  <div
                    onPointerDown={(e) => startDrag(e, session, 'resize')}
                    onPointerMove={moveDrag}
                    onPointerUp={endDrag}
                    onPointerCancel={endDrag}
                    onClick={(e) => e.stopPropagation()}
                    title="Kéo mép dưới lên/xuống để chỉnh giờ kết thúc"
                    className="touch-none cursor-ns-resize absolute inset-x-0 bottom-0 h-4 flex items-center justify-center rounded-b-xl group"
                  >
                    <span
                      style={{ backgroundColor: tone.border }}
                      className="w-11 h-1 rounded-full opacity-55 group-hover:opacity-100 transition-opacity"
                    />
                  </div>
                </div>
              )
            })}
          </div>
        </div>
      </div>

      <div className="px-3.5 py-2 bg-slate-50 border-t border-slate-100 text-[11px] text-slate-500 flex items-center justify-between">
        <span>Chạm thẻ để sửa • Kéo ⋮⋮ dời giờ • Kéo đáy đổi thời lượng</span>
        <span className="font-medium text-slate-600 shrink-0 ml-2">07:00 – 22:30</span>
      </div>
    </div>
  )
}
