import {
  Calendar as CalendarIcon,
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  Columns3,
  Plus,
  Receipt,
  Settings,
  Users,
} from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import { CalendarMonthView } from './components/CalendarMonthView'
import { CalendarWeekView } from './components/CalendarWeekView'
import { FilterBar } from './components/FilterBar'
import { SessionModal } from './components/SessionModal'
import { SettingsModal } from './components/SettingsModal'
import { SettlementPanel } from './components/SettlementPanel'
import { StudentsPanel } from './components/StudentsPanel'
import { DEFAULT_LOCATIONS, SEED_APP_STATE } from './data/seed'
import type {
  AppState,
  CalendarFilters,
  LessonSession,
  Student,
  TemplateConfig,
} from './types'
import {
  addDays,
  EMPTY_FILTERS,
  formatDateISO,
  getPaymentKey,
  getStartOfWeekMonday,
  matchesFilters,
} from './utils/tuition'

const STORAGE_KEY = 'tuition_calendar_state_v1'

function loadInitialState(): AppState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (!raw) return SEED_APP_STATE
    const parsed = JSON.parse(raw) as Partial<AppState>
    if (!Array.isArray(parsed.students) || !Array.isArray(parsed.sessions) || !parsed.template) {
      return SEED_APP_STATE
    }
    return {
      students: parsed.students,
      sessions: parsed.sessions,
      locations:
        Array.isArray(parsed.locations) && parsed.locations.length > 0
          ? parsed.locations
          : DEFAULT_LOCATIONS,
      template: parsed.template,
      payments: parsed.payments ?? {},
    }
  } catch {
    return SEED_APP_STATE
  }
}

type MainTab = 'calendar' | 'settlement' | 'students'

export function App() {
  const [state, setState] = useState<AppState>(loadInitialState)
  const [activeTab, setActiveTab] = useState<MainTab>('calendar')
  const [calendarView, setCalendarView] = useState<'week' | 'month'>('week')

  const [todayISO] = useState(() => formatDateISO(new Date()))
  const [cursorDate, setCursorDate] = useState<Date>(() => new Date())

  const [filters, setFilters] = useState<CalendarFilters>(EMPTY_FILTERS)

  const [sessionModalOpen, setSessionModalOpen] = useState(false)
  const [editingSession, setEditingSession] = useState<LessonSession | null>(null)
  const [modalInitialDate, setModalInitialDate] = useState(() => formatDateISO(new Date()))
  const [modalInitialStartMinute, setModalInitialStartMinute] = useState(17 * 60 + 30)

  const [settlementYear, setSettlementYear] = useState(() => new Date().getFullYear())
  const [settlementMonth, setSettlementMonth] = useState(() => new Date().getMonth() + 1)
  const [settlementStudentId, setSettlementStudentId] = useState(
    () => state.students[0]?.id ?? '',
  )

  const [settingsOpen, setSettingsOpen] = useState(false)

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state))
    } catch {
      // Ignore quota errors
    }
  }, [state])

  const studentsMap = useMemo(
    () => new Map(state.students.map((st) => [st.id, st])),
    [state.students],
  )

  const weekStart = useMemo(() => getStartOfWeekMonday(cursorDate), [cursorDate])
  const weekEnd = useMemo(() => addDays(weekStart, 6), [weekStart])
  const currentYear = cursorDate.getFullYear()
  const currentMonth = cursorDate.getMonth() + 1

  const filteredSessions = useMemo(
    () =>
      state.sessions.filter((s) =>
        matchesFilters(s, studentsMap.get(s.studentId), filters),
      ),
    [state.sessions, studentsMap, filters],
  )

  const handlePrevPeriod = () => {
    if (calendarView === 'week') {
      setCursorDate((d) => addDays(d, -7))
    } else {
      setCursorDate((d) => new Date(d.getFullYear(), d.getMonth() - 1, 1))
    }
  }

  const handleNextPeriod = () => {
    if (calendarView === 'week') {
      setCursorDate((d) => addDays(d, 7))
    } else {
      setCursorDate((d) => new Date(d.getFullYear(), d.getMonth() + 1, 1))
    }
  }

  const handleOpenAddSession = (dateISO: string, startMinute = 17 * 60 + 30) => {
    setEditingSession(null)
    setModalInitialDate(dateISO)
    setModalInitialStartMinute(startMinute)
    setSessionModalOpen(true)
  }

  const handleOpenEditSession = (session: LessonSession) => {
    setEditingSession(session)
    setModalInitialDate(session.date)
    setModalInitialStartMinute(session.startMinute)
    setSessionModalOpen(true)
  }

  const handleSaveSingleSession = (
    payload: Omit<LessonSession, 'id'>,
    existingId?: string,
  ) => {
    setState((prev) => {
      if (existingId) {
        return {
          ...prev,
          sessions: prev.sessions.map((s) =>
            s.id === existingId ? { ...payload, id: existingId } : s,
          ),
        }
      }
      const id = `s-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`
      return {
        ...prev,
        sessions: [...prev.sessions, { ...payload, id }],
      }
    })
  }

  const handleSaveBatchSessions = (batch: Omit<LessonSession, 'id'>[]) => {
    setState((prev) => {
      const created: LessonSession[] = batch.map((item, idx) => ({
        ...item,
        id: `s-${Date.now()}-${idx}-${Math.random().toString(36).slice(2, 6)}`,
      }))
      return {
        ...prev,
        sessions: [...prev.sessions, ...created],
      }
    })
  }

  const handleDeleteSession = (sessionId: string) => {
    setState((prev) => ({
      ...prev,
      sessions: prev.sessions.filter((s) => s.id !== sessionId),
    }))
  }

  const handleAddLocation = (loc: string) => {
    const trimmed = loc.trim()
    if (!trimmed) return
    setState((prev) => {
      if (prev.locations.includes(trimmed)) return prev
      return { ...prev, locations: [...prev.locations, trimmed] }
    })
  }

  const handleRemoveLocation = (loc: string) => {
    setState((prev) => ({
      ...prev,
      locations: prev.locations.filter((x) => x !== loc),
    }))
  }

  const handleSaveStudent = (payload: Omit<Student, 'id'>, existingId?: string) => {
    setState((prev) => {
      if (existingId) {
        return {
          ...prev,
          students: prev.students.map((st) =>
            st.id === existingId ? { ...payload, id: existingId } : st,
          ),
        }
      }
      const id = `st-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`
      return {
        ...prev,
        students: [...prev.students, { ...payload, id }],
      }
    })
  }

  const handleDeleteStudent = (studentId: string) => {
    setState((prev) => ({
      ...prev,
      students: prev.students.filter((st) => st.id !== studentId),
      sessions: prev.sessions.filter((s) => s.studentId !== studentId),
    }))
  }

  const handleTogglePaid = (
    studentId: string,
    year: number,
    month: number,
    amount: number,
  ) => {
    const key = getPaymentKey(studentId, year, month)
    setState((prev) => {
      const current = prev.payments[key]
      const nextPaid = !current?.paid
      return {
        ...prev,
        payments: {
          ...prev.payments,
          [key]: {
            paid: nextPaid,
            paidAt: nextPaid ? new Date().toISOString() : undefined,
            amount,
          },
        },
      }
    })
  }

  const handleOpenSettlementFor = (studentId?: string) => {
    setSettlementYear(currentYear)
    setSettlementMonth(currentMonth)
    if (studentId) {
      setSettlementStudentId(studentId)
    } else if (filters.studentIds.length === 1) {
      setSettlementStudentId(filters.studentIds[0])
    } else if (!settlementStudentId && state.students[0]) {
      setSettlementStudentId(state.students[0].id)
    }
    setActiveTab('settlement')
  }

  const handleSaveTemplate = (next: TemplateConfig) => {
    setState((prev) => ({ ...prev, template: next }))
  }

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col">
      <header className="bg-white border-b border-slate-200 sticky top-0 z-30">
        <div className="max-w-[1440px] mx-auto px-4 py-2.5 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-indigo-600 text-white flex items-center justify-center shadow-xs">
              <CalendarIcon className="w-5 h-5" />
            </div>
            <div>
              <h1 className="text-sm sm:text-base font-bold text-slate-900 leading-tight">
                Lịch Dạy &amp; Học Phí
              </h1>
              <p className="text-[11px] text-slate-500">
                Lớp Học Số • 30p/ô đến 22:30 • Xuất phiếu HTML → Ảnh
              </p>
            </div>
          </div>

          <nav className="flex items-center gap-1 bg-slate-100 p-1 rounded-xl">
            <button
              type="button"
              onClick={() => setActiveTab('calendar')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition cursor-pointer ${
                activeTab === 'calendar'
                  ? 'bg-white text-indigo-700 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <CalendarDays className="w-4 h-4" />
              Lịch dạy
            </button>
            <button
              type="button"
              onClick={() => handleOpenSettlementFor()}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition cursor-pointer ${
                activeTab === 'settlement'
                  ? 'bg-white text-indigo-700 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <Receipt className="w-4 h-4" />
              Thanh toán &amp; Phiếu
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('students')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition cursor-pointer ${
                activeTab === 'students'
                  ? 'bg-white text-indigo-700 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <Users className="w-4 h-4" />
              Học sinh &amp; Vị trí
            </button>
          </nav>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => handleOpenAddSession(formatDateISO(cursorDate), 17 * 60 + 30)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold bg-indigo-600 hover:bg-indigo-700 text-white shadow-xs transition cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              Thêm lịch
            </button>
            <button
              type="button"
              onClick={() => handleOpenSettlementFor()}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold bg-emerald-600 hover:bg-emerald-700 text-white shadow-xs transition cursor-pointer"
            >
              <Receipt className="w-4 h-4" />
              Thanh toán
            </button>
            <button
              type="button"
              onClick={() => setSettingsOpen(true)}
              className="p-2 rounded-xl text-slate-500 hover:text-slate-900 hover:bg-slate-100 border border-slate-200 transition cursor-pointer"
              title="Cài đặt mẫu phiếu & Sao lưu"
            >
              <Settings className="w-4 h-4" />
            </button>
          </div>
        </div>
      </header>

      <main className="max-w-[1440px] w-full mx-auto px-4 py-4 flex-1 space-y-3.5">
        {activeTab === 'calendar' && (
          <>
            <div className="flex flex-wrap items-center justify-between gap-2.5">
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setCursorDate(new Date())}
                  className="px-3 py-1.5 rounded-lg text-xs font-semibold bg-white border border-slate-200 text-slate-700 hover:bg-slate-50 cursor-pointer"
                >
                  Hôm nay
                </button>
                <div className="inline-flex items-center bg-white border border-slate-200 rounded-lg overflow-hidden">
                  <button
                    type="button"
                    onClick={handlePrevPeriod}
                    className="p-1.5 hover:bg-slate-100 text-slate-600 cursor-pointer"
                    title="Trước"
                  >
                    <ChevronLeft className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={handleNextPeriod}
                    className="p-1.5 hover:bg-slate-100 text-slate-600 border-l border-slate-200 cursor-pointer"
                    title="Sau"
                  >
                    <ChevronRight className="w-4 h-4" />
                  </button>
                </div>

                <h2 className="text-sm sm:text-base font-bold text-slate-900 ml-1">
                  {calendarView === 'week'
                    ? `Tuần ${weekStart.getDate()}/${weekStart.getMonth() + 1} – ${weekEnd.getDate()}/${weekEnd.getMonth() + 1}/${weekEnd.getFullYear()}`
                    : `Tháng ${currentMonth} / ${currentYear}`}
                </h2>

                <input
                  type="date"
                  value={formatDateISO(cursorDate)}
                  onChange={(e) => {
                    if (!e.target.value) return
                    const [y, m, d] = e.target.value.split('-').map(Number)
                    setCursorDate(new Date(y, m - 1, d))
                  }}
                  title="Nhảy nhanh tới ngày bất kỳ (kể cả tương lai)"
                  className="ml-1 px-2 py-1 text-xs border border-slate-200 rounded-lg bg-white text-slate-600"
                />
              </div>

              <div className="inline-flex items-center bg-white border border-slate-200 p-0.5 rounded-xl">
                <button
                  type="button"
                  onClick={() => setCalendarView('week')}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition cursor-pointer ${
                    calendarView === 'week'
                      ? 'bg-indigo-600 text-white'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  <Columns3 className="w-3.5 h-3.5" />
                  Tuần (30p)
                </button>
                <button
                  type="button"
                  onClick={() => setCalendarView('month')}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition cursor-pointer ${
                    calendarView === 'month'
                      ? 'bg-indigo-600 text-white'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  <CalendarDays className="w-3.5 h-3.5" />
                  Tháng
                </button>
              </div>
            </div>

            <FilterBar
              students={state.students}
              locations={state.locations}
              filters={filters}
              onChange={setFilters}
              totalVisibleCount={filteredSessions.length}
              totalAllCount={state.sessions.length}
            />

            {calendarView === 'week' ? (
              <CalendarWeekView
                weekStart={weekStart}
                sessions={filteredSessions}
                studentsMap={studentsMap}
                todayISO={todayISO}
                onSlotClick={handleOpenAddSession}
                onSessionClick={handleOpenEditSession}
              />
            ) : (
              <CalendarMonthView
                year={currentYear}
                month={currentMonth}
                sessions={filteredSessions}
                studentsMap={studentsMap}
                todayISO={todayISO}
                onAddForDate={(dateISO) => handleOpenAddSession(dateISO, 17 * 60 + 30)}
                onSessionClick={handleOpenEditSession}
              />
            )}
          </>
        )}

        {activeTab === 'settlement' && (
          <SettlementPanel
            students={state.students}
            sessions={state.sessions}
            template={state.template}
            payments={state.payments}
            selectedYear={settlementYear}
            selectedMonth={settlementMonth}
            selectedStudentId={settlementStudentId}
            onChangeYearMonth={(y, m) => {
              setSettlementYear(y)
              setSettlementMonth(m)
            }}
            onChangeStudentId={setSettlementStudentId}
            onTogglePaid={handleTogglePaid}
          />
        )}

        {activeTab === 'students' && (
          <StudentsPanel
            students={state.students}
            sessions={state.sessions}
            locations={state.locations}
            payments={state.payments}
            year={settlementYear}
            month={settlementMonth}
            onChangeYearMonth={(y, m) => {
              setSettlementYear(y)
              setSettlementMonth(m)
            }}
            onSaveStudent={handleSaveStudent}
            onDeleteStudent={handleDeleteStudent}
            onAddLocation={handleAddLocation}
            onRemoveLocation={handleRemoveLocation}
            onTogglePaid={handleTogglePaid}
            onOpenSettlement={(stId) => handleOpenSettlementFor(stId)}
          />
        )}
      </main>

      <SessionModal
        isOpen={sessionModalOpen}
        editingSession={editingSession}
        initialDate={modalInitialDate}
        initialStartMinute={modalInitialStartMinute}
        students={state.students}
        locations={state.locations}
        onAddLocation={handleAddLocation}
        onSaveSingle={handleSaveSingleSession}
        onSaveBatch={handleSaveBatchSessions}
        onDelete={handleDeleteSession}
        onClose={() => setSessionModalOpen(false)}
      />

      <SettingsModal
        isOpen={settingsOpen}
        state={state}
        onSaveTemplate={handleSaveTemplate}
        onImportState={setState}
        onResetSample={() => setState(SEED_APP_STATE)}
        onClose={() => setSettingsOpen(false)}
      />
    </div>
  )
}

export default App
